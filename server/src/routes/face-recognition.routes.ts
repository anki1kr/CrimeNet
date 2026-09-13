import { Router } from 'express';
import { asyncHandler } from '../utils/async-handler.js';
import { requireAuth } from '../middleware/require-auth.middleware.js';
import { requirePermission } from '../auth/rbac.middleware.js';
import * as faceController from '../controllers/face-recognition.controller.js';

export const faceRecognitionRouter = Router();

faceRecognitionRouter.use(requireAuth);

faceRecognitionRouter.post(
  '/:id/confirm',
  requirePermission('faceMatch', 'write'),
  asyncHandler(faceController.confirmFaceMatch)
);

faceRecognitionRouter.post(
  '/:id/reject',
  requirePermission('faceMatch', 'write'),
  asyncHandler(faceController.rejectFaceMatch)
);
