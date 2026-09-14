import type { Request, Response } from 'express';
import { AppResponse } from '../types/app-response.js';
import { AppError } from '../types/app-error.js';
import { executeNlQuery } from '../nl-query/cypher-generator.service.js';
import { executeAgenticNlQuery } from '../nl-query/query-graph.service.js';
import { logAuditAction } from '../audit/audit.service.js';
import { env } from '../env.js';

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

  let result;
  if (env.RAG_PIPELINE_MODE === 'agentic') {
    result = await executeAgenticNlQuery(caseId, userId || 'system', question);
  } else {
    result = await executeNlQuery(caseId, question);
  }

  const metadata: Record<string, any> = { question, cypher: result.cypher };
  
  if ('ragGrade' in result) {
    const agenticResult = result as any;
    metadata.ragGrade = agenticResult.ragGrade;
    metadata.ragContextUsed = agenticResult.ragContextUsed;
    metadata.cypherAttempts = agenticResult.cypherAttempts;
  }

  // Audit Log Entry
  await logAuditAction({
    userId,
    action: 'NL_QUERY',
    resourceType: 'case',
    resourceId: caseId,
    metadata,
    ipAddress: req.ip,
  });

  AppResponse.ok(res, 'Natural language query executed.', result);
}
