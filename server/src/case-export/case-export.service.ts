import prisma from '../lib/db.js';
import type { Prisma } from '../generated/prisma/client.js';

export async function createCaseExport(
  caseId: string,
  userId: string,
  filters?: Record<string, any>
) {
  // Simulates export logic (gathering docs, preparing a bundle, etc.)
  // For now, it just creates the record. ledgerTxId remains null pending blockchain ledger module.
  const record = await prisma.caseExport.create({
    data: {
      caseId,
      exportedById: userId,
      filters: filters as Prisma.InputJsonValue | undefined,
    },
  });
  
  return record;
}
