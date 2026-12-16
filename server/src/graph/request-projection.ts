import prisma from '../lib/db.js';
import type { Prisma } from '../generated/prisma/client.js';

/**
 * Asks for the graphs of these cases to be rebuilt from the database. Call it after any change
 * to people, calls, transfers or ties. Pass the transaction that made the change, when there is
 * one, so the change and the request are saved together.
 */
export async function requestGraphProjection(
  caseIds: string[],
  db: Pick<Prisma.TransactionClient, 'outboxEvent'> = prisma,
): Promise<void> {
  for (const caseId of new Set(caseIds)) {
    await db.outboxEvent.create({ data: { topic: 'graph.project', payload: { caseId } } });
  }
}

/** Asks for call records to be matched to the towers on record; every case when none is named. */
export async function requestTowerResolve(caseId?: string): Promise<void> {
  await prisma.outboxEvent.create({ data: { topic: 'cdr.towers.resolve', payload: caseId ? { caseId } : {} } });
}
