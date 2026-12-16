/** The phone numbers that appear in one case's call records, busiest first. */
import { cdrQuery } from './cdr.db.js';
import type { CdrPage } from './cdr.db.js';
import type { CaseNumberRow } from './cdr.schemas.js';

export async function caseNumbers(caseId: string): Promise<CdrPage<CaseNumberRow>> {
  const sql = `
    SELECT ph.number, COUNT(*)::int AS "callCount"
    FROM call_record cr
    JOIN phone ph ON ph.id IN (cr."callerPhoneId", cr."calleePhoneId")
    WHERE cr."caseId" = $1
    GROUP BY ph.number
    ORDER BY "callCount" DESC, ph.number
    LIMIT 10001
  `;
  return cdrQuery<CaseNumberRow>(sql, [caseId]);
}
