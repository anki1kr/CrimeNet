import { previewImport, commitImport } from '../importers/import.service.js';
import { asyncHandler } from '../utils/async-handler.js';
import type { Request, Response } from 'express';
import { extname } from 'path';
import busboy from 'busboy';
import { getCaseById } from '../repositories/evidence-file.repository.js';
import { AppError } from '../types/app-error.js';
import { AppResponse } from '../types/app-response.js';
import { ingest } from '../evidence/evidence-intake.service.js';
import type { EvidenceSourceType } from '../generated/prisma/enums.js';
import { getPresignedDownloadUrl } from '../storage/object-store.js';
import prisma from '../lib/db.js';
import { resolveEvidenceAccess } from '../access/access-grant.service.js';
import type { Role } from '../auth/policy/types.js';

export async function uploadEvidenceCases(req: Request, res: Response): Promise<void> {
  const caseId = req.params.caseId as string;
  if (!caseId) {
    throw AppError.badRequest(400, 'caseId is required');
  }

  const evidenceCase = await getCaseById(caseId);
  if (!evidenceCase) {
    throw AppError.notFound(404, `Case "${caseId}" not found.`);
  }

  const bb = busboy({ headers: req.headers, limits: { files: 20 } });
  
  const results: any[] = [];
  const errors: any[] = [];

  const promises: Promise<void>[] = [];

  bb.on('file', (name, fileStream, info) => {
    const { filename, encoding, mimeType } = info;
    
    // We sniff the stream via ingest
    const promise = ingest({
      user: req.session?.user,
      caseId,
      stream: fileStream,
      fileName: filename,
      declaredMime: mimeType,
      origin: 'UPLOAD',
    }).then((evidence) => {
      results.push({
        fileName: filename,
        evidenceFileId: evidence.id,
        status: evidence.processingStatus,
      });
    }).catch((err) => {
      errors.push({
        fileName: filename,
        error: err.message
      });
      // Drain stream to avoid blocking
      fileStream.resume();
    });

    promises.push(promise);
  });

  bb.on('error', (err: any) => {
    // Handling error
    errors.push({ error: err.message });
  });

  const uploadPromise = new Promise<void>((resolve, reject) => {
    bb.on('finish', () => {
      Promise.allSettled(promises).then(() => resolve());
    });
  });

  req.pipe(bb);
  await uploadPromise;

  if (errors.length > 0 && results.length === 0) {
    throw AppError.badRequest(400, `Upload failed: ${errors.map(e => e.error).join(', ')}`);
  }

  AppResponse.accepted(res, 'Files received and queued for processing.', {
    results,
    errors: errors.length > 0 ? errors : undefined
  });
}

export async function getEvidenceCases(req: Request, res: Response): Promise<void> {
  const caseId = req.params.caseId as string;
  const items = await prisma.evidenceFile.findMany({
    where: { caseId },
    orderBy: { uploadedAt: 'desc' },
    take: 50
  });

  AppResponse.ok(res, 'Evidence retrieved', { items });
}

export async function getEvidenceDetails(req: Request, res: Response): Promise<void> {
  const id = req.params.id as string;
  const sessionUser = req.session?.user as Record<string, unknown>;
  const user = {
    id: sessionUser.id as string,
    role: sessionUser.role as Role,
    policeStationId: sessionUser.policeStationId as string | undefined,
  };

  await resolveEvidenceAccess(user, id, 'VIEW');

  const evidence = await prisma.evidenceFile.findUnique({
    where: { id },
    include: { artifacts: true }
  });

  if (!evidence) {
    throw AppError.notFound(404, 'Evidence not found');
  }

  AppResponse.ok(res, 'Evidence retrieved', { evidence });
}

export async function downloadEvidence(req: Request, res: Response): Promise<void> {
  const id = req.params.id as string;
  const sessionUser = req.session?.user as Record<string, unknown>;
  const user = {
    id: sessionUser.id as string,
    role: sessionUser.role as Role,
    policeStationId: sessionUser.policeStationId as string | undefined,
  };

  // X1 enforcement: resolveEvidenceAccess throws 403 if access is denied
  await resolveEvidenceAccess(user, id, 'DOWNLOAD');

  const evidence = await prisma.evidenceFile.findUnique({ where: { id } });
  if (!evidence) {
    throw AppError.notFound(404, 'Evidence not found');
  }

  const url = await getPresignedDownloadUrl(evidence.storageKey, 3600);
  AppResponse.ok(res, 'Download URL generated', { url });
}

export async function previewEvidence(req: Request, res: Response): Promise<void> {
  const id = req.params.id as string;
  const sessionUser = req.session?.user as Record<string, unknown>;
  const user = {
    id: sessionUser.id as string,
    role: sessionUser.role as Role,
    policeStationId: sessionUser.policeStationId as string | undefined,
  };

  // X1 enforcement: VIEW level
  await resolveEvidenceAccess(user, id, 'VIEW');

  const evidence = await prisma.evidenceFile.findUnique({ where: { id } });
  if (!evidence) {
    throw AppError.notFound(404, 'Evidence not found');
  }

  const url = await getPresignedDownloadUrl(evidence.storageKey, 900);
  AppResponse.ok(res, 'Preview URL generated', { url });
}

export async function verifyEvidence(req: Request, res: Response): Promise<void> {
  const id = req.params.id as string;
  const evidence = await prisma.evidenceFile.findUnique({
    where: { id }
  });

  if (!evidence) {
    throw AppError.notFound(404, 'Evidence not found');
  }

  AppResponse.ok(res, 'Verification triggered (placeholder)', { verified: true, originalHash: evidence.sha256Hash });
}

export async function reprocessEvidence(req: Request, res: Response): Promise<void> {
  const id = req.params.id as string;
  const evidence = await prisma.evidenceFile.findUnique({
    where: { id }
  });

  if (!evidence) throw AppError.notFound(404, 'Evidence not found');

  // We re-queue it by inserting into outbox
  await prisma.outboxEvent.create({
    data: {
      topic: 'evidence.received',
      payload: {
        evidenceFileId: evidence.id,
        caseId: evidence.caseId,
        storageKey: evidence.storageKey,
        mimeType: evidence.detectedMimeType,
        fileName: evidence.originalFileName,
        origin: evidence.origin
      }
    }
  });

  await prisma.evidenceFile.update({
    where: { id },
    data: { processingStatus: 'QUEUED' }
  });

  AppResponse.accepted(res, 'Evidence queued for reprocessing', { evidenceId: id });
}

export async function getEvidenceTimeline(req: Request, res: Response): Promise<void> {
  const id = req.params.id as string;
  const timeline = await prisma.evidenceStageLog.findMany({
    where: { evidenceFileId: id },
    orderBy: { startedAt: 'asc' }
  });

  AppResponse.ok(res, 'Evidence timeline retrieved', { timeline });
}

export const importPreviewController = asyncHandler(async (req: Request, res: Response) => {
  const id = req.params.id as string;
  const { mapping, profile } = req.body;
  if (!id) throw AppError.badRequest(400, 'id is required');
  const result = await previewImport(id, mapping, profile);
  AppResponse.ok(res, 'Success', result);
});

export const importCommitController = asyncHandler(async (req: Request, res: Response) => {
  const id = req.params.id as string;
  const { mapping, profileId, holderAccountId } = req.body;
  if (!id) throw AppError.badRequest(400, 'id is required');
  const requesterId = (req as any).user!.id;
  const result = await commitImport(id, mapping, profileId, requesterId, holderAccountId);
  AppResponse.ok(res, 'Success', result);
});
