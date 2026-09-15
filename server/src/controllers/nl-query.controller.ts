import type { Request, Response } from 'express';
import { AppResponse } from '../types/app-response.js';
import { AppError } from '../types/app-error.js';
import { executeNlQuery } from '../nl-query/cypher-generator.service.js';
import { executeAgenticNlQuery, submitChatQuery, resumeChatQuery } from '../nl-query/query-graph.service.js';
import { logAuditAction } from '../audit/audit.service.js';
import { env } from '../env.js';

export async function handleNlQuery(req: Request, res: Response): Promise<void> {
  const { caseId, question, crossCase } = req.body;
  if (!caseId || !question) {
    throw AppError.badRequest(400, 'caseId and question are required');
  }

  const sessionUser = (req as any).session?.user as Record<string, unknown> | undefined;
  const userId = sessionUser?.['id'] as string;
  const role = sessionUser?.['role'] as string;

  if (crossCase) {
    const { hasAccess } = await import('../auth/rbac.policy.js');
    if (!role || !hasAccess(role as any, 'crossCaseSearch')) {
      throw AppError.forbidden(403, 'You do not have permission to execute cross-case searches.');
    }
  }

  let result;
  if (env.RAG_PIPELINE_MODE === 'agentic') {
    result = await executeAgenticNlQuery(caseId, userId || 'system', question);
  } else {
    result = await executeNlQuery(caseId, question, !!crossCase);
  }

  const metadata: Record<string, any> = { question, cypher: result.cypher };
  
  if ('ragGrade' in result) {
    const agenticResult = result as any;
    metadata.ragGrade = agenticResult.ragGrade;
    metadata.ragContextUsed = agenticResult.ragContextUsed;
    metadata.cypherAttempts = agenticResult.cypherAttempts;
  }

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

export async function handleChatQuery(req: Request, res: Response): Promise<void> {
  const { caseId, question, threadId } = req.body;
  if (!caseId || !question) {
    throw AppError.badRequest(400, 'caseId and question are required');
  }

  const sessionUser = (req as any).session?.user as Record<string, unknown> | undefined;
  const userId = sessionUser?.['id'] as string;
  const role = sessionUser?.['role'] as string;

  const { randomUUID } = await import('crypto');
  const actualThreadId = threadId || randomUUID();

  const result = await submitChatQuery(caseId, userId || 'system', question, actualThreadId);

  await logAuditAction({
    userId,
    action: 'NL_QUERY',
    resourceType: 'case',
    resourceId: caseId,
    metadata: { question, threadId: actualThreadId, isChat: true },
    ipAddress: req.ip,
  });

  if ('pendingApproval' in result) {
    AppResponse.ok(res, 'Query requires human approval.', result);
    return;
  }

  AppResponse.ok(res, 'Chat query executed.', result);
}

export async function handleResumeQuery(req: Request, res: Response): Promise<void> {
  const { threadId } = req.params;
  const { decision } = req.body;

  if (!threadId || !decision) {
    throw AppError.badRequest(400, 'threadId and decision (approve/reject) are required');
  }

  const result = await resumeChatQuery(threadId, decision);

  const sessionUser = (req as any).session?.user as Record<string, unknown> | undefined;
  const userId = sessionUser?.['id'] as string;

  await logAuditAction({
    userId,
    action: 'NL_QUERY',
    resourceType: 'case',
    resourceId: 'unknown',
    metadata: { threadId, decision, action: 'resume' },
    ipAddress: req.ip,
  });

  AppResponse.ok(res, 'Chat query resumed.', result);
}
