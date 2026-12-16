/** The export builds a real ZIP; the custody log includes the audit rows the evidence code writes. */
import { describe, expect, it, mock } from 'bun:test';
import { Readable } from 'node:stream';
import { createHash } from 'node:crypto';

let zip = Buffer.alloc(0);
let auditQuery: unknown;
let stored: () => Readable = () => Readable.from([Buffer.from('hello')]);
const hello = createHash('sha256').update('hello').digest('hex');
const file = (id: string) => ({ id, storageKey: id, originalFileName: 'fir.txt', sha256Hash: hello, sha512Hash: 'b', ledgerTxId: null, sizeBytes: 5n });
const updates: Array<Record<string, unknown>> = [];

mock.module('../src/lib/db.js', () => ({
  default: {
    personCase: { findMany: async () => [] },
    caseExport: {
      create: async () => ({ id: 'export-1' }),
      update: async ({ data }: { data: Record<string, unknown> }) => (updates.push(data), { id: 'export-1', ...data }),
    },
    evidenceFile: {
      findMany: async () => [file('ev-1'), file('ev-2')],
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
  downloadStream: async () => stored(),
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
    for (const name of ['manifest.json', 'report.pdf', 'evidence/fir.txt', 'evidence/2-fir.txt']) expect(listing).toContain(name);
  });

  it('stops when a listed file cannot be read', async () => {
    stored = () => {
      throw new Error('NoSuchKey');
    };
    await expect(createCaseExport('case-1', 'sup-1')).rejects.toThrow('could not be read');
    expect(updates.at(-1)).toMatchObject({ status: 'FAILED' });
  });

  it('stops when a stored file no longer matches its recorded hash', async () => {
    stored = () => Readable.from([Buffer.from('changed')]);
    await expect(createCaseExport('case-1', 'sup-1')).rejects.toThrow('no longer matches');
    expect(updates.at(-1)).toMatchObject({ status: 'FAILED' });
  });

  it('collects custody events recorded against evidence', () => {
    expect(auditQuery).toMatchObject({ where: { caseId: 'case-1', resourceType: { in: ['evidence', 'EvidenceFile'] } } });
  });
});
