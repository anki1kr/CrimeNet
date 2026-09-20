import prisma from '../lib/db.js';
import type { AuditAction } from '../generated/prisma/client.js';

/**
 * Insider Threat Detection via AuditLog Query Volume/Velocity
 * Uses a true rolling z-score baseline per user (via Welford's algorithm) to 
 * detect anomalous volume on high-risk actions.
 * 
 * For new users (or those with <10 samples), falls back to a global 
 * heuristic threshold to provide baseline protection without computing 
 * meaningless z-scores from sparse data.
 */

const COLD_START_MIN_SAMPLES = 10;
const Z_SCORE_THRESHOLD = 3.0;

/**
 * Updates the user's rolling mean and standard deviation for a given action type.
 * Uses Welford's algorithm for numerically stable online variance calculation.
 * 
 * This is designed to be called periodically (e.g. batched every 15 minutes by a 
 * cron job) with the user's count for that window, so the baseline represents 
 * their typical 15-minute velocity.
 */
export async function updateUserBaseline(userId: string, actionType: AuditAction, currentWindowCount: number): Promise<void> {
  const baseline = await prisma.userActivityBaseline.findUnique({
    where: {
      userId_actionType: { userId, actionType }
    }
  });

  if (!baseline) {
    await prisma.userActivityBaseline.create({
      data: {
        userId,
        actionType,
        rollingMean: currentWindowCount,
        m2: 0,
        rollingStdDev: 0,
        sampleCount: 1
      }
    });
    return;
  }

  const newCount = baseline.sampleCount + 1;
  const delta = currentWindowCount - baseline.rollingMean;
  const newMean = baseline.rollingMean + delta / newCount;
  const delta2 = currentWindowCount - newMean;
  const newM2 = baseline.m2 + delta * delta2;
  const newStdDev = newCount > 1 ? Math.sqrt(newM2 / newCount) : 0;

  await prisma.userActivityBaseline.update({
    where: { id: baseline.id },
    data: {
      sampleCount: newCount,
      rollingMean: newMean,
      m2: newM2,
      rollingStdDev: newStdDev
    }
  });
}

/**
 * Checks if the user's current velocity for a specific action deviates 
 * anomalously from their historical baseline.
 */
export async function detectInsiderThreatAnomaly(userId: string, currentAction: AuditAction): Promise<boolean> {
  const fifteenMinsAgo = new Date(Date.now() - 15 * 60 * 1000);
  
  // 1. Fetch user's recent audit logs
  const recentLogs = await prisma.auditLog.findMany({
    where: { 
      userId,
      createdAt: { gte: fifteenMinsAgo }
    },
    orderBy: { createdAt: 'desc' }
  });

  // Basic overall velocity check across all actions: > 100 queries in 15 mins is a hard anomaly
  if (recentLogs.length > 100) {
    return true;
  }

  const currentWindowCount = recentLogs.filter(l => l.action === currentAction).length;
  
  // We only care about anomalies on specific high-risk actions
  if (currentAction !== 'READ' && currentAction !== 'NL_QUERY') {
    return false;
  }

  // 2. Fetch user's stored baseline
  const baseline = await prisma.userActivityBaseline.findUnique({
    where: { userId_actionType: { userId, actionType: currentAction } }
  });

  // 3. Z-Score or Cold Start Fallback
  if (!baseline || baseline.sampleCount < COLD_START_MIN_SAMPLES) {
    // Cold start fallback behavior:
    // Apply conservative hardcoded limits since we don't have enough history to compute a z-score
    if (currentAction === 'READ') {
      const faceMatchReads = recentLogs.filter(l => l.action === 'READ' && l.resourceType === 'faceMatch').length;
      if (faceMatchReads > 10) return true;
    }
    if (currentAction === 'NL_QUERY' && currentWindowCount > 20) {
      return true;
    }
    return false;
  }

  // Z-Score calculation
  // Guard against division by zero if stddev is exactly 0 (e.g. they always do exactly X queries)
  // If stddev is 0, any deviation > 0 is technically anomalous, but we'll add a small epsilon
  const stdDev = baseline.rollingStdDev > 0 ? baseline.rollingStdDev : 1.0; 
  
  const zScore = (currentWindowCount - baseline.rollingMean) / stdDev;
  
  if (zScore > Z_SCORE_THRESHOLD) {
    return true;
  }

  return false;
}
