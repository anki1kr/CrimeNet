import { logger } from '../utils/logger.js';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { audit } from '../audit/audit.service.js';
import { Role } from '../auth/policy/types.js';
import { detectAndEmbed } from '../face-recognition/face-service.client.js';
import { matchFace } from '../face-recognition/face-match.service.js';
import { AppResponse } from '../types/app-response.js';
import { AppError } from '../types/app-error.js';
import prisma from '../lib/db.js';
import { syncPersonNode } from '../graph/writer/person.writer.js';

export async function confirmFaceMatch(req: Request, res: Response): Promise<void> {
  const id = req.params.id as string;
  const sessionUser = (req as any).session?.user as Record<string, unknown> | undefined;
  const policeStationId = sessionUser?.['policeStationId'] as string | undefined;
  const role = sessionUser?.['role'] as string;

  const face = await prisma.faceEmbedding.findUnique({
    where: { id },
    include: { person: true, evidenceFile: { include: { case: true } } },
  });

  if (!face) {
    throw AppError.notFound(404, 'Face match not found');
  }

  if (role === 'INSPECTOR' && face.policeStationId !== policeStationId) {
    throw AppError.forbidden(403, 'Cannot confirm face match outside your station');
  }

  if (face.status !== 'PENDING') {
    throw AppError.badRequest(400, `Face match is already ${face.status}`);
  }

  // Conflict handling logic (to be rendered by frontend): 
  // If the face's candidate Person has a different name than the one inferred from this FIR.
  // We just mark it CONFIRMED in DB here. The frontend handles side-by-side rendering before calling confirm if it wants.
  
  await prisma.faceEmbedding.update({
    where: { id },
    data: {
      status: 'CONFIRMED',
      identitySource: 'CONFIRMED'
    }
  });

  // Fire-and-forget: sync the linked Person node into Neo4j
  if (face.personId) {
    void (async () => {
      const person = await prisma.person.findUnique({ where: { id: face.personId! } });
      if (person) {
        await syncPersonNode({
          id: person.id,
          fullName: person.fullName,
          aliases: person.aliases,
          status: person.status,
          updatedAt: person.updatedAt,
        }).catch((err) => logger.error(err, '[graph] syncPersonNode failed after face confirm'));
      }
    })();
  }

  AppResponse.ok(res, 'Face match confirmed.', { success: true });
}

export async function rejectFaceMatch(req: Request, res: Response): Promise<void> {
  const id = req.params.id as string;
  const sessionUser = (req as any).session?.user as Record<string, unknown> | undefined;
  const policeStationId = sessionUser?.['policeStationId'] as string | undefined;
  const role = sessionUser?.['role'] as string;

  const face = await prisma.faceEmbedding.findUnique({
    where: { id },
  });

  if (!face) {
    throw AppError.notFound(404, 'Face match not found');
  }

  if (role === 'INSPECTOR' && face.policeStationId !== policeStationId) {
    throw AppError.forbidden(403, 'Cannot reject face match outside your station');
  }

  if (face.status !== 'PENDING') {
    throw AppError.badRequest(400, `Face match is already ${face.status}`);
  }

  await prisma.faceEmbedding.update({
    where: { id },
    data: {
      status: 'REJECTED'
    }
  });

  if (face.personId) {
    // Prevent this face from ever matching this person again
    await prisma.rejectedFacePair.upsert({
      where: { faceId_personId: { faceId: face.id, personId: face.personId } },
      create: { faceId: face.id, personId: face.personId },
      update: {}
    });
  }

  await prisma.faceEmbedding.update({
    where: { id },
    data: {
      status: 'REJECTED',
      personId: null, // Detach it so it becomes unknown
    }
  });

  AppResponse.ok(res, 'Face match rejected.', { success: true });
}

/** `CASE` and `DISTRICT` searches are not implemented, so they are refused, never widened. */
const searchSchema = z
  .object({
    scope: z.enum(['STATION', 'STATE']).default('STATION'),
    reasonCode: z.string().trim().min(1).max(200).optional(),
  })
  .refine((body) => body.scope === 'STATION' || body.reasonCode !== undefined, {
    message: 'Searching beyond your station requires a reasonCode',
    path: ['reasonCode'],
  });

const searcherSchema = z.object({
  id: z.string().min(1),
  role: z.enum(Role),
  policeStationId: z.string().nullish(),
});

export async function searchFaces(req: Request, res: Response): Promise<void> {
  const user = searcherSchema.parse(req.session?.user);

  if (!req.file) {
    throw AppError.badRequest(400, 'Image file is required');
  }
  if (!req.file.mimetype.startsWith('image/')) {
    throw AppError.badRequest(400, 'The uploaded file must be an image');
  }

  const { scope, reasonCode } = searchSchema.parse(req.body ?? {});
  if (scope === 'STATION' && !user.policeStationId) {
    throw AppError.forbidden(403, 'Your account has no police station, so a station search is not possible.');
  }
  const searchStationId = scope === 'STATION' ? user.policeStationId : null;

  const { faces } = await detectAndEmbed(req.file.buffer, req.file.originalname || 'image', req.file.mimetype);

  // Recorded before the gallery is read: if the audit write fails, nothing is disclosed.
  await audit.record({
    action: 'FACE_SEARCH',
    actorType: 'USER',
    outcome: 'SUCCESS',
    userId: user.id,
    purpose: reasonCode,
    resourceType: 'STATION',
    resourceId: user.policeStationId ?? undefined,
    metadata: { scope, reasonCode, facesFound: faces.length },
  });

  const results = [];
  for (const face of faces) {
    const candidates = await matchFace(face.embedding, user.role, searchStationId);
    results.push({
      bbox: face.bbox,
      qualityScore: face.quality_score,
      restored: face.restored,
      matches: candidates.map((c) => ({
        personId: c.person.id,
        fullName: c.person.fullName,
        score: c.score,
        tier: c.confidenceTier,
      })),
    });
  }

  AppResponse.ok(res, faces.length === 0 ? 'No faces detected' : 'Investigative lead only', { faces: results });
}
