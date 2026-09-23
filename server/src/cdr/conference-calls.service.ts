/**
 * conferenceCalls — detect when a target calls ≥ 2 different numbers
 * within `overlapSeconds` of each other (proxy for conference / coordination).
 *
 * Uses a SQL self-join on time proximity, case-scoped.
 */
import { cdrQuery, dateRangeClause } from './cdr.db.js';
import type { CdrPage } from './cdr.db.js';
import type { ConferenceCallGroup } from './cdr.schemas.js';

export async function conferenceCalls(
  caseId: string,
  overlapSeconds: number = 60,
  range?: { start?: Date; end?: Date },
): Promise<CdrPage<ConferenceCallGroup>> {
  const { clause: rangeClause, args: rangeArgs } = dateRangeClause(
    'a."occurredAt"', range?.start, range?.end, 3,
  );

  const sql = `
    WITH call_pairs AS (
      SELECT
        a."callerPhoneId"  AS actor_id,
        caller.number       AS actor,
        callee_a.number     AS contact_a,
        callee_b.number     AS contact_b,
        a."occurredAt"      AS time_a,
        b."occurredAt"      AS time_b,
        LEAST(a."occurredAt", b."occurredAt") AS anchor_time
      FROM call_record a
      JOIN call_record b
        ON a."caseId" = b."caseId"
        AND a."callerPhoneId" = b."callerPhoneId"
        AND a.id < b.id
        AND ABS(EXTRACT(EPOCH FROM (a."occurredAt" - b."occurredAt"))) <= $2
        AND a."calleePhoneId" <> b."calleePhoneId"
      JOIN phone caller   ON caller.id  = a."callerPhoneId"
      JOIN phone callee_a ON callee_a.id = a."calleePhoneId"
      JOIN phone callee_b ON callee_b.id = b."calleePhoneId"
      WHERE a."caseId" = $1
        ${rangeClause}
    )
    SELECT
      actor,
      anchor_time           AS "anchorTime",
      ARRAY[contact_a, contact_b] AS "numbers",
      2                     AS "callCount"
    FROM call_pairs
    ORDER BY anchor_time DESC
    LIMIT 10001
  `;

  return cdrQuery<ConferenceCallGroup>(sql, [caseId, overlapSeconds, ...rangeArgs]);
}
