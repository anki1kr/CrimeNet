// Bulk DB writer for normalised CDR and bank transaction rows.
// Uses createMany({skipDuplicates: true}) in 5k batches.
// Graph projection goes through the outbox (never direct Neo4j writes).
import prisma from '../lib/db.js';
import type { NormalisedCdrRow, NormalisedTxRow, RowError } from './types.js';
import { SourceReliabilityTier } from '../generated/prisma/client.js';
import Decimal from 'decimal.js';

const BATCH_SIZE = 5000;

export interface WriteResult {
  inserted: number;
  skipped: number;
  errors: RowError[];
}

// Upsert a Phone row and update PhoneDeviceHistory.
async function upsertPhone(
  number: string,
  imei: string | null,
  imsi: string | null,
  seenAt: Date,
  sourceId: string,
): Promise<string> {
  const phone = await prisma.phone.upsert({
    where: { number },
    create: { number },
    update: {},
    select: { id: true },
  });

  if (imei) {
    await prisma.phoneDeviceHistory.upsert({
      where: { phoneId_imei: { phoneId: phone.id, imei } },
      create: {
        phoneId: phone.id,
        imei,
        imsi: imsi ?? undefined,
        firstSeen: seenAt,
        lastSeen: seenAt,
        source: sourceId,
      },
      update: { lastSeen: seenAt, imsi: imsi ?? undefined },
    });
  }

  return phone.id;
}

export async function writeCdrBatch(
  rows: NormalisedCdrRow[],
  caseId: string,
  evidenceFileId: string,
): Promise<WriteResult> {
  const result: WriteResult = { inserted: 0, skipped: 0, errors: [] };
  if (rows.length === 0) return result;

  // Pre-upsert all unique phones
  const phoneMap = new Map<string, string>(); // E.164 -> id
  const phoneNumbers = new Set<string>();
  for (const row of rows) {
    phoneNumbers.add(row.aParty);
    phoneNumbers.add(row.bParty);
  }
  for (const number of phoneNumbers) {
    if (number.startsWith('SENDER:')) {
      // SMS alphanumeric senders stored as-is
      const ph = await prisma.phone.upsert({
        where: { number },
        create: { number },
        update: {},
        select: { id: true },
      });
      phoneMap.set(number, ph.id);
    }
  }

  // Target subscriber phones need IMEI/IMSI history
  for (const row of rows) {
    if (!phoneMap.has(row.aParty)) {
      const isTarget = row.targetMsisdn === row.aParty;
      const id = await upsertPhone(
        row.aParty,
        isTarget ? row.imei : null,
        isTarget ? row.imsi : null,
        row.occurredAtUtc,
        evidenceFileId,
      );
      phoneMap.set(row.aParty, id);
    }
    if (!phoneMap.has(row.bParty)) {
      const isTarget = row.targetMsisdn === row.bParty;
      const id = await upsertPhone(
        row.bParty,
        isTarget ? row.imei : null,
        isTarget ? row.imsi : null,
        row.occurredAtUtc,
        evidenceFileId,
      );
      phoneMap.set(row.bParty, id);
    }
  }

  // Batch insert call records
  for (let i = 0; i < rows.length; i += BATCH_SIZE) {
    const batch = rows.slice(i, i + BATCH_SIZE);
    const data = batch.map((row) => ({
      caseId,
      callerPhoneId: phoneMap.get(row.aParty)!,
      calleePhoneId: phoneMap.get(row.bParty)!,
      callType: row.callType,
      direction: row.direction,
      targetMsisdn: row.targetMsisdn,
      imei: row.imei ?? undefined,
      imsi: row.imsi ?? undefined,
      firstCellId: row.firstCellId ?? undefined,
      lastCellId: row.lastCellId ?? undefined,
      lac: row.lac ?? undefined,
      roamingCircle: row.roamingCircle ?? undefined,
      rawRowHash: row.rawRowHash,
      occurredAt: row.occurredAtUtc,
      durationSeconds: row.durationSeconds ?? undefined,
      sourceEvidenceId: evidenceFileId,
      reliability: SourceReliabilityTier.HIGH,
      confidenceScore: 0.95,
    }));

    const { count } = await prisma.callRecord.createMany({ data, skipDuplicates: true });
    result.inserted += count;
    result.skipped += batch.length - count;
  }

  return result;
}

export async function writeTxBatch(
  rows: NormalisedTxRow[],
  accountId: string,
  caseId: string,
  evidenceFileId: string,
): Promise<WriteResult> {
  const result: WriteResult = { inserted: 0, skipped: 0, errors: [] };
  if (rows.length === 0) return result;

  for (let i = 0; i < rows.length; i += BATCH_SIZE) {
    const batch = rows.slice(i, i + BATCH_SIZE);
    const data = batch.map((row) => ({
      caseId,
      fromAccountId: row.direction === 'DEBIT' ? accountId : undefined,
      toAccountId: row.direction === 'CREDIT' ? accountId : undefined,
      amount: new Decimal(row.amount.toString()),
      mode: row.mode,
      direction: row.direction,
      referenceNo: row.referenceNo ?? undefined,
      narration: row.narration ?? undefined,
      balanceAfter: row.balanceAfter ? new Decimal(row.balanceAfter.toString()) : undefined,
      counterpartyRaw: row.counterpartyRaw ?? undefined,
      rawRowHash: row.rawRowHash,
      occurredAt: row.occurredAtUtc,
      sourceEvidenceId: evidenceFileId,
      reliability: SourceReliabilityTier.HIGH,
      confidenceScore: 0.95,
    }));

    const { count } = await prisma.transaction.createMany({ data, skipDuplicates: true });
    result.inserted += count;
    result.skipped += batch.length - count;
  }

  return result;
}
