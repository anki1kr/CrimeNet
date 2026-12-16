import { beforeEach, describe, expect, mock, test } from 'bun:test';

let file: { sourceType: string | null; importSummary: unknown };
let statuses: string[] = [];

mock.module('../lib/db.js', () => ({
  default: {
    evidenceFile: {
      findUnique: async () => file,
      update: async (args: { data: { processingStatus: string } }) => void statuses.push(args.data.processingStatus),
    },
    evidenceStageLog: { create: async () => ({ id: 'log' }), update: async () => ({}), findFirst: async () => null },
  },
}));
mock.module('./steps/anchor-original.step.js', () => ({ anchorOriginalStep: async () => {} }));
mock.module('../importers/import.service.js', () => ({ commitImport: async () => ({}) }));

const { processEvidence } = await import('./functions/process-evidence.js');

const handler = (processEvidence as unknown as {
  fn: (ctx: { event: unknown; step: { run: (name: string, op: () => Promise<unknown>) => Promise<unknown> } }) => Promise<unknown>;
}).fn;

const run = () =>
  handler({
    event: { data: { evidenceFileId: 'ev', caseId: 'c', storageKey: 'k', mimeType: 'text/csv', fileName: 'a.csv' } },
    step: { run: (_name, op) => op() },
  });

beforeEach(() => {
  statuses = [];
});

describe('tabular evidence processing', () => {
  test('a CSV with no source type waits for review instead of failing', async () => {
    file = { sourceType: null, importSummary: null };
    await run();
    expect(statuses).toEqual(['PROCESSING', 'NEEDS_REVIEW']);
  });

  test('a classified file is not called completed before anything is imported', async () => {
    file = { sourceType: 'CDR', importSummary: null };
    await run();
    expect(statuses).toEqual(['PROCESSING', 'NEEDS_REVIEW']);
  });

  test('is completed when its rows are already imported', async () => {
    file = { sourceType: 'CDR', importSummary: { inserted: 3 } };
    await run();
    expect(statuses).toEqual(['PROCESSING', 'COMPLETED']);
  });
});
