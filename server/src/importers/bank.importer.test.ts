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
