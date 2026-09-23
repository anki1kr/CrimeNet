/**
 * towerDump — numbers present at one or more towers within a time window.
 *
 * ⚠️  LEGAL: requires an active TOWER_DUMP warrant for the case.
 * ⚠️  HONESTY: tower location is a COVERAGE AREA (sector wedge), NOT a point.
 *
 * Returns numbers present, how many towers they were seen at (intersection),
 * and how many times they appeared (repeated presence).
 */
import { cdrQuery } from './cdr.db.js';
import type { CdrPage } from './cdr.db.js';
import type { TowerDumpRow } from './cdr.schemas.js';

const LOCATION_NOTE = 'COVERAGE AREA (INFERENCE) — tower sector wedge, not a GPS point location';

export async function towerDump(
  caseId: string,
  towerIds: string[],          // cellId values (or "cellId:lac" pairs)
  window: { start: Date; end: Date },
): Promise<CdrPage<TowerDumpRow>> {
  if (towerIds.length === 0) {
    return { rows: [], truncated: false };
  }

  // Parse towerIds: accept "cellId" or "cellId:lac"
  const towerConditions: string[] = [];
  const params: unknown[] = [caseId, window.start, window.end];

  for (const tid of towerIds) {
    const [cellId, lac] = tid.split(':');
    if (lac) {
      params.push(cellId, lac);
      const c1 = params.length - 1;
      const c2 = params.length;
      towerConditions.push(`(ct."cellId" = $${c1} AND ct."lac" = $${c2})`);
    } else {
      params.push(cellId);
      towerConditions.push(`ct."cellId" = $${params.length}`);
    }
  }

  const towerWhere = towerConditions.join(' OR ');

  const sql = `
    WITH matching_calls AS (
      SELECT
        ph.number,
        ct."cellId"  AS tower_cell_id,
        cr."occurredAt"
      FROM call_record cr
      JOIN phone ph ON ph.id = cr."callerPhoneId"
      LEFT JOIN cell_tower ct
        ON (ct."cellId" = cr."firstCellId" AND ct."lac" = cr."lac")
      WHERE cr."caseId" = $1
        AND cr."occurredAt" >= $2
        AND cr."occurredAt" <= $3
        AND (${towerWhere})
      UNION ALL
      -- Also include callee (MT calls)
      SELECT
        ph2.number,
        ct."cellId",
        cr."occurredAt"
      FROM call_record cr
      JOIN phone ph2 ON ph2.id = cr."calleePhoneId"
      LEFT JOIN cell_tower ct
        ON (ct."cellId" = cr."firstCellId" AND ct."lac" = cr."lac")
      WHERE cr."caseId" = $1
        AND cr."occurredAt" >= $2
        AND cr."occurredAt" <= $3
        AND (${towerWhere})
    )
    SELECT
      number,
      COUNT(*)::int                        AS "presenceCount",
      MIN("occurredAt")                    AS "firstSeen",
      MAX("occurredAt")                    AS "lastSeen",
      array_agg(DISTINCT tower_cell_id)    AS "towerIds"
    FROM matching_calls
    GROUP BY number
    ORDER BY "presenceCount" DESC
    LIMIT 10001
  `;

  const raw = await cdrQuery<{
    number: string;
    presenceCount: number;
    firstSeen: string;
    lastSeen: string;
    towerIds: string[];
  }>(sql, params);

  const rows: TowerDumpRow[] = raw.rows.map(r => ({
    ...r,
    locationNote: LOCATION_NOTE,
  }));

  return { rows, truncated: raw.truncated, message: raw.message };
}
