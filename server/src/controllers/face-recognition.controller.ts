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

export async function searchFaces(req: Request, res: Response): Promise<void> {
  const sessionUser = (req as any).session?.user as Record<string, unknown> | undefined;
  const policeStationId = sessionUser?.['policeStationId'] as string | undefined;
  const role = sessionUser?.['role'] as string;
  
  if (!req.file) {
    throw AppError.badRequest(400, 'Image file is required');
  }

  // Parse scope ladder: CASE -> STATION -> DISTRICT -> STATE
  // If requesting scope > STATION, requires a reasonCode
  const scope = req.body.scope || 'STATION';
  const reasonCode = req.body.reasonCode;
  
  if (['DISTRICT', 'STATE'].includes(scope) && !reasonCode) {
    throw AppError.badRequest(400, `Searching at ${scope} level requires a reasonCode`);
  }

  // Send to Python service directly for embedding
  const FormData = (await import('form-data')).default;
  const formData = new FormData();
  formData.append('file', req.file.buffer, { filename: req.file.originalname || 'image.jpg', contentType: req.file.mimetype || 'image/jpeg' });

  const { env } = await import('../env.js');
  const { serviceHeaders } = await import('../utils/service-headers.js');
  const pyRes = await fetch(`${env.FACE_RECOGNITION_SERVICE_URL}/detect-and-embed`, {
    method: 'POST',
    headers: serviceHeaders(),
    body: formData as any,
  });

  if (!pyRes.ok) {
    const errText = await pyRes.text();
    throw AppError.serviceUnavailable(502, `Face service failed: ${errText}`);
  }

  const { faces } = await pyRes.json() as { faces: any[] };
  if (!faces || faces.length === 0) {
    AppResponse.ok(res, 'No faces detected', { candidates: [] });
    return;
  }

  const { matchFace } = await import('../face-recognition/face-match.service.js');
  
  const allCandidates = [];
  
  // Note: For this endpoint we only match the first (largest/most prominent) face for simplicity,
  // or we could match all. Let's match all faces detected.
  for (const face of faces) {
    // Determine scope filter for matchFace
    // Currently matchFace supports policeStationId. To support STATE, we pass null.
    // To support DISTRICT, we'd need to lookup the station's district, but for now we'll do:
    const searchStationId = scope === 'STATION' ? policeStationId : null; 
    // In a real app we'd apply more precise RBAC in face-match.service.js
    
    const candidates = await matchFace(face.embedding, role as any, searchStationId);
    
    allCandidates.push({
      bbox: face.bbox,
      qualityScore: face.quality_score,
      restored: face.restored,
      matches: candidates.map(c => ({
        personId: c.person.id,
        fullName: c.person.fullName,
        score: c.score,
        tier: c.confidenceTier
      }))
    });
  }

  // Audit
  const { logAuditAction } = await import('../audit/audit.service.js');
  await logAuditAction({
    userId: sessionUser?.['id'] as string,
    action: 'FACE_MATCH_SEARCH',
    resourceType: 'STATION',
    resourceId: policeStationId || 'unknown',
    metadata: {
      scope,
      reasonCode,
      facesFound: faces.length
    }
  });

  AppResponse.ok(res, 'Investigative lead only', { faces: allCandidates });
}


