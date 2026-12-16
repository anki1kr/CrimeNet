import { beforeEach, describe, expect, it, mock } from 'bun:test';

let ledger: { id: string; seq: number; status: string } | null = null;
let stored: { ledgerTxId: string | null } = { ledgerTxId: null };
let alerts: Record<string, unknown>[] = [];
let queued: Record<string, unknown>[] = [];
let anchors = 0;

mock.module('../lib/db.js', () => ({
  default: {
    securityAlert: {
      findFirst: async () => alerts[0] ?? null,
      create: async ({ data }: { data: Record<string, unknown> }) => void alerts.push(data),
    },
    outboxEvent: { create: async ({ data }: { data: Record<string, unknown> }) => void queued.push(data) },
    ledgerAnchor: { create: async () => ({ id: `anchor-${++anchors}` }) },
    evidenceFile: {
      findUnique: async () => stored,
      update: async ({ data }: { data: { ledgerTxId: string } }) => void (stored = data),
    },
  },
}));
mock.module('./ledger-client.service.js', () => ({ anchorOnLedger: async () => ledger }));

const { anchorEvidenceFile, retryEvidenceAnchor } = await import('./evidence-anchoring.service.js');

beforeEach(() => {
  ledger = null;
  stored = { ledgerTxId: null };
  alerts = [];
  queued = [];
  anchors = 0;
});

describe('a ledger that cannot be reached', () => {
  it('raises an alert about nobody, once, and queues a retry', async () => {
    await anchorEvidenceFile('ev-1', 'abc');
    await anchorEvidenceFile('ev-1', 'abc');
    expect(alerts).toEqual([
      expect.objectContaining({ kind: 'LEDGER_ANCHOR_FAILURE', severity: 'HIGH' }),
    ]);
    expect(alerts[0]).not.toHaveProperty('userId');
    expect(queued[0]).toMatchObject({ topic: 'ledger.anchor.retry', payload: { resourceId: 'ev-1', payloadHash: 'abc' } });
  });

  it('fails the retry while it is still down, and anchors once it is back', async () => {
    await expect(retryEvidenceAnchor('ev-1', 'abc')).rejects.toThrow('did not take');
    ledger = { id: 'l1', seq: 7, status: 'ok' };
    expect(await retryEvidenceAnchor('ev-1', 'abc')).toBe('anchored');
    expect(await retryEvidenceAnchor('ev-1', 'abc')).toBe('nothing-to-do');
    expect(anchors).toBe(1);
  });
});
