"""Write server/src/importers/ TypeScript files for P11."""
import os

os.makedirs('server/src/importers/profiles', exist_ok=True)

# ─── types.ts ────────────────────────────────────────────────────────────────
TYPES_TS = """\
// Shared types for the profile-based tabular importer system.
import type { Decimal } from 'decimal.js';

// ── Column mapping ──────────────────────────────────────────────────────────

export type CdrLogicalField =
  | 'aParty' | 'bParty' | 'callDate' | 'callTime' | 'callDatetime'
  | 'duration' | 'callType' | 'firstCellId' | 'lastCellId' | 'lac'
  | 'imei' | 'imsi' | 'roamingCircle' | 'direction';

export type BankLogicalField =
  | 'date' | 'narration' | 'referenceNo' | 'withdrawal' | 'deposit'
  | 'balance' | 'drCr' | 'mode' | 'counterpartyName' | 'counterpartyAccount'
  | 'counterpartyIfsc';

export type ColumnMapping = Partial<Record<CdrLogicalField | BankLogicalField, string>>;

// ── Import Profile ──────────────────────────────────────────────────────────

export interface ImportProfileDef {
  id: string;
  name: string;
  fileType: 'CDR' | 'BANK_STATEMENT';
  headerMap: ColumnMapping;
  dateFormat: string;           // luxon format string, e.g. "dd/MM/yyyy HH:mm:ss"
  delimiter?: string;           // undefined = auto-detect
  encoding?: string;            // undefined = auto-detect
  fingerprint: string[];        // lowercased canonical header tokens for auto-match
}

// ── Header match result ─────────────────────────────────────────────────────

export interface ProfileMatchResult {
  matched: boolean;
  profile: ImportProfileDef | null;
  score: number;                // 0..1
  needsMapping: boolean;
  suggestedMapping: ColumnMapping; // best guess even when needsMapping=true
  detectedHeaders: string[];
}

// ── Normalised rows ─────────────────────────────────────────────────────────

export interface NormalisedCdrRow {
  aParty: string;               // E.164 calling number
  bParty: string;               // E.164 called number
  targetMsisdn: string;         // E.164 of CDR subject (MO=aParty, MT=bParty)
  direction: 'MO' | 'MT' | 'UNKNOWN';
  callType: 'VOICE_MO' | 'VOICE_MT' | 'SMS_MO' | 'SMS_MT' | 'DATA' | 'OTHER';
  occurredAtUtc: Date;
  occurredAtLocal: string;      // raw source string, stored for audit
  durationSeconds: number | null;
  imei: string | null;
  imsi: string | null;
  firstCellId: string | null;
  lastCellId: string | null;
  lac: string | null;
  roamingCircle: string | null;
  rawRowHash: string;
  warnings: string[];
}

export interface NormalisedTxRow {
  direction: 'CREDIT' | 'DEBIT';
  amount: Decimal;
  occurredAtUtc: Date;
  occurredAtLocal: string;
  balanceAfter: Decimal | null;
  narration: string | null;
  referenceNo: string | null;
  mode: 'UPI' | 'IMPS' | 'NEFT' | 'RTGS' | 'ATM' | 'CHEQUE' | 'CARD' | 'OTHER';
  counterpartyRaw: string | null;
  counterpartyAccount: string | null;
  counterpartyIfsc: string | null;
  rawRowHash: string;
  warnings: string[];
}

// ── Preview / commit results ────────────────────────────────────────────────

export interface RowError {
  rowNumber: number;
  raw: Record<string, string>;
  errors: string[];
  warnings: string[];
}

export interface ImportStats {
  totalRows: number;
  validRows: number;
  errorRows: number;
  warningRows: number;
  dateAmbiguous: boolean;
  previewRows: NormalisedCdrRow[] | NormalisedTxRow[];
  errors: RowError[];
  detectedProfile: string | null;
  detectedEncoding: string | null;
  detectedDelimiter: string | null;
}

export interface ImportPreviewResult {
  evidenceFileId: string;
  fileType: 'CDR' | 'BANK_STATEMENT';
  profileMatch: ProfileMatchResult;
  stats: ImportStats;
}

export interface ImportCommitResult {
  evidenceFileId: string;
  inserted: number;
  skipped: number;
  errorRows: RowError[];
  profileUsed: string | null;
}

// ── Reader options ──────────────────────────────────────────────────────────

export interface ReaderOptions {
  encoding?: string;
  delimiter?: string;
  sheetIndex?: number;          // for XLSX, 0-based
  maxRows?: number;
}
"""

