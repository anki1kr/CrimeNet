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

  const previewRows: any[] = [];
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
      dateAmbiguous: previewRows.some((r) => r.warnings.some((w: string) => w.includes('ambiguous'))),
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
    const summary = file.importSummary as unknown as ImportCommitResult;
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
      importSummary: summary as any,
      processingStatus: 'COMPLETED',
    },
  });

  return summary;
}
