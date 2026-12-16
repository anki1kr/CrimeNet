/**
 * What a user may see about people. Every row is tied to a case before it is returned;
 * anything that cannot be tied to a readable case is left out.
 */
import prisma from '../lib/db.js';

export type CaseScope = Record<string, unknown>;

export const REDACTED = '[REDACTED]';

/** The subset of `caseIds` that falls inside the user's case scope. */
export async function readableCaseIds(scope: CaseScope, caseIds: string[]): Promise<Set<string>> {
  if (caseIds.length === 0) return new Set();
  const rows = await prisma.case.findMany({
    where: { AND: [scope, { id: { in: [...new Set(caseIds)] } }] },
    select: { id: true },
  });
  return new Set(rows.map((row) => row.id));
}

/**
 * People carrying a sensitivity marking in ANY case (BNS s.72 / JJ Act s.74). Cases the user
 * cannot read count too: a protected identity is protected everywhere.
 */
export async function markedSensitive(personIds: string[]): Promise<Set<string>> {
  if (personIds.length === 0) return new Set();
  const rows = await prisma.personCase.findMany({
    where: { personId: { in: personIds }, sensitivity: { not: 'NONE' } },
    select: { personId: true },
  });
  return new Set(rows.map((row) => row.personId));
}