# ── profiles/generic-cdr.profile.json ────────────────────────────────────────
CDR_PROFILE_JSON = """{
  "id": "generic-cdr-v1",
  "name": "Generic CDR (India)",
  "fileType": "CDR",
  "headerMap": {
    "aparty":            "aParty",
    "bparty":            "bParty",
    "callingnumber":     "aParty",
    "calledparty":       "bParty",
    "callednum":         "bParty",
    "callingnumber":     "aParty",
    "msisdna":           "aParty",
    "msisdnb":           "bParty",
    "calldate":          "callDate",
    "date":              "callDate",
    "calltime":          "callTime",
    "time":              "callTime",
    "calldatetime":      "callDatetime",
    "datetime":          "callDatetime",
    "calldateandtime":   "callDatetime",
    "starttime":         "callDatetime",
    "duration":          "duration",
    "durationsec":       "duration",
    "durationinseconds": "duration",
    "calltype":          "callType",
    "type":              "callType",
    "callcategory":      "callType",
    "firstcellid":       "firstCellId",
    "firstcgi":          "firstCellId",
    "lastcellid":        "lastCellId",
    "lastcgi":           "lastCellId",
    "lac":               "lac",
    "locationareacode":  "lac",
    "imei":              "imei",
    "imsi":              "imsi",
    "direction":         "direction",
    "callmode":          "direction",
    "roaming":           "roamingCircle",
    "roamingcircle":     "roamingCircle"
  },
  "dateFormat": "dd/MM/yyyy HH:mm:ss",
  "fingerprint": ["aparty","bparty","callingnumber","msisdna","msisdnb","duration","imei","imsi","firstcellid"]
}
"""

# ── profiles/generic-bank.profile.json ───────────────────────────────────────
BANK_PROFILE_JSON = """{
  "id": "generic-bank-v1",
  "name": "Generic Bank Statement (India)",
  "fileType": "BANK_STATEMENT",
  "headerMap": {
    "date":                "date",
    "txndate":             "date",
    "transactiondate":     "date",
    "valuedate":           "date",
    "postingdate":         "date",
    "narration":           "narration",
    "description":         "narration",
    "particulars":         "narration",
    "remarks":             "narration",
    "txndesc":             "narration",
    "chequeno":            "referenceNo",
    "referenceno":         "referenceNo",
    "refno":               "referenceNo",
    "utr":                 "referenceNo",
    "rrn":                 "referenceNo",
    "withdrawal":          "withdrawal",
    "debit":               "withdrawal",
    "dr":                  "withdrawal",
    "withdrawalamount":    "withdrawal",
    "debitamount":         "withdrawal",
    "deposit":             "deposit",
    "credit":              "deposit",
    "cr":                  "deposit",
    "depositamount":       "deposit",
    "creditamount":        "deposit",
    "balance":             "balance",
    "closingbalance":      "balance",
    "balanceamount":       "balance",
    "drcr":                "drCr",
    "drcrflag":            "drCr",
    "type":                "drCr",
    "txntype":             "mode",
    "transactiontype":     "mode",
    "mode":                "mode",
    "channel":             "mode"
  },
  "dateFormat": "dd/MM/yyyy",
  "fingerprint": ["narration","withdrawal","deposit","balance","drcr","debit","credit"]
}
"""

