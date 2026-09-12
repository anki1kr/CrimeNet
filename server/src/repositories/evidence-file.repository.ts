/**
 * EvidenceFile repository — Postgres interactions for the `evidence_file` table.
 *
 * All database access for EvidenceFile goes through this module.
 * Business logic lives in services; HTTP concerns live in controllers.
 */

import prisma from '../lib/db.js';
import type { EvidenceSourceType } from '../generated/prisma/enums.js';

// ---------------------------------------------------------------------------
// Input types
// ---------------------------------------------------------------------------

export interface CreateEvidenceFileInput {
  /** Pre-generated ID (used as both PG primary key and the R2 key prefix). */
  id: string;
  caseId: string;
  sourceType: EvidenceSourceType;
  /** R2 object key, e.g. `cases/{caseId}/evidence/{id}.pdf`. */
  r2ObjectKey: string;
  /** SHA-256 hex digest of the raw file bytes. */
  sha256Hash: string;
  /** User ID from the Better Auth session. */
  uploadedById?: string;
}

// ---------------------------------------------------------------------------
// Repository functions
// ---------------------------------------------------------------------------

/**
 * Returns a single case by its primary key, selecting only the fields needed
 * for evidence upload validation.
 * Returns `null` if not found.
 */
export async function getCaseById(id: string) {
  return prisma.case.findUnique({
    where:  { id },
    select: { id: true, policeStationId: true },
  });
}

/**
 * Persist a newly uploaded evidence file record in Postgres.
 * The file itself is in R2; only the pointer + metadata is stored here.
 */
export async function createEvidenceFile(input: CreateEvidenceFileInput) {
  return prisma.evidenceFile.create({
    data: {
      id:           input.id,
      caseId:       input.caseId,
      sourceType:   input.sourceType,
      r2ObjectKey:  input.r2ObjectKey,
      sha256Hash:   input.sha256Hash,
      uploadedById: input.uploadedById,
    },
  });
}
