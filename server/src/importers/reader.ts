// Streaming tabular file reader.
// Supports: CSV/TSV/pipe/semicolon, XLSX (exceljs), TXT.
// Encoding detection via chardet + iconv-lite.
import { parse as csvParse } from 'csv-parse';
import * as chardet from 'chardet';
import * as iconv from 'iconv-lite';
import type { ReaderOptions } from './types.js';

const DELIMITERS = [',', '|', ';', '\t'];
const MAX_DETECT_BYTES = 8192;

export function detectEncoding(buf: Buffer): string {
  const detected = chardet.detect(buf.slice(0, MAX_DETECT_BYTES));
  if (!detected) return 'utf-8';
  const enc = (typeof detected === 'string' ? detected : detected).toLowerCase();
  // Normalise common variants
  if (enc.startsWith('utf-8') || enc.startsWith('utf8')) return 'utf-8';
  if (enc.startsWith('windows-1252') || enc === 'cp1252') return 'windows-1252';
  if (enc.startsWith('iso-8859')) return enc;
  return enc;
}

function stripBom(buf: Buffer, encoding: string): Buffer {
  // UTF-8 BOM: EF BB BF
  if (encoding === 'utf-8' && buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf) {
    return buf.slice(3);
  }
  // UTF-16 LE BOM: FF FE
  if (buf[0] === 0xff && buf[1] === 0xfe) return buf.slice(2);
  return buf;
}

export function detectDelimiter(sample: string): string {
  const counts: Record<string, number> = {',':0, '|':0, ';':0, '\t':0};
  for (const d of DELIMITERS) {
    counts[d] = (sample.match(new RegExp('\\' + d, 'g')) ?? []).length;
  }
  return DELIMITERS.reduce((a, b) => (counts[a]! >= counts[b]! ? a : b));
}

// Read a CSV/TSV/TXT buffer as an async iterable of raw string records.
export async function* readCsvBuffer(
  raw: Buffer,
  opts: ReaderOptions = {},
): AsyncIterable<Record<string, string>> {
  const encoding = opts.encoding ?? detectEncoding(raw);
  const decoded = iconv.decode(stripBom(raw, encoding), encoding);
  const sample = decoded.slice(0, 2048);
  const delimiter = opts.delimiter ?? detectDelimiter(sample);

  const parser = csvParse(decoded, {
    delimiter,
    columns: true,
    skip_empty_lines: true,
    trim: true,
    bom: false,
    relax_column_count: true,
  });

  for await (const record of parser) {
    yield record as Record<string, string>;
  }
}

/**
 * What a spreadsheet cell says, as text. Excel keeps a date as a number with no time zone and
 * exceljs hands it over as UTC, so the UTC parts are the clock time the sheet shows.
 */
export function cellText(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return '';
    const [day = '', clock = ''] = value.toISOString().slice(0, 19).split('T');
    // A time typed on its own is stored against Excel's day zero.
    if (value.getUTCFullYear() < 1900) return clock;
    return clock === '00:00:00' ? day : `${day} ${clock}`;
  }
  if (typeof value !== 'object') return String(value).trim();
  const cell = value as { result?: unknown; formula?: string; sharedFormula?: string; richText?: { text: string }[]; text?: unknown; error?: string };
  if (cell.richText) return cell.richText.map((part) => part.text).join('').trim();
  if (cell.formula !== undefined || cell.sharedFormula !== undefined) return cellText(cell.result);
  if (cell.text !== undefined) return cellText(cell.text);
  return cell.error ?? '';
}

// Read an XLSX buffer as an async iterable of raw string records.
export async function* readXlsxBuffer(
  raw: Buffer,
  opts: ReaderOptions = {},
): AsyncIterable<Record<string, string>> {
  const ExcelJS = await import('exceljs');
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(raw as any);
  const sheet = wb.worksheets[opts.sheetIndex ?? 0];
  if (!sheet) throw new Error('XLSX: sheet not found');

  // By column number: an empty heading must not shift the ones after it.
  const headers: string[] = [];
  sheet.getRow(1).eachCell((cell, colIdx) => {
    headers[colIdx - 1] = cellText(cell.value);
  });

  const max = opts.maxRows ?? Infinity;
  let count = 0;
  for (let rowIdx = 2; rowIdx <= sheet.rowCount && count < max; rowIdx++) {
    const record: Record<string, string> = {};
    sheet.getRow(rowIdx).eachCell({ includeEmpty: true }, (cell, colIdx) => {
      record[headers[colIdx - 1] ?? ''] = cellText(cell.value);
    });
    // Skip entirely empty rows
    if (Object.values(record).every((v) => v === '')) continue;
    yield record;
    count++;
  }
}

// Unified entry point: detect file type from buffer magic bytes.
export async function* readTabularBuffer(
  raw: Buffer,
  opts: ReaderOptions = {},
): AsyncIterable<Record<string, string>> {
  // XLSX magic: PK (zip)
  if (raw[0] === 0x50 && raw[1] === 0x4b) {
    yield* readXlsxBuffer(raw, opts);
  } else {
    yield* readCsvBuffer(raw, opts);
  }
}