# ── reader.ts ────────────────────────────────────────────────────────────────
READER_TS = """\
// Streaming tabular file reader.
// Supports: CSV/TSV/pipe/semicolon, XLSX (exceljs), TXT.
// Encoding detection via chardet + iconv-lite.
import { parse as csvParse } from 'csv-parse';
import * as chardet from 'chardet';
import * as iconv from 'iconv-lite';
import type { ReaderOptions } from './types.js';

const DELIMITERS = [',', '|', ';', '\\t'];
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
  const counts: Record<string, number> = {};
  for (const d of DELIMITERS) {
    counts[d] = (sample.match(new RegExp('\\\\' + d, 'g')) ?? []).length;
  }
  return DELIMITERS.reduce((a, b) => (counts[a] >= counts[b] ? a : b));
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

  const parser = csvParse(Buffer.from(decoded), {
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

// Read an XLSX buffer as an async iterable of raw string records.
export async function* readXlsxBuffer(
  raw: Buffer,
  opts: ReaderOptions = {},
): AsyncIterable<Record<string, string>> {
  const ExcelJS = await import('exceljs');
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(raw);
  const sheet = wb.worksheets[opts.sheetIndex ?? 0];
  if (!sheet) throw new Error('XLSX: sheet not found');

  const headerRow = sheet.getRow(1);
  const headers: string[] = [];
  headerRow.eachCell((cell) => {
    headers.push(String(cell.value ?? '').trim());
  });

  let rowCount = 0;
  const max = opts.maxRows ?? Infinity;
  sheet.eachRow((_row, rowIdx) => {
    if (rowIdx === 1 || rowCount >= max) return;
    const record: Record<string, string> = {};
    _row.eachCell({ includeEmpty: true }, (cell, colIdx) => {
      const header = headers[colIdx - 1] ?? '';
      record[header] = String(cell.value ?? '').trim();
    });
    rowCount++;
    // Note: eachRow is synchronous; we collect then yield
  });

  // Re-iterate properly with yielding
  let idx = 0;
  for (let rowIdx = 2; rowIdx <= sheet.rowCount; rowIdx++) {
    if (idx >= max) break;
    const row = sheet.getRow(rowIdx);
    const record: Record<string, string> = {};
    row.eachCell({ includeEmpty: true }, (cell, colIdx) => {
      const header = headers[colIdx - 1] ?? '';
      record[header] = String(cell.value ?? '').trim();
    });
    // Skip entirely empty rows
    if (Object.values(record).every((v) => v === '')) continue;
    yield record;
    idx++;
  }
}

// Unified entry point: detect file type from buffer magic bytes.
export async function* readTabularBuffer(
  raw: Buffer,
  opts: ReaderOptions = {},
): AsyncIterable<Record<string, string>> {
  // XLSX magic: PK\x03\x04 (zip)
  if (raw[0] === 0x50 && raw[1] === 0x4b) {
    yield* readXlsxBuffer(raw, opts);
  } else {
    yield* readCsvBuffer(raw, opts);
  }
}
"""

