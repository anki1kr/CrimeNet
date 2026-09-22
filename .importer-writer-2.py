"""Write phase 2 importer files: cdr.importer.ts, bank.importer.ts, writer.ts, import.service.ts"""
import os

# ── cdr.importer.ts ───────────────────────────────────────────────────────────
CDR_IMPORTER_TS = """\
// CDR row normaliser and direction-aware semantic assignment.
// Yields NormalisedCdrRow for each parseable input row.
import type { NormalisedCdrRow, ColumnMapping, ImportProfileDef } from './types.js';
import { parseIndianDate } from './normalise-date.js';
import { normalisePhone, isValidImei, isValidImsi } from './normalise-phone.js';
import { hashRow } from './normalise-misc.js';
import { applyMapping, normaliseHeader } from './header.js';

// Map raw callType strings to our enum values.
function mapCallType(
  raw: string | undefined,
  direction: 'MO' | 'MT' | 'UNKNOWN',
): NormalisedCdrRow['callType'] {
  if (!raw) {
    if (direction === 'MO') return 'VOICE_MO';
    if (direction === 'MT') return 'VOICE_MT';
    return 'OTHER';
  }
  const s = raw.trim().toUpperCase();
  if (s.includes('MOC') || s.includes('MO') || s === 'ORIG') return 'VOICE_MO';
  if (s.includes('MTC') || s.includes('MT') || s === 'TERM') return 'VOICE_MT';
  if (s.includes('SMS') && (s.includes('MO') || s.includes('ORIG'))) return 'SMS_MO';
  if (s.includes('SMS') && (s.includes('MT') || s.includes('TERM'))) return 'SMS_MT';
  if (s.includes('SMS')) return 'SMS_MO';
  if (s.includes('DATA') || s.includes('GPRS')) return 'DATA';
  return 'OTHER';
}

function mapDirection(raw: string | undefined): 'MO' | 'MT' | 'UNKNOWN' {
  if (!raw) return 'UNKNOWN';
  const s = raw.trim().toUpperCase();
  if (s === 'MO' || s === 'MOC' || s === 'O' || s === 'OUT' || s === 'ORIG') return 'MO';
  if (s === 'MT' || s === 'MTC' || s === 'I' || s === 'IN' || s === 'TERM') return 'MT';
  return 'UNKNOWN';
}

export async function* normaliseCdrRows(
  rows: AsyncIterable<Record<string, string>>,
  mapping: ColumnMapping,
  profile: ImportProfileDef | null,
  options: { dateFormats?: string[] } = {},
): AsyncIterable<{ row: NormalisedCdrRow; rowNumber: number } | { error: string; rawRow: Record<string, string>; rowNumber: number }> {
  let rowNumber = 0;

  for await (const rawRow of rows) {
    rowNumber++;
    const warnings: string[] = [];
    const mapped = applyMapping(rawRow, mapping);

    // Merge date + time columns if separate
    let datetimeRaw = mapped['callDatetime'] ?? '';
    if (!datetimeRaw && mapped['callDate']) {
      datetimeRaw = mapped['callDate'];
      if (mapped['callTime']) datetimeRaw += ' ' + mapped['callTime'];
    }

    const parsed = parseIndianDate(
      datetimeRaw,
      profile?.dateFormat ? [profile.dateFormat] : options.dateFormats,
    );
    if (!parsed) {
      yield { error: 'Invalid date: ' + datetimeRaw, rawRow, rowNumber };
      continue;
    }
    if (parsed.ambiguous) warnings.push('Date format ambiguous: ' + parsed.localStr);

    const aPartyRaw = mapped['aParty'] ?? '';
    const bPartyRaw = mapped['bParty'] ?? '';
    const aParty = normalisePhone(aPartyRaw);
    const bParty = normalisePhone(bPartyRaw);

    if (!aParty || !bParty) {
      yield { error: 'Cannot parse phone(s): a=' + aPartyRaw + ' b=' + bPartyRaw, rawRow, rowNumber };
      continue;
    }

    const direction = mapDirection(mapped['direction']);
    const callType = mapCallType(mapped['callType'], direction);

    // IMEI/IMSI belong to the TARGET (subject) subscriber.
    // MO = originating: subject is aParty; MT = terminating: subject is bParty.
    const targetMsisdn = direction === 'MT' ? bParty : aParty;
    const imeiRaw = (mapped['imei'] ?? '').trim();
    const imsiRaw = (mapped['imsi'] ?? '').trim();
    const imei = imeiRaw && isValidImei(imeiRaw) ? imeiRaw : (imeiRaw || null);
    const imsi = imsiRaw && isValidImsi(imsiRaw) ? imsiRaw : (imsiRaw || null);
    if (imeiRaw && !isValidImei(imeiRaw)) warnings.push('IMEI Luhn check failed: ' + imeiRaw);
    if (imsiRaw && !isValidImsi(imsiRaw)) warnings.push('IMSI MCC check failed: ' + imsiRaw);

    const durationRaw = mapped['duration'] ?? '';
    const durationSeconds = durationRaw ? parseInt(durationRaw, 10) : null;

    yield {
      row: {
        aParty,
        bParty,
        targetMsisdn,
        direction,
        callType,
        occurredAtUtc: parsed.utc,
        occurredAtLocal: parsed.localStr,
        durationSeconds: Number.isNaN(durationSeconds) ? null : durationSeconds,
        imei,
        imsi,
        firstCellId: mapped['firstCellId'] ?? null,
        lastCellId: mapped['lastCellId'] ?? null,
        lac: mapped['lac'] ?? null,
        roamingCircle: mapped['roamingCircle'] ?? null,
        rawRowHash: hashRow(rawRow),
        warnings,
      },
      rowNumber,
    };
  }
}
"""

