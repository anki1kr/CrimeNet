/** Walks the whole audit log in batches and remembers the last result of this process. */
import prisma from '../lib/db.js';
import { checkRows, GENESIS, type ChainFailure, type ChainRow } from './audit-chain.js';

const BATCH = 1000;
const MAX_REPORTED = 50;

export interface ChainCheck {
  status: 'valid' | 'invalid' | 'empty';
  checkedCount: number;
  invalidCount: number;
  failures: ChainFailure[];
  checkedAt: string;
}

let last: ChainCheck | null = null;

export const lastChainCheck = (): ChainCheck | null => last;

export async function verifyAuditLog(): Promise<ChainCheck> {
  let previous = GENESIS;
  let after: bigint | undefined;
  let checkedCount = 0;
  let invalidCount = 0;
  const failures: ChainFailure[] = [];

  for (;;) {
    const rows = await prisma.auditLog.findMany({
      where: after === undefined ? {} : { seq: { gt: after } },
      orderBy: { seq: 'asc' },
      take: BATCH,
    });
    if (rows.length === 0) break;
    const result = checkRows(rows as unknown as ChainRow[], previous);
    previous = result.head;
    checkedCount += rows.length;
    invalidCount += result.failures.length;
    failures.push(...result.failures.slice(0, MAX_REPORTED - failures.length));
    after = rows[rows.length - 1]!.seq;
    if (rows.length < BATCH) break;
  }

  last = {
    status: checkedCount === 0 ? 'empty' : invalidCount === 0 ? 'valid' : 'invalid',
    checkedCount,
    invalidCount,
    failures,
    checkedAt: new Date().toISOString(),
  };
  return last;
}
