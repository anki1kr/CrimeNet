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

describe('cdr.importer call types', () => {
  const mapping: ColumnMapping = { aParty: 'a', bParty: 'b', callDatetime: 'at', callType: 'type', direction: 'dir', duration: 'dur' };

  async function parse(type: string, dir = '', dur = '') {
    async function* rows() {
      yield { a: '9876543210', b: '9123456780', at: '15/04/2026 14:30:00', type, dir, dur };
    }
    for await (const r of normaliseCdrRows(rows(), mapping, null)) {
      if ('error' in r) throw new Error(r.error);
      return r.row;
    }
    throw new Error('no result');
  }

  test('SMS records are stored as SMS, not as voice calls', async () => {
    expect((await parse('SMS_MO')).callType).toBe('SMS_MO');
    expect((await parse('SMS-MT')).callType).toBe('SMS_MT');
    expect((await parse('SMS', 'MT')).callType).toBe('SMS_MT');
    expect((await parse('SMS', 'MO')).callType).toBe('SMS_MO');
  });

  test('voice codes keep working, and "mobile terminated" is incoming', async () => {
    expect((await parse('MOC')).callType).toBe('VOICE_MO');
    expect((await parse('MTC')).callType).toBe('VOICE_MT');
    expect((await parse('Mobile Terminated')).callType).toBe('VOICE_MT');
    expect((await parse('VOICE', 'IN')).callType).toBe('VOICE_MT');
  });

  test('without a direction column the call type decides who the subject is', async () => {
    const row = await parse('SMS_MT');
    expect([row.direction, row.targetMsisdn]).toEqual(['MT', '+919123456780']);
  });

  test('clock-style durations are read, and unreadable ones are left empty', async () => {
    expect((await parse('MOC', '', '00:01:30')).durationSeconds).toBe(90);
    expect((await parse('MOC', '', '45')).durationSeconds).toBe(45);
    expect((await parse('MOC', '', '1 min')).durationSeconds).toBeNull();
  });
});
