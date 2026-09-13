import type { Request, Response } from 'express';
import { AppResponse } from '../types/app-response.js';
import { AppError } from '../types/app-error.js';
import prisma from '../lib/db.js';
import { getCaseCentrality } from '../graph/analytics/centrality.service.js';
import { getCaseCommunities } from '../graph/analytics/community.service.js';
import { predictLinks } from '../graph/analytics/link-prediction.service.js';
import {
  detectTransactionAnomalies,
  detectCallBursts,
} from '../graph/anomaly/anomaly-detection.service.js';
import {
  explainCentrality,
  explainCommunity,
  explainLinkPrediction,
  explainTransactionAnomaly,
  explainCallBurstAnomaly,
} from '../explainability/graph-explainer.service.js';

// ── Centrality ───────────────────────────────────────────────────────────────

export async function getCentrality(req: Request, res: Response): Promise<void> {
  const caseId = req.params.caseId as string;
  if (!caseId) throw AppError.badRequest(400, 'caseId is required');

  const rawResults = await getCaseCentrality(caseId);
  const personIds = rawResults.map((r) => r.personId);
  
  const persons = await prisma.person.findMany({
    where: { id: { in: personIds } },
    select: { id: true, photoR2Key: true },
  });
  const photoMap = new Map(persons.map((p) => [p.id, p.photoR2Key]));

  const results = rawResults.map((r) => {
    const explained = explainCentrality(r);
    return { ...explained, photoR2Key: photoMap.get(r.personId) };
  });
  
  AppResponse.ok(res, 'Centrality scores computed.', results);
}

// ── Communities ──────────────────────────────────────────────────────────────

export async function getCommunities(req: Request, res: Response): Promise<void> {
  const caseId = req.params.caseId as string;
  if (!caseId) throw AppError.badRequest(400, 'caseId is required');

  const rawResults = await getCaseCommunities(caseId);
  
  // Compute community sizes for explanation
  const sizes = new Map<number, number>();
  for (const r of rawResults) {
    sizes.set(r.communityId, (sizes.get(r.communityId) || 0) + 1);
  }
  
  const results = rawResults.map(r => explainCommunity(r, sizes.get(r.communityId)!));
  
  AppResponse.ok(res, 'Communities detected.', results);
}

// ── Link prediction ──────────────────────────────────────────────────────────

export async function getLinkPredictions(req: Request, res: Response): Promise<void> {
  const caseId = req.params.caseId as string;
  if (!caseId) throw AppError.badRequest(400, 'caseId is required');

  const topK = req.query.topK ? parseInt(req.query.topK as string, 10) : 10;
  if (isNaN(topK) || topK < 1 || topK > 100) {
    throw AppError.badRequest(400, 'topK must be an integer between 1 and 100');
  }

  const rawResults = await predictLinks(caseId, topK);
  const results = rawResults.map(explainLinkPrediction);
  
  AppResponse.ok(res, 'Link predictions computed.', results);
}

// ── Anomalies ────────────────────────────────────────────────────────────────

export async function getAnomalies(req: Request, res: Response): Promise<void> {
  const caseId = req.params.caseId as string;
  if (!caseId) throw AppError.badRequest(400, 'caseId is required');

  const [rawTxnAnomalies, rawCallBursts] = await Promise.all([
    detectTransactionAnomalies(caseId),
    detectCallBursts(caseId),
  ]);

  const transactionAnomalies = rawTxnAnomalies.map(explainTransactionAnomaly);
  const callBursts = rawCallBursts.map(explainCallBurstAnomaly);

  AppResponse.ok(res, 'Anomalies detected.', { transactionAnomalies, callBursts });
}

// â”€â”€ Known Edges with Source Reliability â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export async function getEdges(req: Request, res: Response): Promise<void> {
  const caseId = req.params.caseId as string;
  if (!caseId) throw AppError.badRequest(400, 'caseId is required');

  const { calculateSourceReliability, explainReliabilityScore } = await import('../security/source-reliability.service.js');

  const callRecords = await prisma.callRecord.findMany({
    where: { caseId },
    take: 50,
  });

  const edges = callRecords.map((cr) => {
    // Generate a mock reliability scenario for demo purposes
    const isCorroborated = cr.reliability === 'CORROBORATED';
    const corroborationCount = isCorroborated ? 3 : 0;
    const factors = {
      sourceType: 'CDR' as const,
      corroborationCount,
      historicalAccuracy: 0.8,
    };
    const score = calculateSourceReliability(factors);
    
    return {
      id: cr.id,
      source: cr.callerPhoneId,
      target: cr.calleePhoneId,
      type: 'CALL',
      score,
      explanation: explainReliabilityScore(score, factors)
    };
  });

  AppResponse.ok(res, 'Edges fetched.', edges);
}
