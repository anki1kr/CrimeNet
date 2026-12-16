import prisma from '../lib/db.js';
import { env } from '../env.js';
import crypto from 'node:crypto';
import { logAuditAction } from '../audit/audit.service.js';
import { AppError } from '../types/app-error.js';

export async function eraseThread(threadId: string, userId: string): Promise<void> {
  const thread = await prisma.chatThread.findUnique({
    where: { id: threadId },
    include: { messages: true }
  });

  if (!thread || thread.userId !== userId) throw AppError.notFound(404, 'Thread not found');

  // Legal hold is not modelled yet; a closed case freezes its memory.
  const caseObj = await prisma.case.findUnique({ where: { id: thread.caseId } });
  // If case is closed, memory is frozen
  if (caseObj?.status === 'CLOSED') {
    throw AppError.conflict(409, 'Cannot erase memory on a closed case.');
  }

  // Hash what was erased for audit
  const hash = crypto.createHash('sha256');
  for (const m of thread.messages) {
    hash.update(m.content);
  }
  const erasedHash = hash.digest('hex');

  // Recorded before anything is destroyed: if the audit write fails, nothing is erased.
  await logAuditAction({
    userId,
    action: 'ERASE',
    caseId: thread.caseId,
    resourceType: 'chat_thread',
    resourceId: threadId,
    metadata: { erasedHash },
  });

  // Redact messages
  await prisma.chatMessage.updateMany({
    where: { threadId },
    data: { redactedAt: new Date(), content: '[REDACTED]' }
  });
}

export async function cleanupExpiredThreads(): Promise<void> {
  const days = env.CHAT_RETENTION_DAYS || 365;
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - days);

  // We should only delete if not on legal hold.
  await prisma.chatMessage.updateMany({
    where: {
      createdAt: { lt: cutoff },
      redactedAt: null
    },
    data: { redactedAt: new Date(), content: '[EXPIRED]' }
  });
}

export async function exportCaseMemory(caseId: string, userId: string) {
  const facts = await prisma.caseFact.findMany({ where: { caseId } });
  const journal = await prisma.caseJournalEntry.findMany({ where: { caseId } });
  
  await logAuditAction({
    userId,
    action: 'EXPORT',
    caseId,
    resourceType: 'case_memory',
    resourceId: caseId
  });

  return { facts, journal };
}
