import { describe, expect, it } from 'bun:test';
import ExcelJS from 'exceljs';
import { readTabularBuffer } from './reader.js';
import { parseIndianDate } from './normalise-date.js';

async function rows(fill: (sheet: ExcelJS.Worksheet) => void) {
  const book = new ExcelJS.Workbook();
  fill(book.addWorksheet('s'));
  const out: Record<string, string>[] = [];
  for await (const row of readTabularBuffer(Buffer.from(await book.xlsx.writeBuffer()))) out.push(row);
  return out;
}

describe('reading a spreadsheet', () => {
  it('keeps the date and clock time the sheet shows', async () => {
    const [row] = await rows((sheet) => {
      sheet.addRow(['When', 'Day', 'Time']);
      sheet.addRow([
        new Date(Date.UTC(2026, 0, 5, 14, 30, 15)),
        new Date(Date.UTC(2026, 0, 5)),
        new Date(Date.UTC(1899, 11, 30, 9, 5, 0)),
      ]);
    });
    expect(row).toEqual({ When: '2026-01-05 14:30:15', Day: '2026-01-05', Time: '09:05:00' });
    expect(parseIndianDate(row!['When']!)?.utc.toISOString()).toBe('2026-01-05T09:00:15.000Z');
  });

  it('reads what a formula, styled text and a link say', async () => {
    const [row] = await rows((sheet) => {
      sheet.addRow(['Total', 'Name', 'Mail']);
      sheet.addRow([
        { formula: '2+3', result: 5 },
        { richText: [{ text: 'Ravi ' }, { text: 'Kumar', font: { bold: true } }] },
        { text: 'a@b.in', hyperlink: 'mailto:a@b.in' },
      ]);
    });
    expect(row).toEqual({ Total: '5', Name: 'Ravi Kumar', Mail: 'a@b.in' });
  });

  it('does not shift columns past an empty heading', async () => {
    const [row] = await rows((sheet) => {
      sheet.getRow(1).values = ['A', null, 'C'];
      sheet.addRow(['1', '', '3']);
    });
    expect(row).toMatchObject({ A: '1', C: '3' });
  });
});
