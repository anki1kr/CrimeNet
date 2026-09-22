import { withAudit } from '../middleware/audit.middleware.js';
/**
 * Evidence routes — all endpoints under /api/evidence.
 * P04: evidence:upload permission + case-level access check.
 */
import { Router } from 'express';
import { asyncHandler } from '../utils/async-handler.js';
import { requireAuth } from '../middleware/require-auth.middleware.js';
import { requirePermission, requireWarrant } from '../auth/rbac.middleware.js';
import { uploadSingleFile } from '../middleware/upload.middleware.js';
import {
  uploadEvidenceCases,
  getEvidenceCases,
  getEvidenceDetails,
  downloadEvidence,
  previewEvidence,
  verifyEvidence,
  importPreviewController,
  importCommitController
} from '../controllers/evidence.controller.js';
import rateLimit from 'express-rate-limit';

export const evidenceRouter = Router();

const uploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 50,
  message: 'Too many evidence uploads from this IP, please try again later.',
});

evidenceRouter.use(requireAuth);

evidenceRouter.post('/cases/:caseId',
  withAudit('EVIDENCE_UPLOAD', 'evidence'), uploadLimiter,
  requirePermission('evidence', 'upload', {
    caseResolver: (req) => Promise.resolve(req.params.caseId as string),
  }),
  asyncHandler(uploadEvidenceCases),
);

evidenceRouter.get('/cases/:caseId',
  withAudit('READ', 'evidence'),
  requirePermission('evidence', 'read', {
    caseResolver: (req) => Promise.resolve(req.params.caseId as string),
  }),
  asyncHandler(getEvidenceCases),
);

evidenceRouter.get('/:id',
  withAudit('READ', 'evidence'),
  asyncHandler(getEvidenceDetails),
);

evidenceRouter.get('/:id/download',
  withAudit('EVIDENCE_DOWNLOAD', 'evidence'),
  asyncHandler(downloadEvidence),
);

evidenceRouter.get('/:id/preview',
  withAudit('EVIDENCE_VIEW', 'evidence'),
  asyncHandler(previewEvidence),
);

evidenceRouter.post('/:id/verify',
  withAudit('EVIDENCE_VERIFY', 'evidence'),
  asyncHandler(verifyEvidence),
);
evidenceRouter.post('/:id/reprocess',
  withAudit('WRITE', 'evidence'),
  requirePermission('evidence', 'upload', {
    caseResolver: async (req) => {
      const prisma = (await import('../lib/db.js')).default;
      const file = await prisma.evidenceFile.findUnique({ where: { id: req.params.id as string }, select: { caseId: true } });
      return file?.caseId;
    }
  }),
  asyncHandler(async (req, res) => {
    const { reprocessEvidence } = await import('../controllers/evidence.controller.js');
    return reprocessEvidence(req, res);
  })
);

evidenceRouter.get('/:id/timeline',
  withAudit('READ', 'evidence'),
  requirePermission('evidence', 'read', {
    caseResolver: async (req) => {
      const prisma = (await import('../lib/db.js')).default;
      const file = await prisma.evidenceFile.findUnique({ where: { id: req.params.id as string }, select: { caseId: true } });
      return file?.caseId;
    }
  }),
  asyncHandler(async (req, res) => {
    const { getEvidenceTimeline } = await import('../controllers/evidence.controller.js');
    return getEvidenceTimeline(req, res);
  })
);

evidenceRouter.post('/:id/import/preview',
  withAudit('READ', 'evidence'),
  requirePermission('evidence', 'read', {
    caseResolver: async (req) => {
      const prisma = (await import('../lib/db.js')).default;
      const file = await prisma.evidenceFile.findUnique({ where: { id: req.params.id as string }, select: { caseId: true } });
      return file?.caseId;
    }
  }),
  importPreviewController,
);

evidenceRouter.post('/:id/import/commit',
  withAudit('WRITE', 'evidence'),
  requirePermission('evidence', 'upload', {
    caseResolver: async (req) => {
      const prisma = (await import('../lib/db.js')).default;
      const file = await prisma.evidenceFile.findUnique({ where: { id: req.params.id as string }, select: { caseId: true } });
      return file?.caseId;
    }
  }),
  importCommitController,
);
