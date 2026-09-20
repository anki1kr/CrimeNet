import { logger } from '../utils/logger.js';
/**
 * Inngest function definitions for CrimeNet.
 *
 * `processSource` — triggered by `source/created`.
 *
 * 4-step pipeline (R2 upload already done synchronously in the controller):
 *
 *   Step 1 │ chunk-source       │ Download from R2 → rawChunk → ParsedChunk[]
 *   Step 2 │ save-chunks-to-pg  │ Insert CaseNarrativeEmbedding rows (PG IDs = vector IDs)
 *   Step 3 │ embed-and-index    │ addDocumentsToNamespace → Pinecone (namespace: case:{caseId})
 *   Step 4 │ mark-synced        │ Stamp pineconeSyncedAt on PG rows
 *
 * Each step is individually retriable (Inngest default: 3 retries with
 * exponential backoff). If step 3 fails, steps 1 and 2 are NOT re-run.
 */

import { inngest } from './client.js';
import * as inngestEventTypes from './types.js';
import {
  chunkSourceFile,
  extractEntitiesFromChunks,
  saveChunksToPg,
  embedAndIndexChunks,
  markChunksSynced,
} from '../services/process-source.service.js';

import { resolveExtractedPersons } from '../services/entity-resolution.service.js';
import { downloadFromR2 } from '../lib/r2.js';

