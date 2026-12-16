/**
 * Cell Tower CSV importer.
 *
 * Parses an operator-supplied CSV with columns:
 *   cellId, lac, mcc, mnc, lat, lng, azimuth, sector, address, operator
 *
 * Upserts into cell_tower (conflict on cellId+lac → update).
 * After import, resolves existing call_record.firstCellId / lastCellId → tower FK.
 *
 * The resolution step runs in a background Inngest job for large datasets.
 */
import { parse } from 'csv-parse/sync';
import prisma from '../lib/db.js';
import { logger } from '../utils/logger.js';
import { AppError } from '../types/app-error.js';
import { requestTowerResolve } from '../graph/request-projection.js';

export interface CellTowerRow {
  cellId:   string;
  lac:      string;
  mcc:      string;
  mnc?:     string;
  lat?:     number;
  lng?:     number;
  azimuth?: number;
  sector?:  number;
  address?: string;
  operator?: string;
}

export function parseCsv(csvText: string): { rows: CellTowerRow[]; dropped: number } {
  const records: Record<string, string>[] = parse(csvText, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
  });

  const rows = records.map(r => ({
    cellId:   r['cellId'] ?? r['cell_id'] ?? r['CellID'] ?? '',
    lac:      r['lac'] ?? r['LAC'] ?? '',
    mcc:      r['mcc'] ?? r['MCC'] ?? '404',
    mnc:      r['mnc'] ?? r['MNC'] ?? undefined,
    lat:      r['lat'] ? parseFloat(r['lat']!) : undefined,
    lng:      r['lng'] ?? r['lon'] ? parseFloat(r['lng'] ?? r['lon']!) : undefined,
    azimuth:  r['azimuth'] ? parseFloat(r['azimuth']!) : undefined,
    sector:   r['sector'] ? parseInt(r['sector']!, 10) : undefined,
    address:  r['address'] ?? undefined,
    operator: r['operator'] ?? undefined,
  })).filter(r => r.cellId && r.lac);
  return { rows, dropped: records.length - rows.length };
}

/** Upsert cell towers from CSV text. Returns count of upserted rows. */
export async function importCellTowersFromCsv(csvText: string): Promise<{ upserted: number; invalid: number }> {
  const { rows, dropped } = parseCsv(csvText);
  if (rows.length === 0 && dropped > 0) {
    throw AppError.badRequest(400, 'No row has both a cell id and a LAC. Name the columns cellId (or cell_id) and lac.');
  }
  let upserted = 0;
  let invalid = dropped;

  // Batch in chunks of 500 to avoid large transactions
  const CHUNK = 500;
  for (let i = 0; i < rows.length; i += CHUNK) {
    const chunk = rows.slice(i, i + CHUNK);
    const results = await Promise.allSettled(
      chunk.map(row =>
        prisma.cellTower.upsert({
          where: { cellId_lac: { cellId: row.cellId, lac: row.lac } },
          create: {
            cellId:   row.cellId,
            lac:      row.lac,
            mcc:      row.mcc,
            mnc:      row.mnc,
            lat:      row.lat,
            lng:      row.lng,
            azimuth:  row.azimuth,
            sector:   row.sector,
            address:  row.address,
            operator: row.operator,
          },
          update: {
            mcc:      row.mcc,
            mnc:      row.mnc,
            lat:      row.lat,
            lng:      row.lng,
            azimuth:  row.azimuth,
            sector:   row.sector,
            address:  row.address,
            operator: row.operator,
          },
        }),
      ),
    );
    for (const r of results) {
      if (r.status === 'fulfilled') upserted++;
      else { invalid++; logger.warn({ err: r.reason }, '[cell-tower] upsert failed'); }
    }
  }
  // Calls already on record may name towers that were unknown until now.
  if (upserted > 0) await requestTowerResolve();
  return { upserted, invalid };
}

// Column names are fixed here; only the case id and the limit are bound.
function resolveSql(cellColumn: 'firstCellId' | 'lastCellId', towerColumn: 'firstCellTowerId' | 'lastCellTowerId') {
  return `
    UPDATE call_record AS cr
    SET "${towerColumn}" = ct.id
    FROM cell_tower ct
    WHERE ct."cellId" = cr."${cellColumn}"
      AND ct."lac" = cr."lac"
      AND cr.id IN (
        SELECT c.id
        FROM call_record c
        JOIN cell_tower t ON t."cellId" = c."${cellColumn}" AND t."lac" = c."lac"
        WHERE c."${towerColumn}" IS NULL
          AND ($1::text IS NULL OR c."caseId" = $1)
        LIMIT $2
      )
    RETURNING cr.id
  `;
}

/**
 * Resolve firstCellId / lastCellId strings on call_record rows to tower FKs.
 * Safe to call repeatedly — only updates rows where the FK is still null.
 *
 * @param caseId  if provided, only resolves records for that case.
 * @param limit   max rows to resolve per call (use Inngest pagination).
 */
export async function resolveCellTowerFks(
  caseId?: string,
  limit = 5000,
): Promise<number> {
  const first = await prisma.$queryRawUnsafe<{ id: string }[]>(
    resolveSql('firstCellId', 'firstCellTowerId'), caseId ?? null, limit,
  );
  const last = await prisma.$queryRawUnsafe<{ id: string }[]>(
    resolveSql('lastCellId', 'lastCellTowerId'), caseId ?? null, limit,
  );
  return Math.max(first.length, last.length);
}
