/** Processing a document with no embedding provider, and who becomes a person on the case. */
import { describe, expect, it, mock } from 'bun:test';

process.env.LLM_API_KEY = '';
process.env.EMBEDDING_API_KEY = '';
process.env.EMBEDDING_BASE_URL = '';

const logs: Array<Record<string, unknown>> = [];
let entities: Array<{ text: string; normalized: string | null; label: string }> = [];
let resolved: { names: string[]; roles: Map<string, string> } | null = null;
const embed = mock(async () => 0);
const events: Array<Record<string, unknown>> = [];

mock.module('../lib/db.js', () => ({
  default: {
    evidenceStageLog: {
      findFirst: async () => null,
      create: async ({ data }: { data: Record<string, unknown> }) => (logs.push(data), { id: `log-${logs.length}` }),
      update: async () => ({}),
    },
    extractedEntity: {
      findMany: async ({ where }: { where: { label: { in: string[] } } }) =>
        entities.filter((e) => where.label.in.includes(e.label)),
    },
    outboxEvent: { create: async ({ data }: { data: Record<string, unknown> }) => void events.push(data) },
  },
}));
mock.module('../services/entity-resolution.service.js', () => ({
  resolveExtractedPersons: async (names: string[], _case: string, _file: string, roles: Map<string, string>) => {
    resolved = { names, roles };
    return names;
  },
}));
mock.module('./steps/anchor-original.step.js', () => ({ anchorOriginalStep: async () => {} }));
mock.module('./steps/chunk-and-persist.step.js', () => ({ chunkAndPersistStep: async () => {} }));
mock.module('./steps/extract-entities.step.js', () => ({ extractEntitiesStep: async () => {} }));
mock.module('./steps/embed-index.step.js', () => ({ embedAndIndexStep: embed }));

const { documentPipeline } = await import('./pipelines/document.pipeline.js');

const step = { run: async (_name: string, run: () => Promise<unknown>) => run() };
const event = { data: { evidenceFileId: 'ev-1', caseId: 'c-1', storageKey: 'k', mimeType: 'application/pdf', fileName: 'f.pdf' } };

describe('document pipeline without an embedding provider', () => {
  it('finishes, and records the search stage as skipped with the reason', async () => {
    await documentPipeline({ event, step });
    expect(embed).not.toHaveBeenCalled();
    const skipped = logs.find((l) => l.stage === 'EMBED_INDEX');
    expect(skipped?.status).toBe('SKIPPED');
    expect(skipped?.error).toContain('LLM_API_KEY');
  });

  it('creates people from role labels, keeping the strongest role for a repeated name', async () => {
    entities = [
      { text: 'Ramesh Kumar', normalized: null, label: 'person' },
      { text: 'Ramesh Kumar', normalized: null, label: 'accused' },
      { text: 'Vijay Singh', normalized: null, label: 'complainant' },
      { text: 'Rohini', normalized: null, label: 'location' },
    ];
    await documentPipeline({ event, step });
    expect(resolved!.names.sort()).toEqual(['Ramesh Kumar', 'Vijay Singh']);
    expect(resolved!.roles.get('Ramesh Kumar')).toBe('SUSPECT');
    expect(resolved!.roles.get('Vijay Singh')).toBe('WITNESS');
    expect(events).toEqual([{ topic: 'graph.project', payload: { caseId: 'c-1' } }]);
  });
});
