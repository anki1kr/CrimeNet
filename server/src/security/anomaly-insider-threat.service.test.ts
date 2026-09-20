import { describe, it, expect, beforeEach, mock } from 'bun:test';
import type { AuditAction } from '../generated/prisma/client.js';

let baselines: Record<string, any> = {};
let logs: any[] = [];

mock.module('../lib/db.js', () => {
  return {
    default: {
      userActivityBaseline: {
        findUnique: mock((args) => {
          const { userId, actionType } = args.where.userId_actionType;
          return Promise.resolve(baselines[`${userId}_${actionType}`] || null);
        }),
        create: mock((args) => {
          const { userId, actionType } = args.data;
          const newRecord = { id: 'mock-id', ...args.data };
          baselines[`${userId}_${actionType}`] = newRecord;
          return Promise.resolve(newRecord);
        }),
        update: mock((args) => {
          const id = args.where.id;
          const key = Object.keys(baselines).find(k => baselines[k].id === id);
          if (key) {
            baselines[key] = { ...baselines[key], ...args.data };
            return Promise.resolve(baselines[key]);
          }
          return Promise.resolve(null);
        }),
      },
      auditLog: {
        findMany: mock(() => {
          return Promise.resolve(logs);
        }),
      },
    }
  };
});

import { updateUserBaseline, detectInsiderThreatAnomaly } from './anomaly-insider-threat.service.js';
import prisma from '../lib/db.js';

describe('Anomaly Insider Threat Service', () => {
  beforeEach(() => {
    baselines = {};
    logs = [];
  });

  describe('updateUserBaseline', () => {
    it('creates a new baseline on first update', async () => {
      await updateUserBaseline('user-1', 'READ' as AuditAction, 15);
      
      const args = (prisma.userActivityBaseline.create as any).mock.calls[0][0];
      expect(args.data.userId).toBe('user-1');
      expect(args.data.actionType).toBe('READ');
      expect(args.data.rollingMean).toBe(15);
      expect(args.data.sampleCount).toBe(1);
    });

    it('correctly calculates Welford mean and stddev over a sequence', async () => {
      const seq = [10, 12, 23, 23, 16, 23, 21, 16];
      
      for (const val of seq) {
        await updateUserBaseline('user-2', 'NL_QUERY' as AuditAction, val);
      }

      const baseline = await prisma.userActivityBaseline.findUnique({
        where: { userId_actionType: { userId: 'user-2', actionType: 'NL_QUERY' } }
      });

      expect(baseline).not.toBeNull();
      expect(baseline!.sampleCount).toBe(8);
      expect(baseline!.rollingMean).toBeCloseTo(18.0, 3);
      expect(baseline!.rollingStdDev).toBeCloseTo(4.898979, 4);
    });
  });

  describe('detectInsiderThreatAnomaly', () => {
    it('falls back to cold start limits if under min samples', async () => {
      logs = Array(11).fill({ action: 'READ', resourceType: 'faceMatch' });
      baselines = {
        'user-3_READ': { id: 'b1', sampleCount: 5, rollingMean: 5, rollingStdDev: 1 }
      };

      const isAnomaly = await detectInsiderThreatAnomaly('user-3', 'READ' as AuditAction);
      expect(isAnomaly).toBe(true);
    });

    it('uses z-score if baseline is established', async () => {
      baselines = {
        'user-4_READ': { id: 'b2', sampleCount: 20, rollingMean: 5, rollingStdDev: 2 }
      };

      logs = Array(11).fill({ action: 'READ', resourceType: 'faceMatch' });
      let isAnomaly = await detectInsiderThreatAnomaly('user-4', 'READ' as AuditAction);
      expect(isAnomaly).toBe(false);

      logs = Array(12).fill({ action: 'READ', resourceType: 'faceMatch' });
      isAnomaly = await detectInsiderThreatAnomaly('user-4', 'READ' as AuditAction);
      expect(isAnomaly).toBe(true);
    });
  });
});
