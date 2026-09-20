import { logger } from '../utils/logger.js';
import type { Request, Response } from 'express';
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

  // Since we rejected the match, we should probably create a new UNIDENTIFIED person for this face
  // Or the frontend could call another endpoint. For simplicity, we just mark REJECTED here.

  AppResponse.ok(res, 'Face match rejected.', { success: true });
}