# ── header.ts ────────────────────────────────────────────────────────────────
HEADER_TS = """\
// Header normalisation and profile matching.
import type { ImportProfileDef, ProfileMatchResult, ColumnMapping } from './types.js';

// Normalise a raw column header: lowercase, strip punctuation/spaces.
export function normaliseHeader(raw: string): string {
  return raw.toLowerCase().replace(/[^a-z0-9]/g, '');
}

// Load built-in profiles from JSON files (call once at startup or lazily).
let _builtinProfiles: ImportProfileDef[] | null = null;

export async function loadBuiltinProfiles(): Promise<ImportProfileDef[]> {
  if (_builtinProfiles) return _builtinProfiles;
  const { createRequire } = await import('module');
  const require = createRequire(import.meta.url);
  _builtinProfiles = [
    require('./profiles/generic-cdr.profile.json') as ImportProfileDef,
    require('./profiles/generic-bank.profile.json') as ImportProfileDef,
  ];
  return _builtinProfiles;
}

// Score how well a set of headers match a profile's fingerprint.
export function scoreProfile(
  normHeaders: string[],
  profile: ImportProfileDef,
): number {
  const headerSet = new Set(normHeaders);
  const matches = profile.fingerprint.filter((f) => headerSet.has(f)).length;
  return profile.fingerprint.length === 0 ? 0 : matches / profile.fingerprint.length;
}

// Suggest a mapping from normalised headers to logical fields using
// the profile's headerMap (and any extra aliases from the raw headers).
export function suggestMapping(
  normHeaders: string[],
  profile: ImportProfileDef,
): ColumnMapping {
  const mapping: ColumnMapping = {};
  for (const norm of normHeaders) {
    const logical = (profile.headerMap as Record<string, string>)[norm];
    if (logical) {
      (mapping as Record<string, string>)[logical] = norm;
    }
  }
  return mapping;
}

// AUTO_MATCH_THRESHOLD: fraction of fingerprint tokens that must match.
const AUTO_MATCH_THRESHOLD = 0.35;

export async function matchProfile(
  rawHeaders: string[],
  extraProfiles: ImportProfileDef[] = [],
): Promise<ProfileMatchResult> {
  const builtins = await loadBuiltinProfiles();
  const allProfiles = [...builtins, ...extraProfiles];
  const normHeaders = rawHeaders.map(normaliseHeader);

  let bestScore = 0;
  let bestProfile: ImportProfileDef | null = null;

  for (const profile of allProfiles) {
    const score = scoreProfile(normHeaders, profile);
    if (score > bestScore) {
      bestScore = score;
      bestProfile = profile;
    }
  }

  const matched = bestScore >= AUTO_MATCH_THRESHOLD && bestProfile !== null;
  const suggestedMapping = bestProfile
    ? suggestMapping(normHeaders, bestProfile)
    : {};

  return {
    matched,
    profile: matched ? bestProfile : null,
    score: bestScore,
    needsMapping: !matched,
    suggestedMapping,
    detectedHeaders: normHeaders,
  };
}

// Apply a mapping to a raw row (normalised header -> value).
export function applyMapping(
  rawRow: Record<string, string>,
  mapping: ColumnMapping,
): Record<string, string> {
  const norm = Object.fromEntries(
    Object.entries(rawRow).map(([k, v]) => [normaliseHeader(k), v]),
  );
  const result: Record<string, string> = {};
  for (const [logical, normKey] of Object.entries(mapping)) {
    if (normKey && norm[normKey] !== undefined) {
      result[logical] = norm[normKey];
    }
  }
  return result;
}
"""

