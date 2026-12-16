/** The phones, accounts and vehicles that this case's own records mention. */
import prisma from '../lib/db.js';

export interface CaseAsset {
  id: string;
  type: 'Phone' | 'BankAccount' | 'Vehicle';
  label: string;
}

export const plain = (value: string) => value.replace(/[^\p{L}\p{N}]/gu, '').toLowerCase();

export async function caseAssets(caseId: string): Promise<CaseAsset[]> {
  const [phones, accounts, read] = await Promise.all([
    prisma.phone.findMany({
      where: { OR: [{ callsAsCaller: { some: { caseId } } }, { callsAsCallee: { some: { caseId } } }] },
      select: { id: true, number: true },
    }),
    prisma.bankAccount.findMany({
      where: { OR: [{ transactionsSent: { some: { caseId } } }, { transactionsReceived: { some: { caseId } } }] },
      select: { id: true, accountNumber: true },
    }),
    prisma.extractedEntity.findMany({
      where: { label: 'vehicle', evidenceFile: { caseId } },
      select: { text: true },
    }),
  ]);

  // A vehicle is on the case when one of its files carries the plate.
  const plates = new Set(read.map((entity) => plain(entity.text)));
  const vehicles = plates.size
    ? (await prisma.vehicle.findMany({ select: { id: true, plateNumber: true } })).filter((v) => plates.has(plain(v.plateNumber)))
    : [];

  return [
    ...phones.map((p) => ({ id: p.id, type: 'Phone' as const, label: p.number })),
    ...accounts.map((a) => ({ id: a.id, type: 'BankAccount' as const, label: a.accountNumber })),
    ...vehicles.map((v) => ({ id: v.id, type: 'Vehicle' as const, label: v.plateNumber })),
  ];
}
