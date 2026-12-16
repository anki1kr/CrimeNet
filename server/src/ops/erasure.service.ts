import prisma from '../lib/db.js';
import { AppError } from '../types/app-error.js';
import { ErasureStatus } from '../generated/prisma/client.js';
import { deleteCaseVectors } from '../vector/vector-deletion.service.js';
import { env } from '../env.js';
import neo4jDriver from '../graph/neo4j.client.js';
import { clearCaseEdges } from '../graph/graph-projector.service.js';
import { S3Client, DeleteObjectsCommand, ListObjectVersionsCommand } from '@aws-sdk/client-s3';
import { anchorOnLedger, type AnchorPayload } from '../ledger/ledger-client.service.js';
import { audit } from '../audit/audit.service.js';
import { logger } from '../utils/logger.js';
import { requireCaseAccess } from '../auth/case-access.service.js';
import type { SessionUser } from '../auth/session-user.js';
import type { Role } from '../auth/policy/types.js';
import * as crypto from 'crypto';

const s3 = new S3Client({
  region: env.S3_REGION,
  endpoint: env.S3_ENDPOINT,
  credentials: {
    accessKeyId: env.S3_ACCESS_KEY_ID,
    secretAccessKey: env.S3_SECRET_ACCESS_KEY,
  },
  forcePathStyle: env.S3_FORCE_PATH_STYLE,
});

export async function requestErasure(caseId: string, requesterId: string, reason: string) {
  return await prisma.erasureRequest.create({
    data: {
      caseId,
      requesterId,
      reason,
      status: ErasureStatus.PENDING,
    }
  });
}

/** A supervisor who answers for the case, and an administrator. */
export async function approveErasure(requestId: string, approver: SessionUser) {
  const column = approver.role === 'SUPERVISOR' ? 'supervisorId' : approver.role === 'ADMIN' ? 'adminId' : null;
  if (!column) throw AppError.forbidden(403, 'Only SUPERVISOR and ADMIN can approve erasures');

  const req = await prisma.erasureRequest.findUniqueOrThrow({ where: { id: requestId } });
  if (column === 'supervisorId') {
    await requireCaseAccess({ ...approver, role: approver.role as Role }, req.caseId, 'approve');
  }
  if (req.status === ErasureStatus.COMPLETED || req.status === ErasureStatus.REJECTED) {
    throw AppError.badRequest(400, `Erasure request is already ${req.status}`);
  }
  if ((column === 'supervisorId' ? req.adminId : req.supervisorId) === approver.id) {
    throw AppError.forbidden(403, 'The two approvals must come from different people');
  }

  // The row as written shows the other approval, even one given at the same moment.
  const written = await prisma.erasureRequest.update({ where: { id: requestId }, data: { [column]: approver.id } });
  const full = !!written.supervisorId && !!written.adminId;
  await prisma.erasureRequest.updateMany({
    // A late first approval must not take a fully approved request back a step.
    where: full ? { id: requestId } : { id: requestId, status: ErasureStatus.PENDING },
    data: { status: full ? ErasureStatus.APPROVED_FULL : ErasureStatus.APPROVED_PARTIAL },
  });

  await audit.record({
    action: 'WRITE',
    actorType: 'USER',
    outcome: 'SUCCESS',
    userId: approver.id,
    caseId: req.caseId,
    resourceType: 'erasure_request',
    resourceId: requestId,
    metadata: { step: 'approval', as: approver.role },
  });
  return prisma.erasureRequest.findUniqueOrThrow({ where: { id: requestId } });
}

export async function executeErasure(requestId: string) {
  const req = await prisma.erasureRequest.findUniqueOrThrow({ where: { id: requestId } });
  
  if (req.status !== ErasureStatus.APPROVED_FULL) {
    throw AppError.badRequest(400, 'Erasure request is not fully approved');
  }

  try {
    const caseId = req.caseId;

    // 2. Object store (Evidence files)
    const evidences = await prisma.evidenceFile.findMany({ where: { caseId }, select: { storageKey: true } });
    for (const ev of evidences) {
      if (ev.storageKey) {
        // Delete all versions
        const versions = await s3.send(new ListObjectVersionsCommand({ Bucket: env.S3_BUCKET, Prefix: ev.storageKey }));
        const objectsToDelete = [];
        if (versions.Versions) objectsToDelete.push(...versions.Versions.map(v => ({ Key: v.Key, VersionId: v.VersionId })));
        if (versions.DeleteMarkers) objectsToDelete.push(...versions.DeleteMarkers.map(v => ({ Key: v.Key, VersionId: v.VersionId })));
        
        if (objectsToDelete.length > 0) {
          await s3.send(new DeleteObjectsCommand({
            Bucket: env.S3_BUCKET,
            Delete: { Objects: objectsToDelete }
          }));
        }
      }
    }

    // 3. Graph (Neo4j)
    await clearCaseEdges(caseId);
    const session = neo4jDriver.session();
    try {
      await session.run(`MATCH (n) WHERE n.caseId = $caseId DETACH DELETE n`, { caseId });
    } finally {
      await session.close();
    }

    // 4. Vectors (Narrative & Faces)
    await deleteCaseVectors(caseId);

    // 5. Postgres Tombstones
    // Generate a hash for the certificate
    const certHash = crypto.createHash('sha256').update(`${caseId}-${Date.now()}`).digest('hex');

    await prisma.$transaction(async (tx) => {
      // Tombstone evidence
      await tx.evidenceFile.updateMany({
        where: { caseId },
        data: {
          originalFileName: '[ERASED]',
          declaredMimeType: 'application/octet-stream',
          detectedMimeType: 'application/octet-stream',
          storageKey: `erased-${certHash}`,
          sha256Hash: certHash,
          sha512Hash: certHash
        }
      });

      // Tombstone case
      await tx.case.update({
        where: { id: caseId },
        data: {
          firNumber: '[ERASED]',
          narrative: `[COURT ORDERED ERASURE CERTIFICATE: ${certHash}]`,
          status: 'ARCHIVED',
        }
      });
      
      // Delete people links
      await tx.personCase.deleteMany({ where: { caseId } });

      await tx.erasureRequest.update({
        where: { id: requestId },
        data: { status: ErasureStatus.COMPLETED }
      });
    });

    // 6. Anchor certificate on ledger
    const ledgerPayload: AnchorPayload = { 
      type: 'COURT_ERASURE', 
      resourceType: 'case',
      resourceId: caseId,
      payloadHash: certHash 
    };
    await anchorOnLedger(ledgerPayload).catch(err => logger.error(`Failed to anchor erasure cert: ${err}`));

    // 7. Audit log (keeps the hash)
    await audit.record({
      action: 'ERASE',
      actorType: 'USER',
      outcome: 'SUCCESS',
      userId: req.requesterId,
      caseId: caseId,
      resourceType: 'case',
      resourceId: caseId,
      metadata: {
        certificateHash: certHash,
        reason: req.reason,
        approvers: [req.supervisorId, req.adminId]
      }
    });

    return { success: true, certHash };
  } catch (err: any) {
    await prisma.erasureRequest.update({
      where: { id: requestId },
      data: { status: ErasureStatus.FAILED }
    });
    throw err;
  }
}