# ── bank.importer.ts ──────────────────────────────────────────────────────────
BANK_IMPORTER_TS = """\
// Bank statement row normaliser.
// A bank statement describes ONE account holder; counterparties are raw strings.
import type { NormalisedTxRow, ColumnMapping, ImportProfileDef } from './types.js';
import { parseIndianDate } from './normalise-date.js';
import { parseIndianAmount, parseDrCrDirection } from './normalise-amount.js';
import { extractCounterparty, hashRow } from './normalise-misc.js';
import { applyMapping } from './header.js';
import Decimal from 'decimal.js';

function mapMode(raw: string | undefined): NormalisedTxRow['mode'] {
  if (!raw) return 'OTHER';
  const s = raw.trim().toUpperCase();
  if (s.includes('UPI')) return 'UPI';
  if (s.includes('IMPS')) return 'IMPS';
  if (s.includes('NEFT')) return 'NEFT';
  if (s.includes('RTGS')) return 'RTGS';
  if (s.includes('ATM') || s.includes('CASH')) return 'ATM';
  if (s.includes('CHQ') || s.includes('CHEQUE') || s.includes('CTS')) return 'CHEQUE';
  if (s.includes('CARD') || s.includes('POS')) return 'CARD';
  return 'OTHER';
}

export async function* normaliseBankRows(
  rows: AsyncIterable<Record<string, string>>,
  mapping: ColumnMapping,
  profile: ImportProfileDef | null,
  options: { dateFormats?: string[] } = {},
): AsyncIterable<{ row: NormalisedTxRow; rowNumber: number } | { error: string; rawRow: Record<string, string>; rowNumber: number }> {
  let rowNumber = 0;

  for await (const rawRow of rows) {
    rowNumber++;
    const warnings: string[] = [];
    const mapped = applyMapping(rawRow, mapping);

    // Parse date
    const dateRaw = mapped['date'] ?? '';
    const parsed = parseIndianDate(
      dateRaw,
      profile?.dateFormat ? [profile.dateFormat] : options.dateFormats,
    );
    if (!parsed) {
      yield { error: 'Invalid date: ' + dateRaw, rawRow, rowNumber };
      continue;
    }
    if (parsed.ambiguous) warnings.push('Date format ambiguous: ' + parsed.localStr);

    // Parse amount: prefer explicit withdrawal/deposit columns, fall back to combined
    const withdrawalRaw = mapped['withdrawal'] ?? '';
    const depositRaw = mapped['deposit'] ?? '';
    const drCrRaw = mapped['drCr'] ?? '';

    let amount: Decimal | null = null;
    let direction: 'DEBIT' | 'CREDIT' = 'DEBIT';

    if (withdrawalRaw && withdrawalRaw.trim() !== '') {
      amount = parseIndianAmount(withdrawalRaw);
      direction = 'DEBIT';
    } else if (depositRaw && depositRaw.trim() !== '') {
      amount = parseIndianAmount(depositRaw);
      direction = 'CREDIT';
    }

    // Override direction from Dr/Cr column if present
    const drCrDir = parseDrCrDirection(drCrRaw);
    if (drCrDir) direction = drCrDir;

    if (!amount || amount.isNaN()) {
      yield { error: 'Cannot parse amount (withdrawal=' + withdrawalRaw + ' deposit=' + depositRaw + ')', rawRow, rowNumber };
      continue;
    }

    // Balance
    const balanceRaw = mapped['balance'] ?? '';
    const balanceAfter = balanceRaw ? parseIndianAmount(balanceRaw) : null;

    // Narration and counterparty extraction
    const narration = mapped['narration'] ?? null;
    const counterInfo = narration ? extractCounterparty(narration) : null;
    const mode = mapMode(mapped['mode'] ?? counterInfo?.mode);

    yield {
      row: {
        direction,
        amount: direction === 'DEBIT' ? amount.abs() : amount.abs(),
        occurredAtUtc: parsed.utc,
        occurredAtLocal: parsed.localStr,
        balanceAfter: balanceAfter ?? null,
        narration,
        referenceNo: mapped['referenceNo'] ?? counterInfo?.upiRef ?? counterInfo?.neftRef ?? null,
        mode,
        counterpartyRaw: mapped['counterpartyName'] ?? null,
        counterpartyAccount: mapped['counterpartyAccount'] ?? null,
        counterpartyIfsc: mapped['counterpartyIfsc'] ?? null,
        rawRowHash: hashRow(rawRow),
        warnings,
      },
      rowNumber,
    };
  }
}
"""

