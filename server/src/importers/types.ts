// Shared types for the profile-based tabular importer system.
import type { Decimal } from 'decimal.js';

// ── Column mapping ──────────────────────────────────────────────────────────

export type CdrLogicalField =
  | 'aParty' | 'bParty' | 'callDate' | 'callTime' | 'callDatetime'
  | 'duration' | 'callType' | 'firstCellId' | 'lastCellId' | 'lac'
  | 'imei' | 'imsi' | 'roamingCircle' | 'direction';

export type BankLogicalField =
  | 'date' | 'narration' | 'referenceNo' | 'withdrawal' | 'deposit' | 'amount'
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
