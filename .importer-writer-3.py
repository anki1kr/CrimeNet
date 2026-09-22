"""Write phase 3 files: unit tests"""

# ── normalise-date.test.ts ──────────────────────────────────────────────────
TEST_DATE = """\
import { expect, test, describe } from 'bun:test';
import { parseIndianDate, inferDayFirstFromSample } from './normalise-date.js';

describe('normalise-date', () => {
  test('DD/MM/YYYY parses to correct UTC', () => {
    const res = parseIndianDate('03/04/2026 14:30:00');
    expect(res).not.toBeNull();
    // 3 April 2026 14:30 IST = 3 April 2026 09:00 UTC
    expect(res!.utc.toISOString()).toBe('2026-04-03T09:00:00.000Z');
    expect(res!.ambiguous).toBe(true); // 03 and 04 are <= 12
  });

  test('DD/MM/YYYY unambiguous', () => {
    const res = parseIndianDate('15/04/2026 14:30:00');
    expect(res!.ambiguous).toBe(false); // 15 > 12
    expect(res!.utc.toISOString()).toBe('2026-04-15T09:00:00.000Z');
  });

  test('ISO YYYY-MM-DD', () => {
    const res = parseIndianDate('2026-04-03 14:30:00');
    expect(res!.ambiguous).toBe(false); // yyyy format is not ambiguous
    expect(res!.utc.toISOString()).toBe('2026-04-03T09:00:00.000Z');
  });

  test('inferDayFirstFromSample', () => {
    expect(inferDayFirstFromSample(['03/04/2026', '12/05/2026'])).toBeNull();
    expect(inferDayFirstFromSample(['03/04/2026', '15/05/2026'])).toBe(true);
    expect(inferDayFirstFromSample(['04/15/2026'])).toBe(false);
  });
});
"""

# ── normalise-amount.test.ts ────────────────────────────────────────────────
TEST_AMOUNT = """\
import { expect, test, describe } from 'bun:test';
import { parseIndianAmount, parseDrCrDirection } from './normalise-amount.js';

describe('normalise-amount', () => {
  test('parses lakh grouping', () => {
    const d = parseIndianAmount('1,25,000.50');
    expect(d?.toString()).toBe('125000.5');
  });

  test('parses negative with parentheses', () => {
    const d = parseIndianAmount('(50,000)');
    expect(d?.toString()).toBe('-50000');
  });

  test('parses Dr/Cr suffix correctly', () => {
    const d = parseIndianAmount('10,000.00 Cr');
    expect(d?.toString()).toBe('10000'); // parseIndianAmount doesn't flip sign
  });

  test('strips currency symbol', () => {
    const d = parseIndianAmount('₹ 1,500.00');
    expect(d?.toString()).toBe('1500');
  });

  test('parseDrCrDirection', () => {
    expect(parseDrCrDirection('DR')).toBe('DEBIT');
    expect(parseDrCrDirection('Cr')).toBe('CREDIT');
    expect(parseDrCrDirection('other')).toBeNull();
  });
});
"""

# ── normalise-phone.test.ts ─────────────────────────────────────────────────
TEST_PHONE = """\
import { expect, test, describe } from 'bun:test';
import { normalisePhone, isValidImei, isValidImsi } from './normalise-phone.js';

describe('normalise-phone', () => {
  test('trunk 0 handled', () => {
    expect(normalisePhone('09876543210')).toBe('+919876543210');
  });

  test('91 handled', () => {
    expect(normalisePhone('919876543210')).toBe('+919876543210');
  });

  test('alphanumeric SMS sender handled', () => {
    expect(normalisePhone('HDFCBK')).toBe('SENDER:HDFCBK');
    expect(normalisePhone('AXISBK')).toBe('SENDER:AXISBK');
  });

  test('isValidImei', () => {
    expect(isValidImei('359999000000000')).toBe(false); // bad luhn
    expect(isValidImei('356938035648203')).toBe(true); // example valid
  });

  test('isValidImsi', () => {
    expect(isValidImsi('404990000000000')).toBe(true);
    expect(isValidImsi('310150123456789')).toBe(false); // non-Indian
  });
});
"""

# ── cdr.importer.test.ts ────────────────────────────────────────────────────
TEST_CDR = """\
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
"""

# ── bank.importer.test.ts ───────────────────────────────────────────────────
TEST_BANK = """\
import { expect, test, describe } from 'bun:test';
import { normaliseBankRows } from './bank.importer.js';
import type { ColumnMapping } from './types.js';

describe('bank.importer', () => {
  test('normalises Bank row, extracting counterparty and parsing lakh amounts', async () => {
    async function* rows() {
      yield { date: '15/04/2026', narration: 'UPI/123456789012/Payment/abc@okaxis', withdrawal: '1,25,000.00' };
    }
    const mapping: ColumnMapping = { date: 'date', narration: 'narration', withdrawal: 'withdrawal' };
    
    const results = [];
    for await (const r of normaliseBankRows(rows(), mapping, null, { dateFormats: ['dd/MM/yyyy'] })) {
      results.push(r);
    }
    
    expect(results.length).toBe(1);
    const row = (results[0] as any).row;
    expect(row.amount.toString()).toBe('125000');
    expect(row.direction).toBe('DEBIT');
    expect(row.referenceNo).toBe('123456789012');
    expect(row.mode).toBe('UPI');
  });
});
"""

# ── import.service.test.ts ──────────────────────────────────────────────────
TEST_SERVICE = """\
import { expect, test, describe, mock } from 'bun:test';
import { previewImport, commitImport } from './import.service.js';

mock.module('../storage/object-store.js', () => ({
  downloadAsBuffer: async () => Buffer.from("aparty,bparty,date,time,dir\\n9876543210,9123456780,15/04/2026,14:30:00,MO\\n")
}));

mock.module('../lib/db.js', () => ({
  default: {
    evidenceFile: {
      findUnique: async () => ({ storageKey: 'test/key', sourceType: 'CDR', caseId: 'case-1', importSummary: null }),
      update: async () => ({})
    },
    callRecord: { createMany: async () => ({ count: 1 }) },
    phone: { upsert: async () => ({ id: 'phone-1' }) },
    phoneDeviceHistory: { upsert: async () => ({ id: 'hist-1' }) },
    $transaction: async (cb: any) => cb()
  }
}));

describe('import.service', () => {
  test('previewImport executes without writing', async () => {
    const res = await previewImport('ev-1');
    expect(res.stats.validRows).toBe(1);
    expect(res.stats.previewRows.length).toBe(1);
    expect(res.fileType).toBe('CDR');
  });

  test('commitImport executes successfully', async () => {
    const mapping = { aParty: 'aparty', bParty: 'bparty', callDate: 'date', callTime: 'time', direction: 'dir' };
    const res = await commitImport('ev-1', mapping, null, 'user-1');
    expect(res.inserted).toBe(1);
  });
});
"""

files = {
    'server/src/importers/normalise-date.test.ts': TEST_DATE,
    'server/src/importers/normalise-amount.test.ts': TEST_AMOUNT,
    'server/src/importers/normalise-phone.test.ts': TEST_PHONE,
    'server/src/importers/cdr.importer.test.ts': TEST_CDR,
    'server/src/importers/bank.importer.test.ts': TEST_BANK,
    'server/src/importers/import.service.test.ts': TEST_SERVICE,
}
for path, content in files.items():
    with open(path, 'w', encoding='utf-8') as f:
        f.write(content)
    print('wrote', path)
