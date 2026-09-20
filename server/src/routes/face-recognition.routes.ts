import { Router } from 'express';
import { asyncHandler } from '../utils/async-handler.js';
import { requireAuth } from '../middleware/require-auth.middleware.js';
import { requirePermission } from '../auth/rbac.middleware.js';
import * as faceController from '../controllers/face-recognition.controller.js';
import prisma from '../lib/db.js';

export const faceRecognitionRouter = Router();

faceRecognitionRouter.use(requireAuth);

// Resolve caseId from the FaceEmbedding's evidenceFile, not from client body
async function faceCaseResolver(req: any): Promise<string | null> {
  const id = req.params.id as string;
  const face = await prisma.faceEmbedding.findUnique({
    where: { id },
    select: { evidenceFile: { select: { caseId: true } } },
  });
  return face?.evidenceFile?.caseId ?? null;
}

faceRecognitionRouter.post(
  '/:id/confirm',
  requirePermission('face', 'decide', { caseResolver: faceCaseResolver }),
  asyncHandler(faceController.confirmFaceMatch),
);

faceRecognitionRouter.post(
  '/:id/reject',
  requirePermission('face', 'decide', { caseResolver: faceCaseResolver }),
  asyncHandler(faceController.rejectFaceMatch),
);
