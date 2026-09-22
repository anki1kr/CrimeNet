import { vectorReconciler } from './vector-reconciler.js';
import { zoneRiskRecompute } from './zone-risk-recompute.js';
import { auditThreatMonitor } from './audit-threat-monitor.js';
import { verifyAuditChain } from './audit-verify.js';
import { processEvidence } from './functions/process-evidence.js';

// All functions exported as an array for the Inngest serve handler.
export const functions = [
  processEvidence, 
  vectorReconciler,
  zoneRiskRecompute,
  auditThreatMonitor,
  verifyAuditChain
];
