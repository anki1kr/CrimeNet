import { describe, it, expect } from 'bun:test';
import { getCaseTimeline, PER_SOURCE_LIMIT } from '../src/timeline/case-timeline.service.js';

const at = (iso: string) => new Date(iso);
const file = { id: 'f1', originalFileName: 'calls.csv', uploadedAt: at('2026-12-01T10:00:00Z') };

function store(rows: Record<string, unknown[]>, seen: unknown[] = []) {
  const table = (name: string) => ({
    findMany: async (args: { where: unknown }) => {
      seen.push(args.where);
      return rows[name] ?? [];
    },
  });
  return {
    evidenceFile: table('evidence'),
    callRecord: table('calls'),
    transaction: table('transactions'),
    caseJournalEntry: table('journal'),
  } as unknown as Parameters<typeof getCaseTimeline>[1];
}

describe('case timeline', () => {
  it('is empty when the case has no records', async () => {
    expect(await getCaseTimeline('c1', store({}))).toEqual({ events: [], truncated: false });
  });

  it('orders every source by time, asks only for this case and masks account numbers', async () => {
    const seen: unknown[] = [];
    const { events } = await getCaseTimeline('c1', store({
      evidence: [file],
      calls: [{ id: 'k', occurredAt: at('2026-11-03T00:00:00Z'), callType: 'VOICE_MO', durationSeconds: 30,
        callerPhone: { number: '+919800000001' }, calleePhone: { number: '+919800000002' }, sourceEvidence: file }],
      transactions: [{ id: 't', occurredAt: at('2026-11-02T00:00:00Z'), direction: 'DEBIT', currency: 'INR', mode: 'UPI',
        amount: { toFixed: () => '1500.00' }, fromAccount: { accountNumber: '123456789012' }, toAccount: null,
        counterpartyRaw: 'someone@upi', sourceEvidence: null }],
      journal: [{ id: 'j', kind: 'DECISION', summary: 'Freeze requested', createdAt: at('2026-11-01T00:00:00Z') }],
    }, seen));

    expect(events.map((e) => e.type)).toEqual(['decision', 'transaction', 'call', 'evidence_upload']);
    expect(events[1]!.summary).toBe('A/c ending 9012, UPI, someone@upi');
    expect(JSON.stringify(events)).not.toContain('123456789012');
    expect(events[2]!.provenance?.sourceTitle).toBe('calls.csv');
    expect(seen.every((where) => (where as { caseId: string }).caseId === 'c1')).toBe(true);
  });

  it('says when a source was cut off', async () => {
    const many = Array.from({ length: PER_SOURCE_LIMIT }, (_, i) => ({ ...file, id: `f${i}` }));
    expect((await getCaseTimeline('c1', store({ evidence: many }))).truncated).toBe(true);
  });
});
