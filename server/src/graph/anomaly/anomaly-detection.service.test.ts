import { describe, it, expect, mock } from 'bun:test';
import { detectTransactionAnomalies } from './anomaly-detection.service.js';
import prisma from '../../lib/db.js';

// Mock the Prisma DB module
mock.module('../../lib/db.js', () => {
  return {
    default: {
      transaction: {
        findMany: mock(),
      },
      callRecord: {
        findMany: mock(),
      },
    },
  };
});

describe('Anomaly Detection', () => {
    describe('detectTransactionAnomalies', () => {
        it('returns empty array if fewer than 5 transactions', async () => {
            (prisma.transaction.findMany as any).mockResolvedValue([
                { id: '1', amount: 100 },
                { id: '2', amount: 150 },
                { id: '3', amount: 150 },
                { id: '4', amount: 150 },
            ]);
            const result = await detectTransactionAnomalies('case-1');
            expect(result).toEqual([]);
        });

        it('does not flag normal transactions', async () => {
            const amounts = [100, 101, 99, 100, 102, 100, 99, 101];
            const txs = amounts.map((amt, i) => ({
                id: `tx-${i}`,
                fromAccountId: 'acc1',
                toAccountId: 'acc2',
                amount: amt,
                occurredAt: new Date(2025, 1, 1, i)
            }));
            (prisma.transaction.findMany as any).mockResolvedValue(txs);

            const result = await detectTransactionAnomalies('case-1', 3.0);
            expect(result.length).toBe(0);
        });

        it('flags transaction far outside the mean+3sigma or IQR', async () => {
            const amounts = [100, 101, 99, 100, 102, 100, 99, 101, 10000];
            const txs = amounts.map((amt, i) => ({
                id: `tx-${i}`,
                fromAccountId: 'acc1',
                toAccountId: 'acc2',
                amount: amt,
                occurredAt: new Date(2025, 1, 1, i)
            }));
            (prisma.transaction.findMany as any).mockResolvedValue(txs);

            const result = await detectTransactionAnomalies('case-1', 3.0);
            expect(result.length).toBeGreaterThan(0);
            expect(result[0]!.transactionId).toBe('tx-8'); // the 10000 one
            
            // Due to huge variance, it might be both z_score and iqr, but it must be at least flagged
            expect(['z_score', 'iqr', 'both']).toContain(result[0]!.method);
        });
    });

});

