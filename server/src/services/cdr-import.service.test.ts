// @ts-nocheck
import { describe, it, expect, beforeEach, mock } from 'bun:test';
import { importCdrFile, DEFAULT_CDR_MAPPING } from './cdr-import.service.js';

let createdCallRecords: any[] = [];
let syncedEdges: any[] = [];
let phoneDB: Record<string, any> = {};

mock.module('../lib/db.js', () => ({
  default: {
    $transaction: async (cb: any) => {
      // Execute the callback directly and mock tx methods
      const tx = {
        person: {
          findMany: () => Promise.resolve([
            { id: 'person-1', ownershipClaims: [{ phone: { number: '+10969889966' } }] }
          ])
        },
        phone: {
          findUnique: ({ where }: any) => Promise.resolve(phoneDB[where.number] || null),
          create: ({ data }: any) => {
            const newPhone = { id: `phone-${data.number}`, ...data };
            phoneDB[data.number] = newPhone;
            return Promise.resolve(newPhone);
          },
          update: ({ where, data }: any) => {
            const p = Object.values(phoneDB).find((p: any) => p.id === where.id) as any;
            if (p) {
              Object.assign(p, data);
            }
            return Promise.resolve(p);
          }
        },
        callRecord: {
          create: ({ data }: any) => {
            const record = { id: `cr-${createdCallRecords.length}`, ...data };
            createdCallRecords.push(record);
            return Promise.resolve(record);
          }
        }
      };
      return cb(tx);
    }
  }
}));

mock.module('../graph/writer/call.writer.js', () => ({
  syncCallEdge: (edge: any) => {
    syncedEdges.push(edge);
    return Promise.resolve();
  }
}));

const validCsv = `record_id,calling_number,called_number,imsi,imei,call_type,start_time,end_time,duration_sec,cell_id,term_cause,charge_usd
CDR1,+10969889966,+10974854029,111,222,MTC,2026-08-28 03:51:07,2026-08-28 04:03:38,751,cell1,31,1.1
CDR2,+10969889966,+12223334444,111,222,MOC,2026-08-28 05:00:00,2026-08-28 05:01:00,60,cell2,31,0.5`;

const malformedCsv = `record_id,calling_number,called_number,imsi,imei,call_type,start_time,end_time,duration_sec,cell_id,term_cause,charge_usd
CDR1,,+10974854029,111,222,MTC,2026-08-28 03:51:07,2026-08-28 04:03:38,751,cell1,31,1.1
CDR2,+10969889966,+12223334444,111,222,MOC,invalid-date,2026-08-28 05:01:00,60,cell2,31,0.5`;

describe('CDR Import Service', () => {
  beforeEach(() => {
    createdCallRecords = [];
    syncedEdges = [];
    phoneDB = {
      '+12223334444': { id: 'existing-phone-1', number: '+12223334444' } // Pre-existing phone
    };
  });

  it('imports valid CSV and creates appropriate records', async () => {
    const buffer = Buffer.from(validCsv);
    const summary = await importCdrFile(buffer, 'case-1', 'evidence-1');

    // 2 unique numbers (+10969889966, +10974854029, +12223334444)
    // +12223334444 exists. So 2 created.
    expect(summary.phonesCreated).toBe(2);
    
    // +10969889966 is owned by person-1
    expect(summary.phonesMatchedToExistingPerson).toBe(1);
    
    expect(summary.callRecordsCreated).toBe(2);
    expect(summary.rowsSkipped.length).toBe(0);

    expect(createdCallRecords.length).toBe(2);
    expect(syncedEdges.length).toBe(2);
    
    // Check call record data
    expect(createdCallRecords[0].durationSeconds).toBe(751);
    expect(createdCallRecords[0].callerPhoneId).toBe('phone-+10969889966');
    expect(createdCallRecords[0].calleePhoneId).toBe('phone-+10974854029');
    
    // Check IMSI/IMEI was saved
    expect(phoneDB['+10969889966'].imsi).toBe('111');
    expect(phoneDB['+10969889966'].imei).toBe('222');
  });

  it('skips malformed rows', async () => {
    const buffer = Buffer.from(malformedCsv);
    const summary = await importCdrFile(buffer, 'case-1', 'evidence-1');

    expect(summary.rowsSkipped.length).toBe(2);
    expect(summary.callRecordsCreated).toBe(0);
    expect(summary.rowsSkipped[0].reason).toContain('Missing required fields');
    expect(summary.rowsSkipped[1].reason).toContain('Invalid date format');
  });
});

