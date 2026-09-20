import type { Request, Response } from 'express';
import { z } from 'zod';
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

const topKSchema = z.coerce.number().int().min(1).max(100).default(10);

export async function getLinkPredictions(req: Request, res: Response): Promise<void> {
  const caseId = req.params.caseId as string;
  if (!caseId) throw AppError.badRequest(400, 'caseId is required');

  const topK = topKSchema.parse(req.query.topK);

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

// ── Edges ────────────────────────────────────────────────────────────────────

export async function getEdges(req: Request, res: Response): Promise<void> {
  const caseId = req.params.caseId as string;
  if (!caseId) throw AppError.badRequest(400, 'caseId is required');

  const callCursor = req.query.callCursor as string | undefined;
  const txnCursor = req.query.txnCursor as string | undefined;
  const limit = 50;

  const [callRecords, transactions] = await Promise.all([
    prisma.callRecord.findMany({
      where: { caseId },
      take: limit,
      skip: callCursor ? 1 : 0,
      cursor: callCursor ? { id: callCursor } : undefined,
      orderBy: { occurredAt: 'desc' },
    }),
    prisma.transaction.findMany({
      where: { caseId },
      take: limit,
      skip: txnCursor ? 1 : 0,
      cursor: txnCursor ? { id: txnCursor } : undefined,
      orderBy: { occurredAt: 'desc' },
    }),
  ]);

  const edges = [
    ...callRecords.map((cr) => ({
      id: cr.id,
      source: cr.callerPhoneId,
      target: cr.calleePhoneId,
      type: 'CALL',
      score: cr.confidenceScore,
      reliability: cr.reliability,
    })),
    ...transactions.map((t) => ({
      id: t.id,
      source: t.fromAccountId,
      target: t.toAccountId,
      type: 'TRANSACTION',
      score: t.confidenceScore,
      reliability: t.reliability,
    })),
  ];

  const nextCallCursor = callRecords.length === limit ? callRecords[limit - 1]?.id : undefined;
  const nextTxnCursor = transactions.length === limit ? transactions[limit - 1]?.id : undefined;

  AppResponse.ok(res, 'Edges fetched.', {
    edges,
    nextCursor: { callCursor: nextCallCursor, txnCursor: nextTxnCursor },
  });
}

