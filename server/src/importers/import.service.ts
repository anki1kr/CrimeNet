// Orchestrates preview and commit for tabular imports.
// preview: zero writes; commit: idempotent via EvidenceFile.importSummary.
import prisma from '../lib/db.js';
import { downloadAsBuffer } from '../storage/object-store.js';
import { applyMapping, loadBuiltinProfiles, matchProfile, normaliseHeader, suggestMapping } from './header.js';
import { columnDateOrder } from './normalise-date.js';
import { checkHolder, findOrCreateHolder, importType } from './import-target.js';
import type { HolderAccountInput, ImportableType } from './import-target.js';
import { readTabularBuffer } from './reader.js';
import { normaliseCdrRows } from './cdr.importer.js';
import { normaliseBankRows } from './bank.importer.js';
import { writeCdrBatch, writeTxBatch } from './writer.js';
import { linkKnownOwners } from '../entity-resolution/known-owners.service.js';
import { suggestMatches } from '../entity-resolution/suggest-matches.service.js';
import type { WriteResult } from './writer.js';
import type { Prisma } from '../generated/prisma/client.js';
import type {
  ImportPreviewResult, ImportCommitResult, ImportProfileDef,
  ColumnMapping, RowError, NormalisedCdrRow, NormalisedTxRow,
} from './types.js';
import { AppError } from '../types/app-error.js';
import { requestGraphProjection, requestTowerResolve } from '../graph/request-projection.js';

const MAX_PREVIEW_ROWS = 20;
const SLICE_SIZE = 50000;

// ── Preview (zero writes) ────────────────────────────────────────────────────

export async function previewImport(
  evidenceFileId: string,
  overrideMapping?: ColumnMapping,
  overrideProfile?: ImportProfileDef,
  declaredType?: ImportableType,
): Promise<ImportPreviewResult> {
  const file = await prisma.evidenceFile.findUnique({
    where: { id: evidenceFileId },
    select: { storageKey: true, sourceType: true, originalFileName: true },
  });
  if (!file) throw AppError.notFound(404, 'Evidence file not found');
  const fileType = importType(file.sourceType, declaredType);

  const raw = await downloadAsBuffer(file.storageKey);
  const rowIterator = readTabularBuffer(raw);

  // Collect first row for header detection
  let firstRow: Record<string, string> | null = null;
  const buffered: Record<string, string>[] = [];
  for await (const row of rowIterator) {
    if (!firstRow) firstRow = row;
    buffered.push(row);
  }

  const rawHeaders = firstRow ? Object.keys(firstRow) : [];
  const profileMatch = await matchProfile(rawHeaders, overrideProfile ? [overrideProfile] : []);
  const mapping = overrideMapping ?? profileMatch.suggestedMapping;
  const profile = overrideProfile ?? profileMatch.profile;

  const previewRows: any[] = [];
  const errors: RowError[] = [];
  let totalRows = 0, warningRows = 0, dateAmbiguous = false;
  const dateOrder = columnDateOrder(buffered.map((row) => dateCell(row, mapping)));

  async function* fromBuffered() { for (const r of buffered) yield r; }

  const stream = fileType === 'CDR'
    ? normaliseCdrRows(fromBuffered(), mapping, profile, { dateOrder })
    : normaliseBankRows(fromBuffered(), mapping, profile, { dateOrder });

  for await (const result of stream) {
    totalRows++;
    if ('error' in result) {
      errors.push({ rowNumber: result.rowNumber, raw: result.rawRow, errors: [result.error], warnings: [] });
    } else {
      if (result.row.warnings.length > 0) warningRows++;
      if (result.row.warnings.some((w: string) => w.includes('ambiguous'))) dateAmbiguous = true;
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
      dateAmbiguous,
      previewRows,
      errors: errors.slice(0, 50),
      detectedProfile: profile?.name ?? null,
      detectedEncoding: null,
      detectedDelimiter: null,
    },
  };
}

/** The cell a row's date is read from. */
function dateCell(row: Record<string, string>, mapping: ColumnMapping): string {
  const mapped = applyMapping(row, mapping);
  return mapped['date'] ?? mapped['callDatetime'] ?? mapped['callDate'] ?? '';
}

// ── Commit (idempotent) ──────────────────────────────────────────────────────

export interface CommitOptions {
  /** Classifies a file that was uploaded without a type. */
  sourceType?: ImportableType;
  /** A built-in profile; otherwise the headers choose one. */
  profileId?: string;
  /** The statement holder, when no account id is given. Found or created. */
  holderAccount?: HolderAccountInput;
}

/**
 * The mapping to import with: the officer's, else the one of a profile that the headers match.
 * A partial match is never applied without the officer seeing it first.
 */
