import type { Request, Response } from 'express';
import { AppResponse } from '../types/app-response.js';
import { AppError } from '../types/app-error.js';
import { executeNlQuery } from '../nl-query/cypher-generator.service.js';
import { executeAgenticNlQuery, submitChatQuery, resumeChatQuery } from '../nl-query/query-graph.service.js';
import { logAuditAction } from '../audit/audit.service.js';
import { env } from '../env.js';
import { uploadToR2 } from '../lib/r2.js';
import prisma from '../lib/db.js';
import { matchFace } from '../face-recognition/face-match.service.js';
import FormData from 'form-data';
import { serviceHeaders } from '../utils/service-headers.js';
import { importCdrFile } from '../services/cdr-import.service.js';
import { importTransactionFile } from '../services/transaction-import.service.js';

export async function handleNlQuery(req: Request, res: Response): Promise<void> {
  const { caseId, question, crossCase } = req.body;
  if (!caseId || !question) {
    throw AppError.badRequest(400, 'caseId and question are required');
  }

  const sessionUser = (req as any).session?.user as Record<string, unknown> | undefined;
  if (!sessionUser) throw AppError.unauthorized(401, 'Not authenticated');
  const userId = sessionUser.id as string;
  const role = sessionUser.role as string;
  const policeStationId = sessionUser.policeStationId as string | undefined;

  // Case access check — requirePermission in the route only checks role-level permission,
  // not case-level assignment. We verify assignment here using the caseId from the body.
  const { requireCaseAccess } = await import('../auth/case-access.service.js');
  await requireCaseAccess({ id: userId, role: role as any, policeStationId }, caseId, 'read');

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
  if (!sessionUser) throw AppError.unauthorized(401, 'Not authenticated');
  const user = {
    id: sessionUser.id as string,
    role: sessionUser.role as string,
    policeStationId: sessionUser.policeStationId as string | undefined
  };

  const userId = user.id;
  const role = sessionUser?.['role'] as string;

  const { randomUUID } = await import('crypto');
  const actualThreadId = threadId || randomUUID();
  
  let initialState: any = {};
  
    if (req.file) {
    const { createHash } = await import('crypto');
    const sha256Hash = createHash('sha256').update(req.file.buffer).digest('hex');
    
    let sourceType: any = 'DOCUMENT';
    if (req.file.mimetype.startsWith('image/')) sourceType = 'IMAGE';
    else if (req.file.mimetype === 'text/csv') {
      const content = req.file.buffer.toString('utf-8');
      sourceType = (content.includes('Transaction_ID') || content.includes('IFSC')) ? 'BANK_STATEMENT' : 'CDR';
    }

    const evidenceFileId = randomUUID();
    const r2Key = `evidence/${caseId}/${evidenceFileId}-${req.file.originalname}`;
    await uploadToR2(r2Key, req.file.buffer, req.file.mimetype);
    
    const { createEvidenceFile } = await import('../repositories/evidence-file.repository.js');
    await createEvidenceFile({
      id: evidenceFileId,
      caseId,
      sourceType,
      r2ObjectKey: r2Key,
      sha256Hash,
      uploadedById: userId || 'system',
    });
    
    const caseRecord = await prisma.case.findUnique({ where: { id: caseId } });

    if (req.file.mimetype.startsWith('image/')) {
        const formData = new FormData();
        formData.append('file', req.file.buffer, { filename: 'image.jpg', contentType: req.file.mimetype });

        const frRes = await fetch(`${env.FACE_RECOGNITION_SERVICE_URL}/detect-and-embed`, {
            method: 'POST',
            headers: serviceHeaders(),
            body: formData as any,
        });
        
        if (frRes.ok) {
            const { faces } = (await frRes.json()) as any;
            if (faces && faces.length > 0) {
                const candidates = await matchFace(faces[0].embedding, (role || 'INSPECTOR') as any, caseRecord?.policeStationId);
                const casePersons = await prisma.personCase.findMany({ where: { caseId } });
                const validIds = new Set(casePersons.map((p: any) => p.personId));
                
                const matchedCandidate = candidates.find((c: any) => validIds.has(c.person.id));
                if (matchedCandidate) {
                    initialState = {
                        intent: 'write',
                        proposal: {
                            type: 'LinkPersonToEvidence',
                            personId: matchedCandidate.person!.id,
                            evidenceFileId,
                            relationshipType: 'ASSOCIATED_WITH',
                            reasoning: `Matched photo to existing case subject ${matchedCandidate.person!.fullName || matchedCandidate.person!.id} with score ${matchedCandidate.score.toFixed(2)}`
                        }
                    };
                } else {
                    initialState = { results: [{ message: "No matches found among this case's subjects." }] };
                }
            }
        }
    } else if (req.file.mimetype === 'text/csv') {
        const content = req.file.buffer.toString('utf-8');
        let isTxn = content.includes('Transaction_ID') || content.includes('IFSC') || content.includes('Amount');
        let format: 'CDR' | 'TRANSACTION' = isTxn ? 'TRANSACTION' : 'CDR';
        
        let summary;
        if (format === 'CDR') {
            summary = await importCdrFile(req.file.buffer, caseId, evidenceFileId, undefined, { dryRun: true });
        } else {
            summary = await importTransactionFile(req.file.buffer, caseId, evidenceFileId, undefined, { dryRun: true });
        }
        
        initialState = {
            intent: 'write',
            proposal: {
                type: 'ImportCsv',
                evidenceFileId,
                format,
                summary,
                reasoning: `Propose importing ${format} CSV file '${req.file.originalname}' (${summary.rowsSkipped?.length || 0} rows skipped)`
            }
        };
    }
  }

  const result = await submitChatQuery(caseId, userId || 'system', question, actualThreadId, initialState);

  await logAuditAction({
    userId,
    action: 'NL_QUERY',
    resourceType: 'case',
    resourceId: caseId,
    metadata: { question, threadId: actualThreadId, isChat: true, fileAttached: !!req.file },
    ipAddress: req.ip,
  });

  if ('pendingApproval' in result) {
    AppResponse.ok(res, 'Query requires human approval.', result);
    return;
  }

  AppResponse.ok(res, 'Chat query executed.', result);
}

