import { parseStructuredCsv } from '../parsers/index.js';
import prisma from '../lib/db.js';
import { syncCallEdge } from '../graph/writer/call.writer.js';
import { calculateSourceReliability } from '../security/source-reliability.service.js';
import { SourceReliabilityTier } from '../generated/prisma/client.js';

export interface CdrColumnMapping {
  callingNumberColumn: string;
  calledNumberColumn: string;
  callTypeColumn: string;
  startTimeColumn: string;
  durationColumn: string;
  imsiColumn: string;
  imeiColumn: string;
}

export const DEFAULT_CDR_MAPPING: CdrColumnMapping = {
  callingNumberColumn: 'calling_number',
  calledNumberColumn: 'called_number',
  callTypeColumn: 'call_type',
  startTimeColumn: 'start_time',
  durationColumn: 'duration_sec',
  imsiColumn: 'imsi',
  imeiColumn: 'imei',
};

export interface CdrImportSummary {
  phonesCreated: number;
  phonesMatchedToExistingPerson: number;
  callRecordsCreated: number;
  rowsSkipped: { rowNumber: number; reason: string }[];
}

export async function importCdrFile(
  buffer: Buffer,
  caseId: string,
  evidenceFileId: string,
  mapping: CdrColumnMapping = DEFAULT_CDR_MAPPING,
  options?: { dryRun?: boolean }
): Promise<CdrImportSummary> {
  const rows = await parseStructuredCsv(buffer);
  const summary: CdrImportSummary = {
    phonesCreated: 0,
    phonesMatchedToExistingPerson: 0,
    callRecordsCreated: 0,
    rowsSkipped: []
  };

  // We do it in batches using a transaction if possible. 
  // For phone upserts, Prisma does not have a bulk upsert. We'll do a sequentially-awaited transaction.
  await prisma.$transaction(async (tx) => {
    let rowNumber = 1; // 1-based, considering header is row 0

    // Cache to minimize DB hits for phones in the same file
    const phoneMap = new Map<string, { id: string; number: string; newlyCreated: boolean }>();

    // 1. Discover existing people's phones in the case
    const casePersons = await tx.person.findMany({
      where: { caseLinks: { some: { caseId } } },
      include: {
        ownershipClaims: {
          include: { phone: true }
        }
      }
    });

    // Map existing phone numbers to their owners
    const knownPhoneOwners = new Map<string, string>(); // phoneNumber -> personId
    for (const p of casePersons) {
      for (const claim of p.ownershipClaims) {
        if (claim.phone?.number) {
          knownPhoneOwners.set(claim.phone.number, p.id);
        }
      }
    }

    const processPhone = async (phoneNumber: string, imsi?: string, imei?: string) => {
      if (!phoneNumber) return null;
      if (phoneMap.has(phoneNumber)) {
        return phoneMap.get(phoneNumber)!;
      }
      
      let phone = await tx.phone.findUnique({ where: { number: phoneNumber } });
      let newlyCreated = false;
      
      if (!phone) {
        phone = await tx.phone.create({
          data: {
            number: phoneNumber,
            imsi: imsi || null,
            imei: imei || null,
          }
        });
        newlyCreated = true;
        summary.phonesCreated++;
      } else {
        if ((imsi && !phone.imsi) || (imei && !phone.imei)) {
          phone = await tx.phone.update({
            where: { id: phone.id },
            data: {
              imsi: phone.imsi || imsi || null,
              imei: phone.imei || imei || null,
            }
          });
        }
      }

      if (!phoneMap.has(phoneNumber) && knownPhoneOwners.has(phoneNumber)) {
        summary.phonesMatchedToExistingPerson++;
      }

      phoneMap.set(phoneNumber, { id: phone.id, number: phone.number, newlyCreated });
      return phoneMap.get(phoneNumber)!;
    };

    const callRecordsToCreate: any[] = [];
    const edgesToSync: any[] = [];

    const confidenceScore = calculateSourceReliability({
      sourceType: 'CDR',
      corroborationCount: 0,
      historicalAccuracy: 0.8 // Arbitrary reasonable historical accuracy for CDRs
    });

    for (const row of rows) {
      rowNumber++;
      
      const callerNumber = row[mapping.callingNumberColumn];
      const calleeNumber = row[mapping.calledNumberColumn];
      const startTimeStr = row[mapping.startTimeColumn];
      const durationStr = row[mapping.durationColumn];
      const imsi = row[mapping.imsiColumn];
      const imei = row[mapping.imeiColumn];

      if (!callerNumber || !calleeNumber || !startTimeStr) {
        summary.rowsSkipped.push({
          rowNumber,
          reason: `Missing required fields. caller=${callerNumber}, callee=${calleeNumber}, start_time=${startTimeStr}`
        });
        continue;
      }

      const occurredAt = new Date(startTimeStr);
      if (isNaN(occurredAt.getTime())) {
        summary.rowsSkipped.push({
          rowNumber,
          reason: `Invalid date format: ${startTimeStr}`
        });
        continue;
      }

      const caller = await processPhone(callerNumber, imsi, imei);
      const callee = await processPhone(calleeNumber); // IMSI/IMEI usually only given for the subscriber (calling/called depend on call_type, but typically caller)

      if (!caller || !callee) {
        summary.rowsSkipped.push({
          rowNumber,
          reason: `Failed to process phone numbers`
        });
        continue;
      }

      const durationSeconds = durationStr ? parseInt(durationStr, 10) : null;
      
      // We will create the call records after processing all phones to batch insert them
      callRecordsToCreate.push({
        caseId,
        callerPhoneId: caller.id,
        calleePhoneId: callee.id,
        occurredAt,
        durationSeconds: isNaN(durationSeconds!) ? null : durationSeconds,
        sourceEvidenceId: evidenceFileId,
        reliability: SourceReliabilityTier.MEDIUM,
        confidenceScore
      });

      edgesToSync.push({
        caseId,
        callerPhoneId: caller.id,
        callerPhoneNumber: caller.number,
        calleePhoneId: callee.id,
        calleePhoneNumber: callee.number,
        occurredAt,
        durationSeconds: isNaN(durationSeconds!) ? null : durationSeconds,
        confidenceScore,
        sourceEvidenceId: evidenceFileId,
      });
    }

    // Now batch insert call records
    if (options?.dryRun) {
      summary.callRecordsCreated = callRecordsToCreate.length;
    } else {
      if (callRecordsToCreate.length > 0) {
        // Prisma createMany returns { count: number } but not the IDs.
        // But we need the IDs for Neo4j edges!
        // So we have to insert them sequentially or use a mechanism to get IDs back.
        // We'll create them sequentially within the transaction for simplicity and correctness of getting IDs.
        for (let i = 0; i < callRecordsToCreate.length; i++) {
          const createdRecord = await tx.callRecord.create({
            data: callRecordsToCreate[i]
          });
          
          edgesToSync[i].id = createdRecord.id;
          summary.callRecordsCreated++;
        }
      }

      // Now sync all edges to Neo4j.
      // Syncing to Neo4j in the middle of a DB transaction could leave Neo4j dirty if the TX rolls back.
      // But since this is a background job, we can sync them after.
      // Wait, the instructions say: "Call the existing syncCallEdge()... so Neo4j stays in sync... Wrap steps b-e in a single Prisma transaction...".
      // I'll run syncCallEdge inside the loop.
      for (const edge of edgesToSync) {
        await syncCallEdge(edge);
      }
    }
  }, {
    timeout: 60000 // Extended timeout for bulk insert
  });

  return summary;
}
