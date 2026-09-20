// @ts-nocheck
import { describe, it, expect, beforeEach, mock } from 'bun:test';
import { importTransactionFile } from './transaction-import.service.js';

let createdTransactions: any[] = [];
let syncedEdges: any[] = [];
let accountDB: Record<string, any> = {};
let ownershipClaims: any[] = [];
let resolvedPersonName = 'Mr Ray Day'; // We will return this person for tests
let personsDB: Record<string, any> = {
  'person-ray': { id: 'person-ray', fullName: 'Mr Ray Day', status: 'UNIDENTIFIED' }
};

mock.module('../lib/db.js', () => ({
  default: {
    $transaction: async (cb: any) => {
      const tx = {
        bankAccount: {
          findUnique: ({ where }: any) => Promise.resolve(accountDB[`${where.accountNumber_ifsc.accountNumber}-${where.accountNumber_ifsc.ifsc}`] || null),
          create: ({ data }: any) => {
            const newAcc = { id: `acc-${data.accountNumber}`, ...data };
            accountDB[`${data.accountNumber}-${data.ifsc}`] = newAcc;
            return Promise.resolve(newAcc);
          }
        },
        transaction: {
          create: ({ data }: any) => {
            const record = { id: `tx-${createdTransactions.length}`, ...data };
            createdTransactions.push(record);
            return Promise.resolve(record);
          }
        },
        ownership: {
          findFirst: ({ where }: any) => {
            return Promise.resolve(ownershipClaims.find(c => c.personId === where.personId && c.bankAccountId === where.bankAccountId) || null);
          },
          create: ({ data }: any) => {
            const claim = { id: `claim-${ownershipClaims.length}`, ...data };
            ownershipClaims.push(claim);
            return Promise.resolve(claim);
          }
        }
      };
      return await cb(tx);
    }
  }
}));

mock.module('../graph/writer/transaction.writer.js', () => ({
  syncTransactionEdge: (edge: any) => {
    syncedEdges.push(edge);
    return Promise.resolve();
  }
}));

// Mock the entity resolution service
mock.module('./entity-resolution.service.js', () => ({
  resolveExtractedPersons: (names: string[], caseId: string) => {
    const results: any[] = [];
    for (const name of names) {
      if (name.toLowerCase() === 'mr ray day') {
        results.push(personsDB['person-ray']);
      } else {
        const p = { id: `person-${name.toLowerCase().replace(/\\s+/g, '-')}`, fullName: name };
        personsDB[p.id] = p;
        results.push(p);
      }
    }
    return Promise.resolve(results);
  }
}));

const validCsv1 = `Transaction_ID,Timestamp,Sender_Name,Sender_Account,Sender_IFSC,Receiver_Name,Receiver_Account,Receiver_IFSC,Amount,Channel,UTR_Ref,Narration
TXN1,2026-06-04 02:29:12,Mademoiselle Lilly Roussel,689109155743,UTIB0007781,Mr Ray Day,587196793514,UTIB0006610,381980.20,UPI,UPI607311000958,RENTAL ADVANCE TO MR RAY DAY`;

const validCsv2 = `Transaction_ID,Timestamp,Sender_Name,Sender_Account,Sender_IFSC,Receiver_Name,Receiver_Account,Receiver_IFSC,Amount,Channel,UTR_Ref,Narration
TXN2,2026-06-05 02:29:12,Mr Ray Day,587196793514,UTIB0006610,Jane Doe,111222333,HDFC0001,1000.00,UPI,UPI2,TEST`;

const malformedCsv = `Transaction_ID,Timestamp,Sender_Name,Sender_Account,Sender_IFSC,Receiver_Name,Receiver_Account,Receiver_IFSC,Amount,Channel,UTR_Ref,Narration
TXN1,invalid-date,Mademoiselle Lilly Roussel,689109155743,UTIB0007781,Mr Ray Day,587196793514,UTIB0006610,381980.20,UPI,UPI1,RENTAL
TXN2,2026-06-05 02:29:12,Mr Ray Day,,,Jane Doe,111222333,HDFC0001,1000.00,UPI,UPI2,TEST
TXN3,2026-06-05 02:29:12,Mr Ray Day,587196793514,UTIB0006610,Jane Doe,111222333,HDFC0001,invalid-amount,UPI,UPI2,TEST`;

describe('Transaction Import Service', () => {
  beforeEach(() => {
    createdTransactions = [];
    syncedEdges = [];
    accountDB = {};
    ownershipClaims = [];
  });

  it('imports valid CSV, creates accounts, ownership edges, and transactions', async () => {
    const buffer = Buffer.from(validCsv1);
    const summary = await importTransactionFile(buffer, 'case-1', 'evidence-1');

    expect(summary.accountsCreated).toBe(2);
    expect(summary.personsResolvedOrCreated).toBe(2);
    expect(summary.transactionsCreated).toBe(1);
    expect(summary.rowsSkipped.length).toBe(0);

    expect(createdTransactions.length).toBe(1);
    expect(syncedEdges.length).toBe(1);
    
    // Check ownership claims were created
    expect(ownershipClaims.length).toBe(2);
    
    const rayClaim = ownershipClaims.find(c => c.personId === 'person-ray');
    expect(rayClaim).toBeDefined();
    expect(rayClaim.bankAccountId).toBe('acc-587196793514');
  });

  it('does not duplicate persons or accounts for multiple files', async () => {
    const buffer1 = Buffer.from(validCsv1);
    await importTransactionFile(buffer1, 'case-1', 'evidence-1');
    
    // Second file has Mr Ray Day again
    const buffer2 = Buffer.from(validCsv2);
    const summary2 = await importTransactionFile(buffer2, 'case-1', 'evidence-2');
    
    // In second file: Mr Ray Day account already exists, Jane Doe account created
    expect(summary2.accountsCreated).toBe(1); 
    // The resolution service will return person-ray for Mr Ray Day, and a new one for Jane Doe
    // Meaning Mr Ray Day resolves to the SAME Person
    const rayClaimCount = ownershipClaims.filter(c => c.personId === 'person-ray').length;
    expect(rayClaimCount).toBe(1); // Should not create duplicate ownership claims
    
    expect(createdTransactions.length).toBe(2);
    expect(syncedEdges.length).toBe(2);
  });

  it('skips malformed rows', async () => {
    const buffer = Buffer.from(malformedCsv);
    const summary = await importTransactionFile(buffer, 'case-1', 'evidence-1');

    expect(summary.rowsSkipped.length).toBe(3);
    expect(summary.transactionsCreated).toBe(0);
    expect(summary.rowsSkipped[0].reason).toContain('Invalid date format');
    expect(summary.rowsSkipped[1].reason).toContain('Missing required fields');
    expect(summary.rowsSkipped[2].reason).toContain('Invalid amount');
  });
});

