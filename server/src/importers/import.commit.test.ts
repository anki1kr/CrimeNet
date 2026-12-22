import { beforeEach, describe, expect, mock, test } from 'bun:test';

const CSV = 'date,narration,withdrawal,deposit,counterpartyaccount,counterpartyifsc\n15/04/2026,transfer,0.00,5000.00,998877665544,SBIN0001234\n';
const CDR = 'aparty,bparty,date,time\n9876543210,9123456780,15/04/2026,14:30:00\n';

let csv = CSV;
let file: Record<string, unknown>;
let updates: Array<Record<string, unknown>>;
let accounts: Array<Record<string, unknown>>;
let transactions: Array<Record<string, unknown>>;
let linkedAccountIds: string[];
let events: Array<Record<string, unknown>>;

mock.module('../storage/object-store.js', () => ({ downloadAsBuffer: async () => Buffer.from(csv) }));
let ownersLinkedFor: string[] = [];
let linkingFails = false;
mock.module('../entity-resolution/known-owners.service.js', () => ({
  linkKnownOwners: async (caseId: string) => {
    if (linkingFails) throw new Error('database went away');
    ownersLinkedFor.push(caseId);
  },
}));
const matchesSuggestedFor: string[] = [];
mock.module('../entity-resolution/suggest-matches.service.js', () => ({
  suggestMatches: async (caseId: string) => void matchesSuggestedFor.push(caseId),
}));
mock.module('../lib/db.js', () => ({
  default: {
    evidenceFile: {
      findUnique: async () => file,
      update: async (args: { data: Record<string, unknown> }) => void updates.push(args.data),
    },
    bankAccount: {
      findFirst: async (args: { where: { id: string } }) => (linkedAccountIds.includes(args.where.id) ? { id: args.where.id } : null),
      upsert: async (args: { create: Record<string, unknown> }) => {
        accounts.push(args.create);
        return { id: `acc-${String(args.create.accountNumber)}` };
      },
    },
    transaction: {
      createMany: async (args: { data: Array<Record<string, unknown>> }) => {
        transactions.push(...args.data);
        return { count: args.data.length };
      },
    },
    callRecord: { createMany: async () => ({ count: 1 }) },
    outboxEvent: { create: async (args: { data: Record<string, unknown> }) => void events.push(args.data) },
    phone: { upsert: async () => ({ id: 'phone-1' }) },
    phoneDeviceHistory: { upsert: async () => ({}) },
  },
}));

const { commitImport, previewImport } = await import('./import.service.js');

const holderAccount = { accountNumber: '112233445566', ifsc: 'HDFC0000123', bankName: 'HDFC Bank' };

beforeEach(() => {
  csv = CSV;
  file = { storageKey: 'k', sourceType: 'BANK_STATEMENT', caseId: 'case-1', importSummary: null };
  updates = [];
  accounts = [];
  transactions = [];
  linkedAccountIds = [];
  events = [];
  ownersLinkedFor = [];
  linkingFails = false;
});

describe('commitImport: owners the case already knows', () => {
  test('links them once the rows are in', async () => {
    file = { ...file, sourceType: 'CDR' };
    csv = 'aparty,bparty,date,time,dir\n9876543210,9123456780,15/04/2026,14:30:00,MO\n';
    const mapping = { aParty: 'aparty', bParty: 'bparty', callDate: 'date', callTime: 'time', direction: 'dir' };
    await commitImport('ev', mapping, null, 'u1');
    expect(matchesSuggestedFor).toContain('case-1');
    expect(ownersLinkedFor).toEqual(['case-1']);
  });

  test('leaves the import open to be run again when linking fails', async () => {
    linkingFails = true;
    await expect(commitImport('ev', undefined, null, 'u1', undefined, { holderAccount })).rejects.toThrow('database went away');
    expect(updates).toEqual([]);
  });
});

describe('commitImport: the holder account', () => {
  test('creates the statement holder and links both sides of each transfer', async () => {
    const result = await commitImport('ev', undefined, null, 'u1', undefined, { holderAccount });

    expect(result.inserted).toBe(1);
    expect(events).toEqual([{ topic: 'graph.project', payload: { caseId: 'case-1' } }]);
    expect(accounts[0]).toMatchObject(holderAccount);
    expect(accounts[1]).toMatchObject({ accountNumber: '998877665544', ifsc: 'SBIN0001234', bankName: 'SBIN' });
    expect(transactions[0]).toMatchObject({ direction: 'CREDIT', toAccountId: 'acc-112233445566', fromAccountId: 'acc-998877665544' });
  });

  test('refuses an account id that has nothing to do with this case', async () => {
    await expect(commitImport('ev', undefined, null, 'u1', 'someone-elses-account')).rejects.toMatchObject({ statusCode: 404 });
    expect(transactions).toEqual([]);
  });

  test('accepts an account already linked to this case', async () => {
    linkedAccountIds = ['acc-9'];
    await commitImport('ev', undefined, null, 'u1', 'acc-9');
    expect(transactions[0]).toMatchObject({ toAccountId: 'acc-9' });
  });
});

describe('commitImport: failed and unclassified files', () => {
  test('an import where every row fails is an error and can be repeated', async () => {
    file.sourceType = 'CDR';
    csv = CDR;
    await expect(commitImport('ev', { aParty: 'nothing' }, null, 'u1')).rejects.toMatchObject({ statusCode: 422 });
    expect(updates).toEqual([]);
    expect(accounts).toEqual([]);
  });

  test('a stored summary that imported nothing does not block a new attempt', async () => {
    file.sourceType = 'CDR';
    csv = CDR;
    file.importSummary = { evidenceFileId: 'ev', inserted: 0, skipped: 0, errorRows: [], profileUsed: null };
    const result = await commitImport('ev', { aParty: 'aparty', bParty: 'bparty', callDate: 'date', callTime: 'time' }, null, 'u1');
    expect(result.inserted).toBe(1);
  });

  test('a file uploaded without a type is classified by the import', async () => {
    file.sourceType = null;
    await expect(previewImport('ev')).rejects.toMatchObject({ statusCode: 400 });
    expect((await previewImport('ev', undefined, undefined, 'BANK_STATEMENT')).stats.validRows).toBe(1);
    expect(updates).toEqual([]);

    await commitImport('ev', undefined, null, 'u1', undefined, { holderAccount, sourceType: 'BANK_STATEMENT' });
    expect(updates[0]).toMatchObject({ sourceType: 'BANK_STATEMENT', processingStatus: 'COMPLETED' });
  });

  test('a file already classified cannot be reclassified by an import', async () => {
    file.sourceType = 'FIR';
    await expect(commitImport('ev', undefined, null, 'u1', undefined, { sourceType: 'CDR' })).rejects.toMatchObject({ statusCode: 409 });
  });
});
