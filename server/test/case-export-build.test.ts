/** The export builds a real ZIP; the custody log includes the audit rows the evidence code writes. */
import { describe, expect, it, mock } from 'bun:test';
import { Readable } from 'node:stream';
import { createHash } from 'node:crypto';
import * as yauzl from 'yauzl';

let zip = Buffer.alloc(0);
let auditQuery: unknown;
let stored: () => Readable = () => Readable.from([Buffer.from('hello')]);
const hello = createHash('sha256').update('hello').digest('hex');
const file = (id: string) => ({ id, storageKey: id, originalFileName: 'fir.txt', sha256Hash: hello, sha512Hash: 'b', ledgerTxId: null, sizeBytes: 5n });
let ledgerUp = true;
let anchoredHash = '';
let anchoredBeforeUpload = false;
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
    user: { findUniqueOrThrow: async () => ({ id: 'sup-1', name: 'Asha Rao', role: 'SUPERVISOR', policeStation: { name: 'Rohini' } }) },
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
mock.module('../src/ledger/ledger-client.service.js', () => ({
  anchorOnLedger: async (payload: { payloadHash: string }) => {
    anchoredBeforeUpload = zip.length === 0;
    anchoredHash = payload.payloadHash;
    return ledgerUp ? { status: 'anchored', seq: '7', id: 'entry-7', entryHash: 'e'.repeat(64) } : null;
  },
}));
mock.module('../src/audit/audit.service.js', () => ({ audit: { record: async () => {} }, logAuditAction: async () => {} }));

/** The text of one entry of the last package. */
async function entry(name: string): Promise<string> {
  const opened = await yauzl.fromBufferPromise(zip);
  for await (const found of opened.eachEntry()) {
    if (found.fileName !== name) continue;
    const chunks: Buffer[] = [];
    for await (const chunk of await opened.openReadStreamPromise(found)) chunks.push(chunk as Buffer);
    return Buffer.concat(chunks).toString('utf-8');
  }
  throw new Error(`${name} is not in the package`);
}

const { createCaseExport } = await import('../src/case-export/case-export.service.js');

describe('createCaseExport', () => {
  it('writes a ZIP holding the manifest, the report and the evidence', async () => {
    const record = await createCaseExport('case-1', 'sup-1');
    expect(record).toMatchObject({ status: 'COMPLETED' });
    expect(zip.subarray(0, 2).toString()).toBe('PK');
    const listing = zip.toString('latin1');
    for (const name of ['manifest.json', 'report.pdf', 'evidence/fir.txt', 'evidence/2-fir.txt']) expect(listing).toContain(name);
  });

  it('says who asked for it, when, and for which files', async () => {
    await createCaseExport('case-1', 'sup-1', { evidenceIds: ['ev-1', 'ev-2'] });
    const manifest = JSON.parse(await entry('manifest.json'));
    expect(manifest).toMatchObject({
      exportId: 'export-1',
      requestedBy: { id: 'sup-1', name: 'Asha Rao', role: 'SUPERVISOR', station: 'Rohini' },
      filters: { evidenceIds: ['ev-1', 'ev-2'] },
    });
    expect(Date.parse(manifest.generatedAt)).toBeGreaterThan(0);

    await createCaseExport('case-1', 'sup-1');
    expect(JSON.parse(await entry('manifest.json')).filters).toEqual({ evidenceIds: null });
  });

  it('carries the ledger entry that holds its fingerprint', async () => {
    zip = Buffer.alloc(0);
    const record = await createCaseExport('case-1', 'sup-1');
    const anchor = JSON.parse(await entry('anchor.json'));
    const manifestHash = createHash('sha256').update(await entry('manifest.json')).digest('hex');
    expect(anchoredBeforeUpload).toBe(true);
    expect(anchor).toEqual({ manifestHash, ledgerEntryId: 'entry-7', ledgerSeq: 7, entryHash: 'e'.repeat(64) });
    expect(anchoredHash).toBe(manifestHash);
    expect(record).toMatchObject({ ledgerAnchorId: 'entry-7' });
  });

  it('is still made, and says so, when the ledger is down', async () => {
    ledgerUp = false;
    expect(await createCaseExport('case-1', 'sup-1')).toMatchObject({ status: 'COMPLETED', ledgerAnchorId: null });
    expect(JSON.parse(await entry('anchor.json')).ledgerEntryId).toBeNull();
    ledgerUp = true;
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
