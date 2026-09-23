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

function parseCsv(csvText: string): CellTowerRow[] {
  const records: Record<string, string>[] = parse(csvText, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
  });

  return records.map(r => ({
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
}

/** Upsert cell towers from CSV text. Returns count of upserted rows. */
export async function importCellTowersFromCsv(csvText: string): Promise<{ upserted: number; invalid: number }> {
  const rows = parseCsv(csvText);
  let upserted = 0;
  let invalid = 0;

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
  return { upserted, invalid };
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
  // Update firstCellTowerId
  const firstResult: { count: bigint }[] = await prisma.$queryRawUnsafe(`
    UPDATE call_record cr
    SET "firstCellTowerId" = ct.id
    FROM cell_tower ct
    WHERE ct."cellId" = cr."firstCellId"
      AND ct."lac"    = cr."lac"
      AND cr."firstCellTowerId" IS NULL
      AND cr."firstCellId" IS NOT NULL
      ${caseId ? `AND cr."caseId" = '${caseId.replace(/'/g, "''")}'` : ''}
    LIMIT ${limit}
    RETURNING cr.id
  `);

  // Update lastCellTowerId
  await prisma.$queryRawUnsafe(`
    UPDATE call_record cr
    SET "lastCellTowerId" = ct.id
    FROM cell_tower ct
    WHERE ct."cellId" = cr."lastCellId"
      AND ct."lac"    = cr."lac"
      AND cr."lastCellTowerId" IS NULL
      AND cr."lastCellId" IS NOT NULL
      ${caseId ? `AND cr."caseId" = '${caseId.replace(/'/g, "''")}'` : ''}
    LIMIT ${limit}
  `);

  return firstResult.length;
}
