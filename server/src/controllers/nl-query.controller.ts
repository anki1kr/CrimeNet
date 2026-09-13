import type { Request, Response } from 'express';
import { AppResponse } from '../types/app-response.js';
import { AppError } from '../types/app-error.js';
import { executeNlQuery } from '../nl-query/cypher-generator.service.js';
import { logAuditAction } from '../audit/audit.service.js';

/**
 * POST /api/nl-query
 * Expects { caseId: string, question: string }
 */
export async function handleNlQuery(req: Request, res: Response): Promise<void> {
  const { caseId, question } = req.body;
  if (!caseId || !question) {
    throw AppError.badRequest(400, 'caseId and question are required');
  }

  const sessionUser = (req as any).session?.user as Record<string, unknown> | undefined;
  const userId = sessionUser?.['id'] as string;

  const result = await executeNlQuery(caseId, question);

  // Audit Log Entry
  await logAuditAction({
    userId,
    action: 'NL_QUERY',
    resourceType: 'case',
    resourceId: caseId,
    metadata: { question, cypher: result.cypher },
    ipAddress: req.ip,
  });

  AppResponse.ok(res, 'Natural language query executed.', result);
}
