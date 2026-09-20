import { describe, it, expect, mock } from 'bun:test';
import { detectTransactionAnomalies, detectCallBursts } from './anomaly-detection.service.js';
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

    describe('detectCallBursts', () => {
        it('identifies call burst within window', async () => {
            const phone = { number: '555-1234' };
            // 5 calls within 1 hour threshold (e.g. 5 calls in 30 mins)
            const calls = [
                { id: '1', callerPhoneId: 'p1', callerPhone: phone, occurredAt: new Date('2025-01-01T10:00:00Z') },
                { id: '2', callerPhoneId: 'p1', callerPhone: phone, occurredAt: new Date('2025-01-01T10:05:00Z') },
                { id: '3', callerPhoneId: 'p1', callerPhone: phone, occurredAt: new Date('2025-01-01T10:10:00Z') },
                { id: '4', callerPhoneId: 'p1', callerPhone: phone, occurredAt: new Date('2025-01-01T10:15:00Z') },
                { id: '5', callerPhoneId: 'p1', callerPhone: phone, occurredAt: new Date('2025-01-01T10:20:00Z') },
                // A later call outside the burst
                { id: '6', callerPhoneId: 'p1', callerPhone: phone, occurredAt: new Date('2025-01-01T12:00:00Z') },
            ];
            (prisma.callRecord.findMany as any).mockResolvedValue(calls);

            const result = await detectCallBursts('case-1', 1, 5); // 1 hour window, 5 threshold
            expect(result.length).toBe(1);
            expect(result[0]!.callCount).toBe(5);
            expect(result[0]!.phoneId).toBe('p1');
        });
        
        it('returns empty array if no calls', async () => {
            (prisma.callRecord.findMany as any).mockResolvedValue([]);
            const result = await detectCallBursts('case-1');
            expect(result).toEqual([]);
        });
    });
});
