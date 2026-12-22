import { expect, test, describe, mock } from 'bun:test';
import { previewImport, commitImport } from './import.service.js';

mock.module('../storage/object-store.js', () => ({
  downloadAsBuffer: async () => Buffer.from("aparty,bparty,date,time,dir\n9876543210,9123456780,15/04/2026,14:30:00,MO\n")
}));

mock.module('../lib/db.js', () => ({
  default: {
    evidenceFile: {
      findUnique: async () => ({ storageKey: 'test/key', sourceType: 'CDR', caseId: 'case-1', importSummary: null }),
      update: async () => ({})
    },
    callRecord: { createMany: async () => ({ count: 1 }) },
    phone: { upsert: async () => ({ id: 'phone-1' }) },
    phoneDeviceHistory: { upsert: async () => ({ id: 'hist-1' }) },
    outboxEvent: { create: async () => ({}) },
    caseNarrativeEmbedding: { findMany: async () => [] },
    person: { findMany: async () => [] },
    $transaction: async (cb: any) => cb()
  }
}));

describe('import.service', () => {
  test('previewImport executes without writing', async () => {
    const res = await previewImport('ev-1');
    expect(res.stats.validRows).toBe(1);
    expect(res.stats.previewRows.length).toBe(1);
    expect(res.fileType).toBe('CDR');
  });

  test('commitImport executes successfully', async () => {
    const mapping = { aParty: 'aparty', bParty: 'bparty', callDate: 'date', callTime: 'time', direction: 'dir' };
    const res = await commitImport('ev-1', mapping, null, 'user-1');
    expect(res.inserted).toBe(1);
  });
});
