import { withAudit } from '../middleware/audit.middleware.js';
import { Router } from 'express';
import { asyncHandler } from '../utils/async-handler.js';
import { requireAuth } from '../middleware/require-auth.middleware.js';
import { requirePermission } from '../auth/rbac.middleware.js';
import * as faceController from '../controllers/face-recognition.controller.js';
import prisma from '../lib/db.js';
import { limitFaceSearchScope } from '../auth/face-scope.middleware.js';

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

faceRecognitionRouter.post('/:id/confirm',
  withAudit('FACE_MATCH_CONFIRM', 'face-recognition'),requirePermission('face', 'decide', { caseResolver: faceCaseResolver }),
  asyncHandler(faceController.confirmFaceMatch),
);

faceRecognitionRouter.post('/:id/reject',
  withAudit('FACE_MATCH_REJECT', 'face-recognition'),requirePermission('face', 'decide', { caseResolver: faceCaseResolver }),
  asyncHandler(faceController.rejectFaceMatch),
);

import multer from 'multer';
const upload = multer({ defParamCharset: 'utf8', storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

// No case resolver: a search is scoped to a station, not to a case. The permission is checked
// before the upload is read.
faceRecognitionRouter.post('/search',
  requirePermission('face', 'search'),
  upload.single('image'),
  limitFaceSearchScope,
  asyncHandler(faceController.searchFaces),
);