# ── normalise-date.ts ─────────────────────────────────────────────────────────
NORM_DATE_TS = """\
// Date normalisation for Indian tabular data.
// Uses luxon for explicit format parsing in Asia/Kolkata.
import { DateTime } from 'luxon';

const IST = 'Asia/Kolkata';

// Common date formats found in Indian CDR/bank files (in priority order).
export const INDIAN_DATE_FORMATS = [
  'dd/MM/yyyy HH:mm:ss',
  'dd-MM-yyyy HH:mm:ss',
  'dd/MM/yyyy HH:mm',
  'dd-MM-yyyy HH:mm',
  'dd/MM/yyyy',
  'dd-MM-yyyy',
  'yyyy-MM-dd HH:mm:ss',
  'yyyy-MM-dd HH:mm',
  'yyyy-MM-dd',
  'MM/dd/yyyy HH:mm:ss',   // US format (low priority)
  'MM/dd/yyyy',
];

export interface ParsedDate {
  utc: Date;
  localStr: string;   // original source string preserved for audit
  ambiguous: boolean; // true when dd and MM are both ≤12 and we cannot confirm order
  formatUsed: string;
}

// Detect if the raw strings in a column contain any day > 12,
// which proves the format is DD/MM (not MM/DD).
export function inferDayFirstFromSample(samples: string[]): boolean | null {
  for (const s of samples) {
    const parts = s.split(/[/\\-]/);
    if (parts.length >= 2) {
      const first = parseInt(parts[0], 10);
      if (first > 12) return true;   // definitely DD first
      const second = parseInt(parts[1], 10);
      if (second > 12) return false; // definitely MM first
    }
  }
  return null; // cannot determine
}

export function parseIndianDate(
  raw: string,
  formatHints: string[] = [],
  timezone: string = IST,
): ParsedDate | null {
  if (!raw || raw.trim() === '') return null;
  const trimmed = raw.trim();
  const formats = formatHints.length > 0
    ? [...formatHints, ...INDIAN_DATE_FORMATS]
    : INDIAN_DATE_FORMATS;

  for (const fmt of formats) {
    const dt = DateTime.fromFormat(trimmed, fmt, { zone: timezone });
    if (dt.isValid) {
      // Check ambiguity: if both day and month parts are ≤ 12 and format is
      // ambiguous (no explicit hint from data), mark it.
      const ambiguous = isAmbiguousFormat(trimmed, fmt);
      return {
        utc: dt.toUTC().toJSDate(),
        localStr: trimmed,
        ambiguous,
        formatUsed: fmt,
      };
    }
  }
  return null;
}

function isAmbiguousFormat(raw: string, fmt: string): boolean {
  // Only ambiguous if format starts with dd or MM (not yyyy)
  if (!fmt.startsWith('dd') && !fmt.startsWith('MM')) return false;
  const parts = raw.split(/[/\\- :]/);
  if (parts.length < 2) return false;
  const a = parseInt(parts[0], 10);
  const b = parseInt(parts[1], 10);
  // Ambiguous if both ≤ 12 (could be either DD/MM or MM/DD)
  return a <= 12 && b <= 12;
}
"""

# ── normalise-amount.ts ───────────────────────────────────────────────────────
NORM_AMOUNT_TS = """\
// Indian amount normalisation.
// Handles: lakh grouping (1,25,000.00), currency symbols (₹),
// parentheses negatives, Dr/Cr suffixes.
// Uses decimal.js -- never parseFloat.
import Decimal from 'decimal.js';

// Configure Decimal for financial precision.
Decimal.set({ precision: 20, rounding: Decimal.ROUND_HALF_EVEN });

export function parseIndianAmount(raw: string): Decimal | null {
  if (!raw || raw.trim() === '') return null;
  let s = raw.trim();

  // Determine sign
  let negative = false;
  if (s.startsWith('(') && s.endsWith(')')) {
    negative = true;
    s = s.slice(1, -1).trim();
  }
  // Dr suffix = debit (positive amount; direction handled separately)
  // Cr suffix = credit (positive amount; direction handled separately)
  // We don't flip sign here — callers handle direction.
  s = s.replace(/\\s*(Dr|CR|Cr|DR)\\s*$/i, '').trim();

  // Strip currency symbols
  s = s.replace(/[₹$€£¥]/g, '').trim();

  // Strip lakh/crore grouping commas (Indian format: 1,00,000 or 1,25,000.00)
  // Also handles standard thousands: 125,000.00
  s = s.replace(/,/g, '');

  // Must be a valid number now
  if (!/^-?\\d+(\\.\\d+)?$/.test(s)) return null;

  try {
    const d = new Decimal(s);
    return negative ? d.negated() : d;
  } catch {
    return null;
  }
}

// Parse a Dr/Cr suffix to determine direction.
export function parseDrCrDirection(raw: string): 'DEBIT' | 'CREDIT' | null {
  const s = raw.trim().toUpperCase();
  if (s.endsWith('DR') || s.endsWith('D')) return 'DEBIT';
  if (s.endsWith('CR') || s.endsWith('C')) return 'CREDIT';
  return null;
}
"""

