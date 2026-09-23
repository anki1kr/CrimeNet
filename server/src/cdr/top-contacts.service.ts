/**
 * topContacts — frequency, total duration, and night-call ratio for a target.
 *
 * Night hours: 22:00–06:00 IST (UTC+5:30 = UTC 16:30–00:30 previous day).
 * We store timestamps in UTC, so night window in UTC: 16:30–00:30.
 */
import { cdrQuery, dateRangeClause } from './cdr.db.js';
import type { CdrPage } from './cdr.db.js';
import type { TopContactRow } from './cdr.schemas.js';

// IST night: 22:00–06:00 = UTC 16:30–00:30
// A call is "night" if its UTC hour is >= 16 (and minute >= 30) OR hour < 1 (or hour=0 always)
const NIGHT_SQL = `(
  EXTRACT(HOUR FROM cr."occurredAt" AT TIME ZONE 'UTC') > 16
  OR (EXTRACT(HOUR FROM cr."occurredAt" AT TIME ZONE 'UTC') = 16
      AND EXTRACT(MINUTE FROM cr."occurredAt" AT TIME ZONE 'UTC') >= 30)
  OR EXTRACT(HOUR FROM cr."occurredAt" AT TIME ZONE 'UTC') < 1
)`;

export async function topContacts(
  caseId: string,
  target: string,
  range?: { start?: Date; end?: Date },
): Promise<CdrPage<TopContactRow>> {
  const { clause: rangeClause, args: rangeArgs } = dateRangeClause(
    'cr."occurredAt"', range?.start, range?.end, 3,
  );

  const sql = `
    WITH pairs AS (
      SELECT
        CASE
          WHEN caller.number = $2 THEN callee.number
          ELSE caller.number
        END                               AS counterparty,
        COALESCE(cr."durationSeconds", 0) AS dur,
        cr."occurredAt",
        CASE WHEN ${NIGHT_SQL} THEN 1 ELSE 0 END AS is_night
      FROM call_record cr
      JOIN phone caller ON caller.id = cr."callerPhoneId"
      JOIN phone callee ON callee.id = cr."calleePhoneId"
      WHERE cr."caseId" = $1
        AND (caller.number = $2 OR callee.number = $2)
        ${rangeClause}
    )
    SELECT
      counterparty,
      COUNT(*)::int                           AS "callCount",
      SUM(dur)::int                           AS "totalDurationS",
      ROUND(
        CASE WHEN COUNT(*) = 0 THEN 0
             ELSE SUM(is_night)::numeric / COUNT(*) END, 4
      )::float                                AS "nightCallRatio",
      MIN("occurredAt")                       AS "firstCall",
      MAX("occurredAt")                       AS "lastCall"
    FROM pairs
    GROUP BY counterparty
    ORDER BY "callCount" DESC
    LIMIT 10001
  `;

  return cdrQuery<TopContactRow>(sql, [caseId, target, ...rangeArgs]);
}

export async function firstLastContact(
  caseId: string,
  target: string,
  counterparty: string,
): Promise<CdrPage<{ firstCall: string; lastCall: string; callCount: number }>> {
  const sql = `
    SELECT
      MIN(cr."occurredAt") AS "firstCall",
      MAX(cr."occurredAt") AS "lastCall",
      COUNT(*)::int        AS "callCount"
    FROM call_record cr
    JOIN phone caller ON caller.id = cr."callerPhoneId"
    JOIN phone callee ON callee.id = cr."calleePhoneId"
    WHERE cr."caseId" = $1
      AND (
        (caller.number = $2 AND callee.number = $3)
        OR (caller.number = $3 AND callee.number = $2)
      )
  `;
  return cdrQuery(sql, [caseId, target, counterparty]);
}
