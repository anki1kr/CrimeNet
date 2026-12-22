import { vectorReconciler } from './vector-reconciler.js';
import { zoneRiskRecompute, zoneRiskRefresh } from './zone-risk-recompute.js';
import { auditThreatMonitor } from './audit-threat-monitor.js';
import { verifyAuditChain } from './audit-verify.js';
import { anchorAuditLog } from './audit-anchor.js';
import { flagBreakGlassReviews } from './break-glass-review.js';
import { retryLedgerAnchor } from './ledger-anchor-retry.js';
import { processEvidence } from './functions/process-evidence.js';
import { graphProjector } from './functions/graph-projector.js';
import { graphDriftMonitor } from './functions/graph-drift.js';
import { computeAnalytics } from './functions/compute-analytics.js';
import { cleanupExpiredThreads } from './functions/cleanup-expired-threads.js';
import { resolveCdrCellTowers } from './functions/cdr-tower-resolve.function.js';
import { runRetentionJob } from '../ops/retention.job.js';
import { insiderRiskCron, jmlCron } from '../jobs/insider.jobs.js';

// All functions exported as an array for the Inngest serve handler.
export const functions = [
  processEvidence,
  vectorReconciler,
  zoneRiskRecompute,
  zoneRiskRefresh,
  auditThreatMonitor,
  verifyAuditChain,
  anchorAuditLog,
  flagBreakGlassReviews,
  retryLedgerAnchor,
  graphProjector,
  graphDriftMonitor,
  computeAnalytics,
  cleanupExpiredThreads,
  resolveCdrCellTowers,
  runRetentionJob,
  insiderRiskCron,
  jmlCron,
];
