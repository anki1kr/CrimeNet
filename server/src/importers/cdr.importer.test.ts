import { expect, test, describe } from 'bun:test';
import { normaliseCdrRows } from './cdr.importer.js';
import type { ColumnMapping, ImportProfileDef } from './types.js';

describe('cdr.importer', () => {
  test('normalises CDR row, assigning IMEI to target based on direction', async () => {
    async function* rows() {
      yield { aparty: '9876543210', bparty: '9123456780', date: '15/04/2026', time: '14:30:00', dir: 'MO', imei: '123' };
      yield { aparty: '9876543210', bparty: '9123456780', date: '15/04/2026', time: '14:35:00', dir: 'MT', imei: '123' };
    }
    const mapping: ColumnMapping = { aParty: 'aparty', bParty: 'bparty', callDate: 'date', callTime: 'time', direction: 'dir', imei: 'imei' };
    
    const results = [];
    for await (const r of normaliseCdrRows(rows(), mapping, null, { dateFormats: ['dd/MM/yyyy HH:mm:ss'] })) {
      results.push(r);
    }
    
    expect(results.length).toBe(2);
    // MO: subject is aParty
    expect((results[0] as any).row.targetMsisdn).toBe('+919876543210');
    // MT: subject is bParty
    expect((results[1] as any).row.targetMsisdn).toBe('+919123456780');
  });
});