# ── normalise-phone.ts ────────────────────────────────────────────────────────
NORM_PHONE_TS = """\
// Phone number normalisation for Indian CDR/bank data.
// Uses libphonenumber-js with default region IN.
import { parsePhoneNumber, isValidPhoneNumber } from 'libphonenumber-js';

const DEFAULT_REGION = 'IN' as const;

// IMEI Luhn check (15-digit).
export function isValidImei(imei: string): boolean {
  if (!/^\\d{14,15}$/.test(imei)) return false;
  const digits = imei.split('').map(Number);
  let sum = 0;
  for (let i = 0; i < digits.length - 1; i++) {
    let d = digits[i];
    if (i % 2 === 1) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
  }
  return (sum + digits[digits.length - 1]) % 10 === 0;
}

// IMSI validation: Indian MCC 404 or 405 (15 digits).
export function isValidImsi(imsi: string): boolean {
  if (!/^\\d{15}$/.test(imsi)) return false;
  return imsi.startsWith('404') || imsi.startsWith('405');
}

// Normalise phone number to E.164.
// Returns null if unparseable; returns "SENDER:<raw>" for alphanumeric SMS senders.
export function normalisePhone(raw: string): string | null {
  if (!raw || raw.trim() === '') return null;
  const s = raw.trim();

  // Alphanumeric SMS sender IDs (e.g. "HDFCBK", "AXISBK")
  if (/^[A-Z]{2,11}$/i.test(s) && !/^\\d+$/.test(s)) {
    return 'SENDER:' + s.toUpperCase();
  }

  // Strip common formatting
  let cleaned = s.replace(/[\\s\\-().]/g, '');

  // Indian trunk prefix: leading 0 before 10-digit number
  if (/^0\\d{10}$/.test(cleaned)) {
    cleaned = '+91' + cleaned.slice(1);
  }
  // Indian country code without +
  if (/^91\\d{10}$/.test(cleaned)) {
    cleaned = '+' + cleaned;
  }

  try {
    const parsed = parsePhoneNumber(cleaned, DEFAULT_REGION);
    if (parsed && isValidPhoneNumber(cleaned, DEFAULT_REGION)) {
      return parsed.format('E.164');
    }
  } catch {
    // fall through
  }

  // Try with explicit + prefix
  try {
    const withPlus = '+' + cleaned.replace(/^\\+/, '');
    const parsed = parsePhoneNumber(withPlus, DEFAULT_REGION);
    if (parsed && parsed.isValid()) {
      return parsed.format('E.164');
    }
  } catch {
    // fall through
  }

  return null;
}
"""