# ── writer.ts ─────────────────────────────────────────────────────────────────
WRITER_TS = """\
// Bulk DB writer for normalised CDR and bank transaction rows.
// Uses createMany({skipDuplicates: true}) in 5k batches.
// Graph projection goes through the outbox (never direct Neo4j writes).
import prisma from '../lib/db.js';
import type { NormalisedCdrRow, NormalisedTxRow, RowError } from './types.js';
import { SourceReliabilityTier } from '../generated/prisma/client.js';
import { Decimal } from '../generated/prisma/client.js';

const BATCH_SIZE = 5000;

export interface WriteResult {
  inserted: number;
  skipped: number;
  errors: RowError[];
}

// Upsert a Phone row and update PhoneDeviceHistory.
async function upsertPhone(
  number: string,
  imei: string | null,
  imsi: string | null,
  seenAt: Date,
  sourceId: string,
): Promise<string> {
  const phone = await prisma.phone.upsert({
    where: { number },
    create: { number },
    update: {},
    select: { id: true },
  });

  if (imei) {
    await prisma.phoneDeviceHistory.upsert({
      where: { phoneId_imei: { phoneId: phone.id, imei } },
      create: {
        phoneId: phone.id,
        imei,
        imsi: imsi ?? undefined,
        firstSeen: seenAt,
        lastSeen: seenAt,
        source: sourceId,
      },
      update: { lastSeen: seenAt, imsi: imsi ?? undefined },
    });
  }

  return phone.id;
}

export async function writeCdrBatch(
  rows: NormalisedCdrRow[],
  caseId: string,
  evidenceFileId: string,
): Promise<WriteResult> {
  const result: WriteResult = { inserted: 0, skipped: 0, errors: [] };
  if (rows.length === 0) return result;

  // Pre-upsert all unique phones
  const phoneMap = new Map<string, string>(); // E.164 -> id
  const phoneNumbers = new Set<string>();
  for (const row of rows) {
    phoneNumbers.add(row.aParty);
    phoneNumbers.add(row.bParty);
  }
  for (const number of phoneNumbers) {
    if (number.startsWith('SENDER:')) {
      // SMS alphanumeric senders stored as-is
      const ph = await prisma.phone.upsert({
        where: { number },
        create: { number },
        update: {},
        select: { id: true },
      });
      phoneMap.set(number, ph.id);
    }
  }

  // Target subscriber phones need IMEI/IMSI history
  for (const row of rows) {
    if (!phoneMap.has(row.aParty)) {
      const isTarget = row.targetMsisdn === row.aParty;
      const id = await upsertPhone(
        row.aParty,
        isTarget ? row.imei : null,
        isTarget ? row.imsi : null,
        row.occurredAtUtc,
        evidenceFileId,
      );
      phoneMap.set(row.aParty, id);
    }
    if (!phoneMap.has(row.bParty)) {
      const isTarget = row.targetMsisdn === row.bParty;
      const id = await upsertPhone(
        row.bParty,
        isTarget ? row.imei : null,
        isTarget ? row.imsi : null,
        row.occurredAtUtc,
        evidenceFileId,
      );
      phoneMap.set(row.bParty, id);
    }
  }

  // Batch insert call records
  for (let i = 0; i < rows.length; i += BATCH_SIZE) {
    const batch = rows.slice(i, i + BATCH_SIZE);
    const data = batch.map((row) => ({
      caseId,
      callerPhoneId: phoneMap.get(row.aParty)!,
      calleePhoneId: phoneMap.get(row.bParty)!,
      callType: row.callType,
      direction: row.direction,
      targetMsisdn: row.targetMsisdn,
      imei: row.imei ?? undefined,
      imsi: row.imsi ?? undefined,
      firstCellId: row.firstCellId ?? undefined,
      lastCellId: row.lastCellId ?? undefined,
      lac: row.lac ?? undefined,
      roamingCircle: row.roamingCircle ?? undefined,
      rawRowHash: row.rawRowHash,
      occurredAt: row.occurredAtUtc,
      durationSeconds: row.durationSeconds ?? undefined,
      sourceEvidenceId: evidenceFileId,
      reliability: SourceReliabilityTier.HIGH,
      confidenceScore: 0.95,
    }));

    const { count } = await prisma.callRecord.createMany({ data, skipDuplicates: true });
    result.inserted += count;
    result.skipped += batch.length - count;
  }

  return result;
}

export async function writeTxBatch(
  rows: NormalisedTxRow[],
  accountId: string,
  caseId: string,
  evidenceFileId: string,
): Promise<WriteResult> {
  const result: WriteResult = { inserted: 0, skipped: 0, errors: [] };
  if (rows.length === 0) return result;

  for (let i = 0; i < rows.length; i += BATCH_SIZE) {
    const batch = rows.slice(i, i + BATCH_SIZE);
    const data = batch.map((row) => ({
      caseId,
      fromAccountId: row.direction === 'DEBIT' ? accountId : undefined,
      toAccountId: row.direction === 'CREDIT' ? accountId : undefined,
      amount: new Decimal(row.amount.toString()),
      mode: row.mode,
      direction: row.direction,
      referenceNo: row.referenceNo ?? undefined,
      narration: row.narration ?? undefined,
      balanceAfter: row.balanceAfter ? new Decimal(row.balanceAfter.toString()) : undefined,
      counterpartyRaw: row.counterpartyRaw ?? undefined,
      rawRowHash: row.rawRowHash,
      occurredAt: row.occurredAtUtc,
      sourceEvidenceId: evidenceFileId,
      reliability: SourceReliabilityTier.HIGH,
      confidenceScore: 0.95,
    }));

    const { count } = await prisma.transaction.createMany({ data, skipDuplicates: true });
    result.inserted += count;
    result.skipped += batch.length - count;
  }

  return result;
}
"""

