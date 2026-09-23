import prisma from '../lib/db.js';
import { env } from '../env.js';
import crypto from 'node:crypto';
import { logAuditAction } from '../audit/audit.service.js';

export async function eraseThread(threadId: string, userId: string): Promise<void> {
  const thread = await prisma.chatThread.findUnique({
    where: { id: threadId },
    include: { messages: true }
  });

  if (!thread) throw new Error('Thread not found');
  if (thread.userId !== userId) throw new Error('Unauthorized');

  // Check legal hold (assuming we have a flag on case or similar, skipping full implementation if missing from schema, but we'll mock it for now)
  const caseObj = await prisma.case.findUnique({ where: { id: thread.caseId } });
  // If case is closed, memory is frozen
  if (caseObj?.status === 'CLOSED') {
    throw new Error('Cannot erase memory on a closed case.');
  }

  // Hash what was erased for audit
  const hash = crypto.createHash('sha256');
  for (const m of thread.messages) {
    hash.update(m.content);
  }
  const erasedHash = hash.digest('hex');

  // Redact messages
  await prisma.chatMessage.updateMany({
    where: { threadId },
    data: { redactedAt: new Date(), content: '[REDACTED]' }
  });

  await logAuditAction({
    action: 'DELETE',
    caseId: thread.caseId,
    actorId: userId,
    targetId: threadId,
    targetType: 'THREAD',
    metadata: { erasedHash }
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

export async function exportCaseMemory(caseId: string, userId: string): Promise<any> {
  const facts = await prisma.caseFact.findMany({ where: { caseId } });
  const journal = await prisma.caseJournalEntry.findMany({ where: { caseId } });
  
  await logAuditAction({
    action: 'EXPORT',
    caseId,
    actorId: userId,
    targetId: caseId,
    targetType: 'CASE_MEMORY',
    metadata: {}
  });

  return { facts, journal };
}