export async function handleResumeQuery(req: Request, res: Response): Promise<void> {
  const threadId = req.params.threadId as string;
  const { decision } = req.body;

  if (!threadId || !decision) {
    throw AppError.badRequest(400, 'threadId and decision (approve/reject) are required');
  }

  const sessionUser = (req as any).session?.user as Record<string, unknown> | undefined;
  if (!sessionUser) throw AppError.unauthorized(401, 'Not authenticated');
  const user = {
    id: sessionUser.id as string,
    role: sessionUser.role as string,
    policeStationId: sessionUser.policeStationId as string | undefined,
  };

  // Thread ownership check: only the user who submitted the chat query may resume it.
  // This prevents a different user from approving another user's proposal.
  const { agenticNlQueryApp } = await import('../nl-query/graph/workflow.js');
  const config = { configurable: { thread_id: threadId } };
  const snapshot = await agenticNlQueryApp.getState(config);
  const threadState = snapshot.values as any;

  if (!threadState || !snapshot.next || snapshot.next.length === 0) {
    throw AppError.badRequest(400, 'Thread is not waiting for approval or does not exist.');
  }

  const threadUserId: string | undefined = threadState.userId;
  if (threadUserId && threadUserId !== user.id) {
    throw AppError.forbidden(403, 'You can only resume threads you submitted.');
  }

  // Re-check case access at resume time (case may have been re-classified or assignment revoked)
  const caseId: string | undefined = threadState.caseId;
  if (caseId) {
    const { requireCaseAccess } = await import('../auth/case-access.service.js');
    await requireCaseAccess({ id: user.id, role: user.role as any, policeStationId: user.policeStationId }, caseId, 'approveWrite');
  }

  const result = await resumeChatQuery(threadId, decision, user);

  await logAuditAction({
    userId: user.id,
    action: 'GRAPH_WRITE',
    resourceType: 'case',
    resourceId: caseId,
    metadata: { threadId, decision, action: 'resume' },
    ipAddress: req.ip,
  });

  AppResponse.ok(res, 'Chat query resumed.', result);
}