# ── import.service.ts ─────────────────────────────────────────────────────────
IMPORT_SERVICE_TS = """\
// Orchestrates preview and commit for tabular imports.
// preview: zero writes; commit: idempotent via EvidenceFile.importSummary.
import prisma from '../lib/db.js';
import { downloadAsBuffer } from '../storage/object-store.js';
import { matchProfile } from './header.js';
import { readTabularBuffer } from './reader.js';
import { normaliseCdrRows } from './cdr.importer.js';
import { normaliseBankRows } from './bank.importer.js';
import { writeCdrBatch, writeTxBatch } from './writer.js';
import type {
  ImportPreviewResult, ImportCommitResult, ImportProfileDef,
  ColumnMapping, RowError, NormalisedCdrRow, NormalisedTxRow,
} from './types.js';
import { AppError } from '../types/app-error.js';

const MAX_PREVIEW_ROWS = 20;
const SLICE_SIZE = 50000;

// ── Preview (zero writes) ────────────────────────────────────────────────────

export async function previewImport(
  evidenceFileId: string,
  overrideMapping?: ColumnMapping,
  overrideProfile?: ImportProfileDef,
): Promise<ImportPreviewResult> {
  const file = await prisma.evidenceFile.findUnique({
    where: { id: evidenceFileId },
    select: { storageKey: true, sourceType: true, originalFileName: true },
  });
  if (!file) throw AppError.notFound(404, 'Evidence file not found');
  if (!file.sourceType || !['CDR', 'BANK_STATEMENT'].includes(file.sourceType)) {
    throw AppError.badRequest(400, 'File must be classified as CDR or BANK_STATEMENT before import');
  }

  const raw = await downloadAsBuffer(file.storageKey);
  const rowIterator = readTabularBuffer(raw);

  // Collect first row for header detection
  let firstRow: Record<string, string> | null = null;
  const buffered: Record<string, string>[] = [];
  for await (const row of rowIterator) {
    if (!firstRow) firstRow = row;
    buffered.push(row);
    if (buffered.length > MAX_PREVIEW_ROWS + 5) break;
  }

  const rawHeaders = firstRow ? Object.keys(firstRow) : [];
  const profileMatch = await matchProfile(rawHeaders, overrideProfile ? [overrideProfile] : []);
  const mapping = overrideMapping ?? profileMatch.suggestedMapping;
  const profile = overrideProfile ?? profileMatch.profile;
  const fileType = file.sourceType as 'CDR' | 'BANK_STATEMENT';

  const previewRows: (NormalisedCdrRow | NormalisedTxRow)[] = [];
  const errors: RowError[] = [];
  let totalRows = 0, warningRows = 0;

  async function* fromBuffered() { for (const r of buffered) yield r; }

  const stream = fileType === 'CDR'
    ? normaliseCdrRows(fromBuffered(), mapping, profile)
    : normaliseBankRows(fromBuffered(), mapping, profile);

  for await (const result of stream) {
    totalRows++;
    if ('error' in result) {
      errors.push({ rowNumber: result.rowNumber, raw: result.rawRow, errors: [result.error], warnings: [] });
    } else {
      if (result.row.warnings.length > 0) warningRows++;
      if (previewRows.length < MAX_PREVIEW_ROWS) previewRows.push(result.row);
    }
  }

  return {
    evidenceFileId,
    fileType,
    profileMatch,
    stats: {
      totalRows,
      validRows: totalRows - errors.length,
      errorRows: errors.length,
      warningRows,
      dateAmbiguous: previewRows.some((r) => r.warnings.some((w) => w.includes('ambiguous'))),
      previewRows,
      errors: errors.slice(0, 50),
      detectedProfile: profile?.name ?? null,
      detectedEncoding: null,
      detectedDelimiter: null,
    },
  };
}

// ── Commit (idempotent) ──────────────────────────────────────────────────────

export async function commitImport(
  evidenceFileId: string,
  mapping: ColumnMapping,
  profile: ImportProfileDef | null,
  requesterId: string,
  holderAccountId?: string, // required for bank statements
): Promise<ImportCommitResult> {
  const file = await prisma.evidenceFile.findUnique({
    where: { id: evidenceFileId },
    select: { storageKey: true, sourceType: true, importSummary: true, caseId: true },
  });
  if (!file) throw AppError.notFound(404, 'Evidence file not found');

  // Idempotency guard
  if (file.importSummary) {
    const summary = file.importSummary as ImportCommitResult;
    return summary;
  }

  const fileType = file.sourceType as 'CDR' | 'BANK_STATEMENT';
  if (!fileType || !['CDR', 'BANK_STATEMENT'].includes(fileType)) {
    throw AppError.badRequest(400, 'File must be CDR or BANK_STATEMENT');
  }

  const raw = await downloadAsBuffer(file.storageKey);
  const caseId = file.caseId;
  let totalInserted = 0, totalSkipped = 0;
  const allErrors: RowError[] = [];

  const rowIterator = readTabularBuffer(raw);

  if (fileType === 'CDR') {
    let buffer: NormalisedCdrRow[] = [];
    for await (const result of normaliseCdrRows(rowIterator, mapping, profile)) {
      if ('error' in result) {
        allErrors.push({ rowNumber: result.rowNumber, raw: result.rawRow, errors: [result.error], warnings: [] });
        continue;
      }
      buffer.push(result.row);
      if (buffer.length >= SLICE_SIZE) {
        const wr = await writeCdrBatch(buffer, caseId, evidenceFileId);
        totalInserted += wr.inserted;
        totalSkipped += wr.skipped;
        buffer = [];
      }
    }
    if (buffer.length > 0) {
      const wr = await writeCdrBatch(buffer, caseId, evidenceFileId);
      totalInserted += wr.inserted;
      totalSkipped += wr.skipped;
    }
  } else {
    if (!holderAccountId) throw AppError.badRequest(400, 'holderAccountId required for BANK_STATEMENT import');
    let buffer: NormalisedTxRow[] = [];
    for await (const result of normaliseBankRows(rowIterator, mapping, profile)) {
      if ('error' in result) {
        allErrors.push({ rowNumber: result.rowNumber, raw: result.rawRow, errors: [result.error], warnings: [] });
        continue;
      }
      buffer.push(result.row);
      if (buffer.length >= SLICE_SIZE) {
        const wr = await writeTxBatch(buffer, holderAccountId, caseId, evidenceFileId);
        totalInserted += wr.inserted;
        totalSkipped += wr.skipped;
        buffer = [];
      }
    }
    if (buffer.length > 0) {
      const wr = await writeTxBatch(buffer, holderAccountId, caseId, evidenceFileId);
      totalInserted += wr.inserted;
      totalSkipped += wr.skipped;
    }
  }

  const summary: ImportCommitResult = {
    evidenceFileId,
    inserted: totalInserted,
    skipped: totalSkipped,
    errorRows: allErrors.slice(0, 200),
    profileUsed: profile?.id ?? null,
  };

  await prisma.evidenceFile.update({
    where: { id: evidenceFileId },
    data: {
      importSummary: summary as object,
      processingStatus: 'COMPLETED',
    },
  });

  return summary;
}
"""

files = {
    'server/src/importers/cdr.importer.ts': CDR_IMPORTER_TS,
    'server/src/importers/bank.importer.ts': BANK_IMPORTER_TS,
    'server/src/importers/writer.ts': WRITER_TS,
    'server/src/importers/import.service.ts': IMPORT_SERVICE_TS,
}

for path, content in files.items():
    with open(path, 'w', encoding='utf-8') as f:
        f.write(content)
    print('wrote', path)

print('Phase 2 files written')
