import prisma from '../../lib/db.js';
import { resolveExtractedPersons } from '../../services/entity-resolution.service.js';
import { SourceReliabilityTier } from '../../generated/prisma/client.js';

export async function linkEntitiesStep(input: { evidenceFileId: string; caseId: string }) {
  const chunks = await prisma.caseNarrativeEmbedding.findMany({
    where: { evidenceFileId: input.evidenceFileId },
    orderBy: { chunkIndex: 'asc' }
  });

  const allPersonNames = new Set<string>();

  for (const c of chunks) {
    const ents = c.extractedEntities as any[] || [];
    for (const e of ents) {
      if (e.label === 'person') {
        allPersonNames.add(e.text);
      }
    }

    const rec = (c.recognizedFields as any) || {};
    if (rec.fullName) {
      allPersonNames.add(rec.fullName);
    }
  }

  if (allPersonNames.size === 0) return 0;

  const resolvedPersons = await resolveExtractedPersons(Array.from(allPersonNames), input.caseId, input.evidenceFileId);

  // Re-read EvidenceFile to get sourceType for confidence mapping
  const evidenceFile = await prisma.evidenceFile.findUnique({
    where: { id: input.evidenceFileId }
  });

  const sourceType = evidenceFile?.sourceType || 'SOCIAL_MEDIA';
  // Dynamic confidence derived from source type
  let derivedConfidence = 0.5; // UNVERIFIED baseline
  let reliability: SourceReliabilityTier = SourceReliabilityTier.UNVERIFIED;

  if (sourceType === 'FIR') {
    derivedConfidence = 0.5; // FIR is just a claim, needs corroboration
    reliability = SourceReliabilityTier.UNVERIFIED;
  } else if (sourceType === 'CDR' || sourceType === 'BANK_STATEMENT') {
    derivedConfidence = 0.95; // Factual records
    reliability = SourceReliabilityTier.HIGH;
  } else if (sourceType === 'CRIMINAL_DB') {
    derivedConfidence = 0.9;
    reliability = SourceReliabilityTier.HIGH;
  } else if (sourceType === 'SURVEILLANCE' || sourceType === 'PHOTO') {
    derivedConfidence = 0.8;
    reliability = SourceReliabilityTier.MEDIUM;
  }

  let linksCreated = 0;

  for (const c of chunks) {
    const rec = (c.recognizedFields as any) || {};
    if (!rec.phoneNumber && !rec.vehicleRegistrationNumber) continue;

    let personId: string | undefined;
    if (rec.fullName) {
      const normName = rec.fullName.trim().toLowerCase();
      const p = resolvedPersons.find((rp: any) => rp.fullName?.trim().toLowerCase() === normName);
      if (p) personId = p.id;
    }

    if (rec.phoneNumber) {
      const phone = await prisma.phone.upsert({
        where: { number: rec.phoneNumber },
        update: {
          imsi: rec.imsi || undefined,
          imei: rec.imei || undefined
        },
        create: {
          number: rec.phoneNumber,
          imsi: rec.imsi || null,
          imei: rec.imei || null
        }
      });

      if (personId) {
        const existing = await prisma.ownership.findFirst({
          where: {
            personId,
            assetType: 'PHONE',
            phoneId: phone.id
          }
        });
        
        if (!existing) {
          await prisma.ownership.create({
            data: {
              personId,
              assetType: 'PHONE',
              phoneId: phone.id,
              sourceEvidenceId: input.evidenceFileId,
              reliability,
              confidenceScore: derivedConfidence
            }
          });
        }
        linksCreated++;
      }
    }

    if (rec.vehicleRegistrationNumber) {
      const vehicle = await prisma.vehicle.upsert({
        where: { plateNumber: rec.vehicleRegistrationNumber },
        update: {},
        create: { plateNumber: rec.vehicleRegistrationNumber }
      });

      if (personId) {
        const existing = await prisma.ownership.findFirst({
          where: {
            personId,
            assetType: 'VEHICLE',
            vehicleId: vehicle.id
          }
        });

        if (!existing) {
          await prisma.ownership.create({
            data: {
              personId,
              assetType: 'VEHICLE',
              vehicleId: vehicle.id,
              sourceEvidenceId: input.evidenceFileId,
              reliability,
              confidenceScore: derivedConfidence
            }
          });
        }
        linksCreated++;
      }
    }
  }

  return linksCreated;
}
