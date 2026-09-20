// @ts-nocheck
mock.module('../env.js', () => ({
  env: { FACE_RECOGNITION_SERVICE_URL: 'http://test', INTERNAL_SERVICE_KEY: 'test' }
}));
import { describe, it, expect, mock, beforeEach } from 'bun:test';
import { handleChatQuery } from './nl-query.controller.js';
import { AppError } from '../types/app-error.js';

// Mock dependencies
const mockUploadToR2 = mock(() => Promise.resolve());
mock.module('../lib/r2.js', () => ({
  uploadToR2: mockUploadToR2,
}));

const mockPrisma = {
  evidenceFile: {
    create: mock(() => Promise.resolve()),
    update: mock(() => Promise.resolve()),
  },
  case: {
    findUnique: mock(() => Promise.resolve({ policeStationId: 'station-1' })),
  },
  personCase: {
    findMany: mock(() => Promise.resolve([{ personId: 'p-1' }])),
  }
};
mock.module('../lib/db.js', () => ({
  default: mockPrisma,
}));

const mockMatchFace = mock(() => Promise.resolve([{ person: { id: 'p-1', fullName: 'John' }, score: 0.95 }]));
mock.module('../face-recognition/face-match.service.js', () => ({
  matchFace: mockMatchFace,
}));

const mockSubmitChatQuery = mock(() => Promise.resolve({ pendingApproval: true, proposal: {} }));
mock.module('../nl-query/query-graph.service.js', () => ({
  submitChatQuery: mockSubmitChatQuery,
}));

const mockLogAuditAction = mock(() => Promise.resolve());
mock.module('../audit/audit.service.js', () => ({
  logAuditAction: mockLogAuditAction,
}));

const mockImportCdrFile = mock(() => Promise.resolve({ rowsSkipped: [] }));
mock.module('../services/cdr-import.service.js', () => ({
  importCdrFile: mockImportCdrFile,
}));

const mockImportTransactionFile = mock(() => Promise.resolve({ rowsSkipped: [] }));
mock.module('../services/transaction-import.service.js', () => ({
  importTransactionFile: mockImportTransactionFile,
}));

// Mock global fetch for face recognition
globalThis.fetch = mock(() => Promise.resolve({ ok: true, json: () => Promise.resolve({ faces: [{ embedding: [0.1, 0.2] }] }) })) as any;

describe('nl-query.controller attachment routing', () => {
  beforeEach(() => {
    mockUploadToR2.mockClear();
    mockPrisma.evidenceFile.create.mockClear();
    mockMatchFace.mockClear();
    mockSubmitChatQuery.mockClear();
    mockImportCdrFile.mockClear();
    mockImportTransactionFile.mockClear();
    (globalThis.fetch as any).mockClear();
  });

  it('routes image attachment to face matching and produces gated proposal', async () => {
    const req = {
      body: { caseId: 'case-1', question: 'Who is this?' },
      file: { mimetype: 'image/jpeg', buffer: Buffer.from('img'), originalname: 'test.jpg', size: 100 },
      session: { user: { id: 'user-1', role: 'INSPECTOR' } },
      ip: '127.0.0.1'
    } as any;
    const res = { json: mock(() => {}), status: mock(() => res) } as any;

    await handleChatQuery(req, res);

    // Should call face recognition API
    expect(globalThis.fetch).toHaveBeenCalled();
    // Should call matchFace with the embedding
    expect(mockMatchFace).toHaveBeenCalled();
    // Should pass the write intent and LinkPersonToEvidence proposal to submitChatQuery
    const submitArgs = mockSubmitChatQuery.mock.calls[0];
    expect(submitArgs![4].intent).toBe('write');
    expect(submitArgs![4].proposal.type).toBe('LinkPersonToEvidence');
    expect(submitArgs![4].proposal.personId).toBe('p-1');
  });

  it('routes CSV attachment to accurate preview-before-commit', async () => {
    const req = {
      body: { caseId: 'case-1', question: 'Analyze these calls' },
      file: { mimetype: 'text/csv', buffer: Buffer.from('calling_number,called_number'), originalname: 'calls.csv', size: 100 },
      session: { user: { id: 'user-1', role: 'INSPECTOR' } },
      ip: '127.0.0.1'
    } as any;
    const res = { json: mock(() => {}), status: mock(() => res) } as any;

    await handleChatQuery(req, res);

    // Should call importCdrFile with previewOnly = true
    expect(mockImportCdrFile).toHaveBeenCalled();
    const cdrArgs = mockImportCdrFile.mock.calls[0]!;
    expect(cdrArgs[4]).toEqual({ dryRun: true }); // previewOnly flag is the 5th argument

    // Should pass the ImportCsv proposal to submitChatQuery
    const submitArgs = mockSubmitChatQuery.mock.calls[0];
    expect(submitArgs![4].intent).toBe('write');
    expect(submitArgs![4].proposal.type).toBe('ImportCsv');
    expect(submitArgs![4].proposal.format).toBe('CDR');
  });

  it('rejects access without caseId and question before processing', async () => {
    const req = {
      body: { question: 'What?' }, // missing caseId
      file: { mimetype: 'image/jpeg', buffer: Buffer.from('img') },
      session: { user: { id: 'user-1', role: 'INSPECTOR' } },
    } as any;
    const res = { json: mock(() => {}), status: mock(() => res) } as any;

    let err: any;
    try {
      await handleChatQuery(req, res);
    } catch (e) {
      err = e;
    }

    expect(err).toBeInstanceOf(AppError);
    expect(err.statusCode).toBe(400);
    expect(mockUploadToR2).not.toHaveBeenCalled(); // No processing happened
  });
});