async function resolveMapping(
  raw: Buffer,
  fileType: ImportableType,
  mapping: ColumnMapping | undefined,
  profile: ImportProfileDef | null,
  profileId: string | undefined,
): Promise<{ mapping: ColumnMapping; profile: ImportProfileDef | null }> {
  let headers: string[] = [];
  for await (const row of readTabularBuffer(raw)) {
    headers = Object.keys(row);
    break;
  }

  let chosen = profile;
  if (!chosen && profileId) {
    chosen = (await loadBuiltinProfiles()).find((p) => p.id === profileId) ?? null;
    if (!chosen) throw AppError.badRequest(400, 'Unknown import profile');
  }
  chosen ??= (await matchProfile(headers)).profile;
  if (chosen && chosen.fileType !== fileType) chosen = null;

  if (mapping && Object.keys(mapping).length > 0) return { mapping, profile: chosen };
  if (!chosen) {
    throw AppError.unprocessable(422, 'The columns were not recognised. Choose a column mapping and try again.');
  }
  return { mapping: suggestMapping(headers.map(normaliseHeader), chosen), profile: chosen };
}

export async function commitImport(
  evidenceFileId: string,
  mapping: ColumnMapping | undefined,
  profile: ImportProfileDef | null,
  requesterId: string,
  holderAccountId?: string,
  options: CommitOptions = {},
): Promise<ImportCommitResult> {
  const file = await prisma.evidenceFile.findUnique({
    where: { id: evidenceFileId },
    select: { storageKey: true, sourceType: true, importSummary: true, caseId: true },
  });
  if (!file) throw AppError.notFound(404, 'Evidence file not found');

  // A file that came in whole is not imported twice. One with rejected rows can be run again with
  // a corrected mapping: rows already in are recognised and skipped.
  const previous = file.importSummary as unknown as ImportCommitResult | null;
  if (previous && previous.inserted + previous.skipped > 0 && previous.errorRows.length === 0) return previous;

  const fileType = importType(file.sourceType, options.sourceType);
  const caseId = file.caseId;

  // Statements need their holder settled before any row is read.
  if (fileType === 'BANK_STATEMENT') {
    await checkHolder(caseId, holderAccountId, options.holderAccount);
  }

  const raw = await downloadAsBuffer(file.storageKey);
  const resolved = await resolveMapping(raw, fileType, mapping, profile, options.profileId);
  let totalInserted = 0, totalSkipped = 0;
  const allErrors: RowError[] = [];
  // The whole date column is looked at before any row is read with it.
  const dates: string[] = [];
  for await (const row of readTabularBuffer(raw)) dates.push(dateCell(row, resolved.mapping));
  const dateOrder = columnDateOrder(dates);
  const rowIterator = readTabularBuffer(raw);

  async function drain<Row>(
    results: AsyncIterable<{ row: Row; rowNumber: number } | { error: string; rawRow: Record<string, string>; rowNumber: number }>,
    write: (rows: Row[]) => Promise<WriteResult>,
  ): Promise<void> {
    let buffer: Row[] = [];
    const flush = async () => {
      if (buffer.length === 0) return;
      const written = await write(buffer);
      totalInserted += written.inserted;
      totalSkipped += written.skipped;
      buffer = [];
    };
    for await (const result of results) {
      if ('error' in result) {
        allErrors.push({ rowNumber: result.rowNumber, raw: result.rawRow, errors: [result.error], warnings: [] });
        continue;
      }
      buffer.push(result.row);
      if (buffer.length >= SLICE_SIZE) await flush();
    }
    await flush();
  }

  if (fileType === 'CDR') {
    await drain<NormalisedCdrRow>(
      normaliseCdrRows(rowIterator, resolved.mapping, resolved.profile, { dateOrder }),
      (rows) => writeCdrBatch(rows, caseId, evidenceFileId),
    );
  } else {
    // Created only once there is a row to attach to it.
    let holderId = holderAccountId;
    await drain<NormalisedTxRow>(
      normaliseBankRows(rowIterator, resolved.mapping, resolved.profile, { dateOrder }),
      async (rows) => {
        holderId ??= await findOrCreateHolder(options.holderAccount!);
        return writeTxBatch(rows, holderId, caseId, evidenceFileId);
      },
    );
  }

  // Nothing imported is a failure: nothing is recorded, so a corrected attempt can run.
  if (totalInserted + totalSkipped === 0) {
    // Reasons without the row values, which are personal data and reach the audit log.
    const reasons = [...new Set(allErrors.map((e) => e.errors[0]!.split(/:| \(/)[0]!))];
    throw AppError.unprocessable(422, 'No rows could be imported. Check the column mapping and try again.', {
      rejectedRows: allErrors.length,
      reasons,
    });
  }

  // Before the import is marked done, so that a failure here can be put right by running it again.
  await linkKnownOwners(caseId);
  await suggestMatches(caseId);

  const summary: ImportCommitResult = {
    evidenceFileId,
    inserted: totalInserted,
    skipped: totalSkipped,
    errorRows: allErrors.slice(0, 200),
    profileUsed: resolved.profile?.id ?? null,
  };

  await prisma.evidenceFile.update({
    where: { id: evidenceFileId },
    data: {
      importSummary: summary as unknown as Prisma.InputJsonValue,
      importProfileId: summary.profileUsed,
      sourceType: fileType,
      processingStatus: 'COMPLETED',
    },
  });
  await requestGraphProjection([caseId]);
  if (fileType === 'CDR') await requestTowerResolve(caseId);

  return summary;
}
