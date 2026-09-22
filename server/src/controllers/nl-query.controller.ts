import type { Request, Response } from 'express';
import { AppError } from '../types/app-error.js';
import { AppResponse } from '../types/app-response.js';
import { logAuditAction } from '../audit/audit.service.js';
import { executeNlQuery } from '../nl-query/cypher-generator.service.js';
import { executeAgenticNlQuery, submitChatQuery, resumeChatQuery } from '../nl-query/query-graph.service.js';
import busboy from 'busboy';
import { ingest } from '../evidence/evidence-intake.service.js';
import { randomUUID } from 'crypto';

export async function handleNlQuery(req: Request, res: Response): Promise<void> {
  const { caseId, question, crossCase, agentic } = req.body;
  if (!caseId || !question) throw AppError.badRequest(400, 'caseId and question are required');
  const sessionUser = (req as any).session?.user as Record<string, unknown> | undefined;
  if (!sessionUser) throw AppError.unauthorized(401, 'Not authenticated');
  const userId = sessionUser.id as string;

  let result;
  if (agentic) {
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

  await logAuditAction({ userId, action: 'NL_QUERY', resourceType: 'case', resourceId: caseId, metadata, ipAddress: req.ip });
  AppResponse.ok(res, 'Natural language query executed.', result);
}

export async function handleChatQuery(req: Request, res: Response): Promise<void> {
  const sessionUser = (req as any).session?.user;
  if (!sessionUser) throw AppError.unauthorized(401, 'Not authenticated');
  
  const bb = busboy({ headers: req.headers });
  const fields: Record<string, string> = {};
  let evidenceFileId: string | undefined;
  
  bb.on('field', (name, val) => { fields[name] = val; });

  const uploadPromise = new Promise<void>((resolve, reject) => {
    bb.on('file', (name, fileStream, info) => {
      if (!fields.caseId) {
        fileStream.resume();
        return reject(AppError.badRequest(400, 'caseId field must precede file'));
      }
      ingest({
        user: sessionUser,
        caseId: fields.caseId,
        stream: fileStream,
        fileName: info.filename,
        declaredMime: info.mimeType,
        origin: 'CHAT',
      }).then(ev => { evidenceFileId = ev.id; }).catch(reject);
    });
    bb.on('finish', resolve);
    bb.on('error', reject);
  });

  req.pipe(bb);
  await uploadPromise;

  const { caseId, question, threadId } = fields;
  if (!caseId || !question) throw AppError.badRequest(400, 'caseId and question are required');
  const actualThreadId = threadId || randomUUID();

  let initialState: any = {};
  if (evidenceFileId) {
    initialState = { 
      intent: 'write', 
      proposal: { type: 'ProcessEvidence', evidenceFileId, reasoning: 'File attached in chat' } 
    };
  }

  const result = await submitChatQuery(caseId, sessionUser.id, question, actualThreadId, initialState);
  await logAuditAction({
    userId: sessionUser.id, action: 'NL_QUERY', resourceType: 'case', resourceId: caseId,
    metadata: { question, threadId: actualThreadId, isChat: true, fileAttached: !!evidenceFileId }, ipAddress: req.ip
  });

  if ('pendingApproval' in result) {
    return AppResponse.ok(res, 'Query requires human approval.', result);
  }
  AppResponse.ok(res, 'Chat query executed.', result);
}

export async function handleResumeQuery(req: Request, res: Response): Promise<void> {
  const threadId = req.params.threadId as string;
  const { decision } = req.body;
  if (!threadId || !decision) throw AppError.badRequest(400, 'threadId and decision required');

  const sessionUser = (req as any).session?.user;
  if (!sessionUser) throw AppError.unauthorized(401, 'Not authenticated');

  const { agenticNlQueryApp } = await import('../nl-query/graph/workflow.js');
  const snapshot = await agenticNlQueryApp.getState({ configurable: { thread_id: threadId } });
  const threadState = snapshot.values as any;

  if (!threadState || !snapshot.next || snapshot.next.length === 0) {
    throw AppError.badRequest(400, 'Thread is not waiting for approval or does not exist.');
  }

  if (threadState.userId && threadState.userId !== sessionUser.id) {
    throw AppError.forbidden(403, 'You can only resume threads you submitted.');
  }

  if (threadState.caseId) {
    const { requireCaseAccess } = await import('../auth/case-access.service.js');
    await requireCaseAccess({ id: sessionUser.id, role: sessionUser.role, policeStationId: sessionUser.policeStationId }, threadState.caseId, 'approveWrite');
  }

  const result = await resumeChatQuery(threadId, decision, sessionUser);
  await logAuditAction({
    userId: sessionUser.id, action: 'GRAPH_WRITE', resourceType: 'case', resourceId: threadState.caseId,
    metadata: { threadId, decision, action: 'resume' }, ipAddress: req.ip
  });

  AppResponse.ok(res, 'Chat query resumed.', result);
}
