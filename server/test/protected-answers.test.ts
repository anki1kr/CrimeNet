/** A protected person is not named in anything generated or exported from their case. */
import { describe, expect, it, mock } from 'bun:test';
import { Readable } from 'node:stream';
import { createHash } from 'node:crypto';

const NAME = 'Sunita Deshmukh';
const said = `${NAME} made the statement.`;
const hello = createHash('sha256').update('hello').digest('hex');
let zip = Buffer.alloc(0);
let reported = '';

mock.module('../src/lib/db.js', () => ({
  default: {
    case: { findUnique: async () => ({ id: 'case-1', policeStationId: 'ps-1', classification: 'ROUTINE' }) },
    caseAssignment: { findFirst: async () => ({ role: 'OWNER' }) },
    breakGlassGrant: { findFirst: async () => null },
    personCase: {
      findMany: async () => [
        { id: 'l1', personId: 'p1', role: 'VICTIM', sensitivity: 'VICTIM_SEXUAL_OFFENCE', person: { fullName: NAME, aliases: [], isMinor: false, caseLinks: [] } },
      ],
    },
    ownership: { findMany: async () => [] },
    chatThread: { findUnique: async () => null },
    caseExport: { create: async () => ({ id: 'export-1' }), update: async ({ data }: { data: object }) => ({ id: 'export-1', ...data }) },
    evidenceFile: {
      findMany: async () => [{ id: 'ev-1', storageKey: 'k', originalFileName: `statement of ${NAME}.txt`, sha256Hash: hello, sha512Hash: 'b', ledgerTxId: null }],
    },
    user: { findUniqueOrThrow: async () => ({ id: 'sup-1', name: 'Officer', role: 'SUPERVISOR', policeStation: null }) },
    auditLog: {
      findMany: async () => [{ action: 'EVIDENCE_VIEW', createdAt: new Date(), userId: 'u1', actorType: 'USER', purpose: `Read for ${NAME}`, resourceType: 'evidence', resourceId: 'ev-1' }],
    },
  },
}));
const record = async () => {};
mock.module('../src/audit/audit.service.js', () => ({ audit: { record, recordRead: record }, logAuditAction: record }));
mock.module('../src/rag/workflow.js', () => ({
  executeAgenticNlQuery: async () => ({ results: [{ answer: said }], sources: [{ text: said }] }),
  submitChatQuery: async () => ({ threadId: 't', results: [{ answer: said }] }),
  resumeChatQuery: async () => ({ results: [{ answer: said }] }),
  agenticRagApp: { getState: async () => ({ values: { userId: 'u1', caseId: 'case-1' }, next: ['proposeWrite'] }) },
}));
mock.module('../src/nl-query/pending-changes.js', () => ({
  listPending: async () => [{ caseId: 'case-1', resolvedNames: { p1: NAME }, reasoning: said }],
  findPending: async () => null,
  clearPending: async () => {},
}));
mock.module('../src/memory/memory-store.js', () => ({
  DefaultMemoryStore: class {
    listThreads = async () => [{ id: 't', title: said }];
    getThreadMessages = async () => [{ content: said }];
    listJournal = async () => [{ summary: said }];
  },
}));
mock.module('../src/vector-search/narrative-vector.service.js', () => ({ searchCaseNarrative: async () => [{ textSnippet: said }] }));
mock.module('../src/storage/object-store.js', () => ({
  uploadStream: async (_key: string, body: Readable) => {
    const chunks: Buffer[] = [];
    for await (const chunk of body) chunks.push(Buffer.from(chunk as Buffer));
    zip = Buffer.concat(chunks);
  },
  downloadStream: async () => Readable.from([Buffer.from('hello')]),
}));
mock.module('../src/ledger/ledger-client.service.js', () => ({ anchorOnLedger: async () => null }));
mock.module('../src/case-export/export-pdf.service.js', () => ({
  generatePdfReport: async (manifest: object) => Buffer.from((reported = JSON.stringify(manifest))),
}));

const nl = await import('../src/controllers/nl-query.controller.js');
const { MemoryController } = await import('../src/controllers/memory.controller.js');
const { handleSemanticSearch } = await import('../src/controllers/semantic-search.controller.js');
const { createCaseExport } = await import('../src/case-export/case-export.service.js');

/** Runs one handler and returns what it sent. */
async function sent(handler: (req: never, res: never) => unknown, req: object): Promise<string> {
  let body = '';
  const res = {
    locals: { caseId: 'case-1' },
    status() {
      return this;
    },
    json(value: unknown) {
      body = JSON.stringify(value);
    },
  };
  const user = { id: 'u1', role: 'SUPERVISOR', policeStationId: 'ps-1' };
  await handler({ session: { user }, params: {}, query: {}, body: {}, ...req } as never, res as never);
  return body;
}

const clean = (text: string) => {
  expect(text).toContain('[Protected person 1]');
  expect(text).not.toContain('Sunita');
  expect(text).not.toContain('Deshmukh');
};

describe('generated text', () => {
  it('masks a query answer and its sources', async () => {
    clean(await sent(nl.handleNlQuery, { body: { caseId: 'case-1', question: 'who' } }));
  });

  it('masks a resumed answer and the changes waiting for a decision', async () => {
    clean(await sent(nl.handleResumeQuery, { params: { threadId: 't' }, body: { decision: 'approve' } }));
    clean(await sent(nl.handleListChanges, {}));
  });

  it('masks saved chat, the journal and search passages', async () => {
    clean(await sent(MemoryController.listThreads, { params: { caseId: 'case-1' } }));
    clean(await sent(MemoryController.getMessages, { params: { id: 't' } }));
    clean(await sent(MemoryController.getJournal, { params: { caseId: 'case-1' } }));
    clean(await sent(handleSemanticSearch, { query: { caseId: 'ckaaaaaaaaaaaaaaaaaaaaaaa', query: 'x' } }));
  });
});

describe('case export', () => {
  it('does not name them in the file list, the report or the custody log', async () => {
    await createCaseExport('case-1', 'sup-1');
    const listing = zip.toString('latin1');
    expect(listing).toContain('evidence/statement of [Protected person 1].txt');
    expect(listing).not.toContain('Deshmukh');
    expect(reported).toContain('Read for [Protected person 1]');
    expect(reported).not.toContain('Deshmukh');
  });
});