export const processSource = inngest.createFunction(
  {
    id: 'process-source',
    retries: 3,
    triggers: [{ event: inngestEventTypes.sourceCreated }],
  },
  async ({ event, step }) => {
    const {
      evidenceFileId,
      caseId,
      r2ObjectKey,
      mimeType,
      fileName,
    } = event.data;

    const prisma = (await import('../lib/db.js')).default;
    const evidenceFile = await prisma.evidenceFile.findUnique({
      where: { id: evidenceFileId },
      select: { sourceType: true }
    });

    if (evidenceFile?.sourceType === 'CDR') {
      const { importCdrFile } = await import('../services/cdr-import.service.js');
      
      const summary = await step.run('import-cdr', async () => {
        const buffer = await downloadFromR2(r2ObjectKey);
        return importCdrFile(buffer, caseId, evidenceFileId);
      });

      const ledgerTxId = await step.run('anchor-ledger', async () => {
        const { anchorEvidenceFile } = await import('../ledger/evidence-anchoring.service.js');
        const fileRecord = await prisma.evidenceFile.findUnique({
          where: { id: evidenceFileId },
          select: { sha256Hash: true }
        });
        if (!fileRecord?.sha256Hash) return null;
        return await anchorEvidenceFile(evidenceFileId, fileRecord.sha256Hash);
      });

      return {
        evidenceFileId,
        caseId,
        summary,
        ledgerTxId
      };
    } else if (evidenceFile?.sourceType === 'BANK_STATEMENT') {
      const { importTransactionFile } = await import('../services/transaction-import.service.js');
      
      const summary = await step.run('import-bank-statement', async () => {
        const buffer = await downloadFromR2(r2ObjectKey);
        return importTransactionFile(buffer, caseId, evidenceFileId);
      });

      const ledgerTxId = await step.run('anchor-ledger', async () => {
        const { anchorEvidenceFile } = await import('../ledger/evidence-anchoring.service.js');
        const fileRecord = await prisma.evidenceFile.findUnique({
          where: { id: evidenceFileId },
          select: { sha256Hash: true }
        });
        if (!fileRecord?.sha256Hash) return null;
        return await anchorEvidenceFile(evidenceFileId, fileRecord.sha256Hash);
      });

      return {
        evidenceFileId,
        caseId,
        summary,
        ledgerTxId
      };
    }

    // -------------------------------------------------------------------------
    // Step 1: Download from R2 and chunk
    // -------------------------------------------------------------------------
    const chunks = await step.run('chunk-source', () =>
      chunkSourceFile({ r2ObjectKey, fileName, mimeType, evidenceFileId }),
    );

    if (chunks.length === 0) {
      logger.warn(
        `[inngest/processSource] No chunks produced for evidenceFileId="${evidenceFileId}". ` +
        'The file may be blank or entirely image-based without detectable content.',
      );
      return { evidenceFileId, chunksProduced: 0 };
    }

    // -------------------------------------------------------------------------
    // Step 1.5: Extract entities and relations
    // -------------------------------------------------------------------------
    const chunksWithEntities = await step.run('extract-entities', () =>
      extractEntitiesFromChunks(chunks),
    );

    // -------------------------------------------------------------------------
    // Step 1.6: Resolve extracted entities
    // -------------------------------------------------------------------------
    await step.run('resolve-entities', async () => {
      // Gather all unique person names from narrative
      const allPersonNames = new Set<string>();
      
      // Keep track of structured entities per chunk so we can link them
      for (const c of chunksWithEntities) {
        // 1. Gather narrative person names
        const ents = c.metadata.extractedEntities || [];
        for (const e of ents) {
          if (e.label === 'person') {
            allPersonNames.add(e.text);
          }
        }
        
        // 2. Gather structured person names
        const rec = c.metadata.recognizedFields || {};
        if (rec.fullName) {
          allPersonNames.add(rec.fullName);
        }
      }

      // Resolve all persons across both unstructured and structured
      const resolvedPersons = await resolveExtractedPersons(Array.from(allPersonNames), caseId, evidenceFileId);

      // Now create phones/vehicles from structured fields and link to the person in that chunk
      const prisma = (await import('../lib/db.js')).default;
      const { SourceReliabilityTier } = await import('../generated/prisma/client.js');

      for (const c of chunksWithEntities) {
        const rec = c.metadata.recognizedFields || {};
        if (!rec.phoneNumber && !rec.vehicleRegistrationNumber) continue;

        let personId: string | undefined;
        if (rec.fullName) {
          const normName = rec.fullName.trim().toLowerCase();
          const p = resolvedPersons.find(rp => rp.fullName?.trim().toLowerCase() === normName);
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
            await prisma.ownership.create({
              data: {
                personId,
                assetType: 'PHONE',
                phoneId: phone.id,
                sourceEvidenceId: evidenceFileId,
                reliability: SourceReliabilityTier.HIGH,
                confidenceScore: 0.90
              }
            });
          }
        }

        if (rec.vehicleRegistrationNumber) {
          const vehicle = await prisma.vehicle.upsert({
            where: { plateNumber: rec.vehicleRegistrationNumber },
            update: {
              vehicleType: rec.vehicleType || undefined
            },
            create: {
              plateNumber: rec.vehicleRegistrationNumber,
              vehicleType: rec.vehicleType || null
            }
          });

          if (personId) {
            await prisma.ownership.create({
              data: {
                personId,
                assetType: 'VEHICLE',
                vehicleId: vehicle.id,
                sourceEvidenceId: evidenceFileId,
                reliability: SourceReliabilityTier.HIGH,
                confidenceScore: 0.90
              }
            });
          }
        }
      }
    });

    // -------------------------------------------------------------------------
    // Step 1.7: Extract and Embed Faces (if image has faces)
    // -------------------------------------------------------------------------
    if (mimeType.startsWith('image/')) {
      const hasFace = chunks.some(c => c.metadata.containsFace);
      if (hasFace) {
        await step.run('detect-and-embed-faces', async () => {
          const { processFaceEmbeddings } = await import('../services/face-processing.service.js');
          await processFaceEmbeddings(evidenceFileId, r2ObjectKey, event.data.policeStationId, fileName);
        });
      }
    }

    // -------------------------------------------------------------------------
    // Step 2: Persist chunks to Postgres
    // -------------------------------------------------------------------------
    const savedRows = await step.run('save-chunks-to-pg', () =>
      saveChunksToPg({ chunks: chunksWithEntities, caseId, evidenceFileId }),
    );

    // -------------------------------------------------------------------------
    // Step 3: Embed and index in Pinecone
    // -------------------------------------------------------------------------
    await step.run('embed-and-index', () =>
      embedAndIndexChunks({ chunks: chunksWithEntities, savedRows, caseId, evidenceFileId }),
    );

    // -------------------------------------------------------------------------
    // Step 4: Confirm sync in Postgres
    // -------------------------------------------------------------------------
    await step.run('mark-synced', () =>
      markChunksSynced(savedRows.map((r) => r.id)),
    );

    // -------------------------------------------------------------------------
    // Step 5: Anchor Evidence File to Ledger
    // -------------------------------------------------------------------------
    const ledgerTxId = await step.run('anchor-ledger', async () => {
      // Import here to avoid unneeded startup cost if skipped
      const { anchorEvidenceFile } = await import('../ledger/evidence-anchoring.service.js');
      const prisma = (await import('../lib/db.js')).default;
      
      const fileRecord = await prisma.evidenceFile.findUnique({
        where: { id: evidenceFileId },
        select: { sha256Hash: true }
      });
      
      if (!fileRecord?.sha256Hash) return null;
      return await anchorEvidenceFile(evidenceFileId, fileRecord.sha256Hash);
    });

    return {
      evidenceFileId,
      caseId,
      chunksProduced:  chunks.length,
      chunksIndexed:   savedRows.length,
      pineconeNamespace: `case:${caseId}`,
      ledgerTxId,
    };
  },
);

import { pineconeUpsert } from './pinecone-upsert.js';
import { zoneRiskRecompute } from './zone-risk-recompute.js';
import { auditThreatMonitor } from './audit-threat-monitor.js';
import { verifyAuditChain } from './audit-verify.js';

// All functions exported as an array for the Inngest serve handler.
export const functions = [
  processSource, 
  pineconeUpsert, 
  zoneRiskRecompute,
  auditThreatMonitor,
  verifyAuditChain
];
