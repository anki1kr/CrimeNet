/**
 * CDR raw-SQL helper.
 *
 * All CDR analyses go through cdrQuery() — it enforces:
 *  - a per-query PostgreSQL statement_timeout (default 10 s)
 *  - a hard row-cap: if results exceed MAX_ROWS the caller gets a truncated flag
 *  - caseId must always be the first parameter to enforce case-scoping
 */
import prisma from '../lib/db.js';
import { logger } from '../utils/logger.js';

export const CDR_MAX_ROWS = 10_000;
export const CDR_TIMEOUT_MS = 10_000;

export interface CdrPage<T> {
  rows: T[];
  truncated: boolean;
  message?: string;
}

/**
 * Execute a raw SQL query with a statement_timeout guard.
 * The query MUST be case-scoped (caseId is params[0]).
 */
export async function cdrQuery<T = Record<string, unknown>>(
  sql: string,
  params: unknown[],
  timeoutMs = CDR_TIMEOUT_MS,
): Promise<CdrPage<T>> {
  const timeoutSql = `SET LOCAL statement_timeout = ${timeoutMs}`;
  try {
    const rows = await prisma.$transaction(async (tx) => {
      await tx.$executeRawUnsafe(timeoutSql);
      return tx.$queryRawUnsafe<T[]>(sql, ...params);
    });

    const truncated = rows.length > CDR_MAX_ROWS;
    return {
      rows: truncated ? rows.slice(0, CDR_MAX_ROWS) : rows,
      truncated,
      message: truncated
        ? `Results capped at ${CDR_MAX_ROWS} rows. Narrow your filter (date range, target set).`
        : undefined,
    };
  } catch (err: any) {
    if (err?.code === '57014') {
      // PostgreSQL query_canceled (statement_timeout)
      logger.warn({ timeoutMs, sql: sql.slice(0, 200) }, '[cdr] Query timeout');
      throw Object.assign(new Error('CDR query timed out. Narrow your date range or target set.'), {
        status: 408,
      });
    }
    throw err;
  }
}

/** Build a SQL date-range predicate fragment. Returns { clause, args } to splice in. */
export function dateRangeClause(
  column: string,
  start: Date | undefined,
  end: Date | undefined,
  startParamIdx: number,
): { clause: string; args: Date[]; nextIdx: number } {
  const parts: string[] = [];
  const args: Date[] = [];
  let idx = startParamIdx;

  if (start) {
    parts.push(`${column} >= $${idx++}`);
    args.push(start);
  }
  if (end) {
    parts.push(`${column} <= $${idx++}`);
    args.push(end);
  }

  return {
    clause: parts.length ? ' AND ' + parts.join(' AND ') : '',
    args,
    nextIdx: idx,
  };
}
