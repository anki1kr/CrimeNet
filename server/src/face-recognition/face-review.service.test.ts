import { beforeEach, describe, expect, it, mock } from 'bun:test';

let face: Record<string, unknown>;
let linked = 0;
let candidates: { person: { id: string; fullName?: string }; score?: number }[] = [];
let caseFaces: Record<string, unknown>[] = [];
let writes: { op: string; args: any }[] = [];
let audited: { action: string; caseId?: string; metadata?: unknown }[] = [];
let auditFails = false;

const record = (op: string) => async (args: unknown) => {
  writes.push({ op, args });
  return { count: 1 };
};
const tx = {
  faceEmbedding: { update: record('update'), updateMany: record('updateMany') },
  rejectedFacePair: { upsert: record('refuse'), deleteMany: record('forget') },
};

mock.module('../lib/db.js', () => ({
  default: {
    faceEmbedding: { findUnique: async () => face, findMany: async () => caseFaces },
    person: {
      findUnique: async () => ({ id: 'p1', fullName: 'A', aliases: [], status: 'ACTIVE', updatedAt: new Date(), mergedIntoId: null }),
    },
    personCase: { count: async () => linked, findMany: async () => [] },
    $transaction: async (run: (client: typeof tx) => Promise<void>) => run(tx),
  },
}));
mock.module('../audit/audit.service.js', () => ({
  audit: {
    record: async (event: { action: string; caseId?: string }) => {
      if (auditFails) throw new Error('audit is down');
      audited.push(event);
    },
  },
}));
mock.module('../graph/writer/person.writer.js', () => ({ syncPersonNode: async () => undefined }));
mock.module('../people/people.access.js', () => ({ markedSensitive: async () => new Set() }));
mock.module('../vector-search/face-vector.service.js', () => ({ fetchFaceVector: async () => [1, 0] }));
mock.module('./face-match.service.js', () => ({ matchFace: async () => candidates }));

const { confirmFace, listCaseFaces, rejectFace } = await import('./face-review.service.js');

const officer = { id: 'u1', role: 'INSPECTOR' as const, policeStationId: 's1' };

beforeEach(() => {
  face = { id: 'f1', status: 'PENDING', personId: null, policeStationId: 's1', evidenceFile: { caseId: 'c1' } };
  linked = 1;
  candidates = [];
  writes = [];
  audited = [];
  auditFails = false;
});

describe('deciding a face', () => {
  it('names it after a person on the case, and records who did', async () => {
    await confirmFace(officer, 'f1', 'p1');
    expect(writes[0]?.args.data).toMatchObject({ personId: 'p1', status: 'CONFIRMED', reviewedById: 'u1' });
    expect(audited).toMatchObject([{ action: 'FACE_MATCH_CONFIRM', caseId: 'c1' }]);
  });

  it('refuses a name that is neither on the case nor suggested', async () => {
    linked = 0;
    await expect(confirmFace(officer, 'f1', 'p1')).rejects.toThrow('Add this person to the case first.');
    expect(writes).toEqual([]);
  });

  it('accepts a suggested person from another case', async () => {
    linked = 0;
    candidates = [{ person: { id: 'p1' } }];
    await confirmFace(officer, 'f1', 'p1');
    expect(writes[0]?.args.data.personId).toBe('p1');
  });

  it('keeps a face open when the officer says it is not that person', async () => {
    await rejectFace(officer, 'f1', 'p1');
    expect(writes.map((w) => w.op)).toEqual(['refuse', 'update']);
    expect(writes[1]?.args.data.status).toBe('PENDING');
  });

  it('changes nothing when the decision cannot be recorded', async () => {
    auditFails = true;
    await expect(confirmFace(officer, 'f1', 'p1')).rejects.toThrow('audit is down');
    await expect(rejectFace(officer, 'f1')).rejects.toThrow('audit is down');
    expect(writes).toEqual([]);
  });

  it('keeps another station out', async () => {
    face.policeStationId = 's2';
    await expect(confirmFace(officer, 'f1', 'p1')).rejects.toThrow('another police station');
  });
});

describe('listing the faces of a case', () => {
  beforeEach(() => {
    caseFaces = [{ id: 'f1', status: 'PENDING', personId: null, qualityScore: 0.8, createdAt: new Date(), reviewedAt: null, evidenceFile: { id: 'e1', originalFileName: 'a.jpg' }, person: null }];
    candidates = [0.9, 0.8, 0.7, 0.6].map((score, i) => ({ person: { id: `p${i}`, fullName: 'N' }, score }));
  });

  it('records the people it offers with their scores, and no others', async () => {
    const [shown] = await listCaseFaces(officer, 'c1');
    expect(shown!.suggestions.map((s) => s.personId)).toEqual(['p0', 'p1', 'p2']);
    expect(audited.map((a) => [a.action, a.metadata])).toEqual([
      ['FACE_MATCH_QUERY', { faces: 1, matches: [0.9, 0.8, 0.7].map((score, i) => ({ faceId: 'f1', personId: `p${i}`, score })) }],
    ]);
  });

  it('answers nothing when the search cannot be recorded', async () => {
    auditFails = true;
    await expect(listCaseFaces(officer, 'c1')).rejects.toThrow('audit is down');
  });
});