# ── normalise-misc.ts ─────────────────────────────────────────────────────────
NORM_MISC_TS = """\
// Miscellaneous Indian-format normalisers: vehicle plates, IFSC, VPA, UPI narration.

const IFSC_RE = /^[A-Z]{4}0[A-Z0-9]{6}$/;
const VPA_RE = /^[a-zA-Z0-9._-]+@[a-zA-Z0-9]+$/;

// Normalise Indian vehicle plate: remove spaces, uppercase.
// Format: XX-00-XX-0000 (new), XX-00-X-0000 or XA-00-X-0000 variants.
export function normaliseVehiclePlate(raw: string): string {
  return raw.trim().toUpperCase().replace(/[\\s-]/g, '');
}

// Validate IFSC code.
export function validateIfsc(raw: string): string | null {
  const s = raw.trim().toUpperCase();
  return IFSC_RE.test(s) ? s : null;
}

// Validate UPI VPA (Virtual Payment Address).
export function parseVpa(raw: string): string | null {
  const s = raw.trim().toLowerCase();
  return VPA_RE.test(s) ? s : null;
}

// Extract counterparty info from a bank narration string.
// This is a generic parser -- bank-specific parsers can extend this.
export interface CounterpartyInfo {
  vpa: string | null;
  upiRef: string | null;
  neftRef: string | null;
  rtgsRef: string | null;
  impsRef: string | null;
  counterpartyName: string | null;
  mode: 'UPI' | 'NEFT' | 'RTGS' | 'IMPS' | 'CHEQUE' | 'ATM' | 'OTHER';
}

export function extractCounterparty(narration: string): CounterpartyInfo {
  const n = narration.trim();
  const upper = n.toUpperCase();

  // UPI: look for VPA pattern
  const vpaMatch = n.match(/([a-zA-Z0-9._-]+@[a-zA-Z0-9]+)/);
  const vpa = vpaMatch ? vpaMatch[1].toLowerCase() : null;

  // UPI reference: UPI/XXXXX/... or UPI Ref No
  const upiRefMatch = n.match(/UPI[/\\s-]?(?:REF(?:ERENCE)?(?:\\s*NO\\.?)?[/\\s-]?)?(\\d{12,22})/i);
  const upiRef = upiRefMatch ? upiRefMatch[1] : null;

  // NEFT reference: NEFT/XXXXX or N followed by digits
  const neftRefMatch = n.match(/NEFT[/\\s-]?(?:REF[/\\s-]?)?(\\w{8,22})/i);
  const neftRef = neftRefMatch ? neftRefMatch[1] : null;

  // RTGS
  const rtgsRefMatch = n.match(/RTGS[/\\s-]?(?:REF[/\\s-]?)?(\\w{8,22})/i);
  const rtgsRef = rtgsRefMatch ? rtgsRefMatch[1] : null;

  // IMPS
  const impsRefMatch = n.match(/IMPS[/\\s-]?(?:REF[/\\s-]?)?(\\d{8,22})/i);
  const impsRef = impsRefMatch ? impsRefMatch[1] : null;

  // Determine mode
  let mode: CounterpartyInfo['mode'] = 'OTHER';
  if (upper.includes('UPI')) mode = 'UPI';
  else if (upper.includes('NEFT')) mode = 'NEFT';
  else if (upper.includes('RTGS')) mode = 'RTGS';
  else if (upper.includes('IMPS')) mode = 'IMPS';
  else if (upper.includes('ATM') || upper.includes('CASH')) mode = 'ATM';
  else if (upper.includes('CHQ') || upper.includes('CHEQUE') || upper.includes('CLEARING')) mode = 'CHEQUE';

  return { vpa, upiRef, neftRef, rtgsRef, impsRef, counterpartyName: null, mode };
}

// Hash a raw row object to a deterministic hex string (for deduplication).
import crypto from 'node:crypto';
export function hashRow(row: Record<string, string>): string {
  const canonical = JSON.stringify(
    Object.fromEntries(Object.entries(row).sort(([a], [b]) => a.localeCompare(b))),
  );
  return crypto.createHash('sha256').update(canonical).digest('hex');
}
"""

files = {
    'server/src/importers/types.ts': TYPES_TS,
    'server/src/importers/profiles/generic-cdr.profile.json': CDR_PROFILE_JSON,
    'server/src/importers/profiles/generic-bank.profile.json': BANK_PROFILE_JSON,
    'server/src/importers/reader.ts': READER_TS,
    'server/src/importers/header.ts': HEADER_TS,
    'server/src/importers/normalise-date.ts': NORM_DATE_TS,
    'server/src/importers/normalise-amount.ts': NORM_AMOUNT_TS,
    'server/src/importers/normalise-phone.ts': NORM_PHONE_TS,
    'server/src/importers/normalise-misc.ts': NORM_MISC_TS,
}

for path, content in files.items():
    with open(path, 'w', encoding='utf-8') as f:
        f.write(content)
    print('wrote', path)

print('Phase 1 files written')
