import type { Request, Response } from 'express';
import { AppResponse } from '../types/app-response.js';
import { AppError } from '../types/app-error.js';
import { searchCaseNarrative } from '../vector-search/narrative-vector.service.js';
import { logAuditAction } from '../audit/audit.service.js';

/**
 * GET /api/semantic-search?caseId=...&query=...
 */
export async function handleSemanticSearch(req: Request, res: Response): Promise<void> {
  const caseId = req.query.caseId as string;
  const query = req.query.query as string;
  
  if (!caseId || !query) {
    throw AppError.badRequest(400, 'caseId and query parameters are required');
  }

  const results = await searchCaseNarrative(caseId, query, 10);
  
  AppResponse.ok(res, 'Semantic search completed.', results);
}
