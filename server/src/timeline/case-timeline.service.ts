/** One case's events in time order, built only from stored records. */
import prisma from '../lib/db.js';

export const PER_SOURCE_LIMIT = 500;

export interface CaseEvent {
  id: string;
  caseId: string;
  type: 'call' | 'transaction' | 'evidence_upload' | 'note' | 'decision';
  title: string;
  summary?: string;
  timestamp: string;
  provenance?: { sourceType: string; sourceId: string; sourceTitle: string; recordedAt: string };
}

const lastFour = (account?: string | null) => (account ? `A/c ending ${account.slice(-4)}` : 'Unknown account');

const from = (file: { id: string; originalFileName: string; uploadedAt: Date } | null) =>
  file
    ? { sourceType: 'EVIDENCE', sourceId: file.id, sourceTitle: file.originalFileName, recordedAt: file.uploadedAt.toISOString() }
    : undefined;

const source = { select: { id: true, originalFileName: true, uploadedAt: true } };

type Store = Pick<typeof prisma, 'evidenceFile' | 'callRecord' | 'transaction' | 'caseJournalEntry'>;

export async function getCaseTimeline(caseId: string, db: Store = prisma) {
  const take = PER_SOURCE_LIMIT;
  const [evidence, calls, transactions, journal] = await Promise.all([
    db.evidenceFile.findMany({ where: { caseId }, orderBy: { uploadedAt: 'desc' }, take }),
    db.callRecord.findMany({
      where: { caseId },
      orderBy: { occurredAt: 'desc' },
      take,
      include: { callerPhone: true, calleePhone: true, sourceEvidence: source },
    }),
    db.transaction.findMany({
      where: { caseId },
      orderBy: { occurredAt: 'desc' },
      take,
      include: { fromAccount: true, toAccount: true, sourceEvidence: source },
    }),
    db.caseJournalEntry.findMany({ where: { caseId, kind: { in: ['FINDING', 'DECISION', 'NOTE'] } }, orderBy: { createdAt: 'desc' }, take }),
  ]);

  const events: CaseEvent[] = [
    ...evidence.map((f): CaseEvent => ({
      id: `evidence-${f.id}`,
      caseId,
      type: 'evidence_upload',
      title: `Evidence added: ${f.originalFileName}`,
      timestamp: f.uploadedAt.toISOString(),
      provenance: from(f),
    })),
    ...calls.map((c): CaseEvent => ({
      id: `call-${c.id}`,
      caseId,
      type: 'call',
      title: `${c.callerPhone.number} to ${c.calleePhone.number}`,
      summary: c.durationSeconds === null ? c.callType : `${c.callType}, ${c.durationSeconds} seconds`,
      timestamp: c.occurredAt.toISOString(),
      provenance: from(c.sourceEvidence),
    })),
    ...transactions.map((t): CaseEvent => {
      const other = t.toAccount ? lastFour(t.toAccount.accountNumber) : (t.counterpartyRaw ?? 'Unknown party');
      return {
        id: `transaction-${t.id}`,
        caseId,
        type: 'transaction',
        title: `${t.direction === 'CREDIT' ? 'Credit' : 'Debit'} of ${t.currency} ${t.amount.toFixed(2)}`,
        summary: `${lastFour(t.fromAccount?.accountNumber)}, ${t.mode}, ${other}`,
        timestamp: t.occurredAt.toISOString(),
        provenance: from(t.sourceEvidence),
      };
    }),
    ...journal.map((j): CaseEvent => ({
      id: `journal-${j.id}`,
      caseId,
      type: j.kind === 'DECISION' ? 'decision' : 'note',
      title: j.summary,
      timestamp: j.createdAt.toISOString(),
    })),
  ];

  events.sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  return { events, truncated: [evidence, calls, transactions, journal].some((rows) => rows.length === take) };
}
