import type { Request, Response } from 'express';
import { AppResponse } from '../types/app-response.js';
import { AppError } from '../types/app-error.js';
import { getCaseCentrality } from '../graph/analytics/centrality.service.js';
import { getCaseCommunities } from '../graph/analytics/community.service.js';
import { predictLinks } from '../graph/analytics/link-prediction.service.js';
import {
  detectTransactionAnomalies,
  detectCallBursts,
} from '../graph/anomaly/anomaly-detection.service.js';

// ── Centrality ──────────────────────────────────────────────────────────────

export async function getCentrality(req: Request, res: Response): Promise<void> {
  const caseId = req.params.caseId as string;
  if (!caseId) throw AppError.badRequest(400, 'caseId is required');

  const results = await getCaseCentrality(caseId);
  AppResponse.ok(res, 'Centrality scores computed.', results);
}

// ── Communities ─────────────────────────────────────────────────────────────

export async function getCommunities(req: Request, res: Response): Promise<void> {
  const caseId = req.params.caseId as string;
  if (!caseId) throw AppError.badRequest(400, 'caseId is required');

  const results = await getCaseCommunities(caseId);
  AppResponse.ok(res, 'Communities detected.', results);
}

// ── Link prediction ─────────────────────────────────────────────────────────

export async function getLinkPredictions(req: Request, res: Response): Promise<void> {
  const caseId = req.params.caseId as string;
  if (!caseId) throw AppError.badRequest(400, 'caseId is required');

  const topK = req.query.topK ? parseInt(req.query.topK as string, 10) : 10;
  if (isNaN(topK) || topK < 1 || topK > 100) {
    throw AppError.badRequest(400, 'topK must be an integer between 1 and 100');
  }

  const results = await predictLinks(caseId, topK);
  AppResponse.ok(res, 'Link predictions computed.', results);
}

// ── Anomalies ───────────────────────────────────────────────────────────────

export async function getAnomalies(req: Request, res: Response): Promise<void> {
  const caseId = req.params.caseId as string;
  if (!caseId) throw AppError.badRequest(400, 'caseId is required');

  const [transactionAnomalies, callBursts] = await Promise.all([
    detectTransactionAnomalies(caseId),
    detectCallBursts(caseId),
  ]);

  AppResponse.ok(res, 'Anomalies detected.', { transactionAnomalies, callBursts });
}
