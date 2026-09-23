/**
 * burstDetection — SQL sliding-window call burst detector.
 *
 * Replaces the in-memory version in anomaly-detection.service.ts.
 * Uses LAG window function to find the call N steps back; if that call's
 * timestamp is within the window, we have a burst.
 *
 * Returns the FIRST call in each burst window (to avoid flooding output).
 */
import { cdrQuery, dateRangeClause } from './cdr.db.js';
import type { CdrPage } from './cdr.db.js';
import type { BurstWindow } from './cdr.schemas.js';

export async function burstDetection(
  caseId: string,
  target: string,
  windowMinutes: number = 60,
  threshold: number = 10,
  range?: { start?: Date; end?: Date },
): Promise<CdrPage<BurstWindow>> {
  const windowSeconds = windowMinutes * 60;
  const { clause: rangeClause, args: rangeArgs } = dateRangeClause(
    'cr."occurredAt"', range?.start, range?.end, 4,
  );

  // threshold-1 because LAG offset is 0-based (looking back threshold-1 rows)
  const lagOffset = threshold - 1;

  const sql = `
    WITH ordered AS (
      SELECT
        cr."occurredAt" AS ts,
        LAG(cr."occurredAt", ${lagOffset}) OVER (ORDER BY cr."occurredAt") AS lag_ts
      FROM call_record cr
      JOIN phone ph ON ph.id = cr."callerPhoneId"
      WHERE cr."caseId" = $1
        AND ph.number = $2
        ${rangeClause}
    ),
    bursts AS (
      SELECT
        lag_ts  AS window_start,
        ts      AS window_end
      FROM ordered
      WHERE lag_ts IS NOT NULL
        AND EXTRACT(EPOCH FROM (ts - lag_ts)) <= $3
    )
    SELECT
      window_start  AS "windowStart",
      window_end    AS "windowEnd",
      ${threshold}  AS "callCount"
    FROM bursts
    ORDER BY window_start ASC
    LIMIT 10001
  `;

  return cdrQuery<BurstWindow>(sql, [caseId, target, windowSeconds, ...rangeArgs]);
}
