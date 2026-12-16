import { describe, it, expect, mock, beforeEach } from 'bun:test';

let entities: { text: string; normalized: string; label: string }[] = [];
let chunks: { recognizedFields: unknown }[] = [];
let roles: ReadonlyMap<string, string> = new Map();

mock.module('../../lib/db.js', () => ({
  default: {
    extractedEntity: { findMany: async () => entities },
    caseNarrativeEmbedding: { findMany: async () => chunks },
  },
}));
mock.module('../../services/entity-resolution.service.js', () => ({
  resolveExtractedPersons: async (_names: string[], _caseId: string, _fileId: string, given: Map<string, string>) => {
    roles = given;
    return [];
  },
}));
mock.module('../../graph/request-projection.js', () => ({ requestGraphProjection: async () => undefined }));

const { linkEntitiesStep } = await import('./link-entities.step.js');
const person = (name: string, label: string) => ({ text: name, normalized: name, label });
const run = () => linkEntitiesStep({ evidenceFileId: 'file-1', caseId: 'case-1' });

describe('roles given to people read from a file', () => {
  beforeEach(() => {
    chunks = [{ recognizedFields: {} }];
  });

  it('does not make anyone a suspect on a guess from the wording', async () => {
    entities = [person('Deepak Verma', 'accused'), person('Kavita Rao', 'complainant')];
    await run();

    expect(roles.get('Deepak Verma')).toBe('ASSOCIATE');
    expect(roles.get('Kavita Rao')).toBe('WITNESS');
  });

  it('records a suspect where the file names them as accused', async () => {
    entities = [person('Imran Sheikh', 'person'), person('Deepak Verma', 'accused')];
    chunks = [{ recognizedFields: { accusedParticulars: { value: 'Imran Sheikh, son of not known' } } }];
    await run();

    expect(roles.get('Imran Sheikh')).toBe('SUSPECT');
    expect(roles.get('Deepak Verma')).toBe('ASSOCIATE');
  });
});
