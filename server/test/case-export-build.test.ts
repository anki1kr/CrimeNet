/** The export builds a real ZIP; the custody log includes the audit rows the evidence code writes. */
import { describe, expect, it, mock } from 'bun:test';
import { Readable } from 'node:stream';

let zip = Buffer.alloc(0);
let auditQuery: unknown;
const updates: Array<Record<string, unknown>> = [];

mock.module('../src/lib/db.js', () => ({
  default: {
    caseExport: {
      create: async () => ({ id: 'export-1' }),
      update: async ({ data }: { data: Record<string, unknown> }) => (updates.push(data), { id: 'export-1', ...data }),
    },
    evidenceFile: {
      findMany: async () => [{ id: 'ev-1', storageKey: 'k1', originalFileName: 'fir.txt', sha256Hash: 'a', sha512Hash: 'b', ledgerTxId: null, sizeBytes: 5n }],
    },
    auditLog: { findMany: async (query: unknown) => ((auditQuery = query), []) },
  },
}));
mock.module('../src/storage/object-store.js', () => ({
  uploadStream: async (_key: string, body: Readable) => {
    const chunks: Buffer[] = [];
    for await (const chunk of body) chunks.push(Buffer.from(chunk as Buffer));
    zip = Buffer.concat(chunks);
  },
  downloadStream: async () => Readable.from([Buffer.from('hello')]),
}));
mock.module('../src/ledger/ledger-client.service.js', () => ({ anchorOnLedger: async () => null }));
mock.module('../src/audit/audit.service.js', () => ({ audit: { record: async () => {} }, logAuditAction: async () => {} }));

const { createCaseExport } = await import('../src/case-export/case-export.service.js');

describe('createCaseExport', () => {
  it('writes a ZIP holding the manifest, the report and the evidence', async () => {
    const record = await createCaseExport('case-1', 'sup-1');
    expect(record).toMatchObject({ status: 'COMPLETED' });
    expect(zip.subarray(0, 2).toString()).toBe('PK');
    const listing = zip.toString('latin1');
    for (const name of ['manifest.json', 'report.pdf', 'evidence/fir.txt']) expect(listing).toContain(name);
  });

  it('collects custody events recorded against evidence', () => {
    expect(auditQuery).toMatchObject({ where: { caseId: 'case-1', resourceType: { in: ['evidence', 'EvidenceFile'] } } });
  });
});
