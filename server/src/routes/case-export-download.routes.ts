import { Router } from 'express';
import prisma from '../lib/db.js';
import { requireAuth } from '../middleware/require-auth.middleware.js';
import { requirePermission } from '../auth/rbac.middleware.js';
import { requireStepUpMfa } from '../middleware/mfa.middleware.js';
import { withAudit } from '../middleware/audit.middleware.js';
import { asyncHandler } from '../utils/async-handler.js';
import { AppError } from '../types/app-error.js';
import { downloadStream } from '../storage/object-store.js';

export const caseExportDownloadRouter = Router();

caseExportDownloadRouter.use(requireAuth);

// GET /api/cases/:id/export/:exportId/download — the signed ZIP itself
caseExportDownloadRouter.get('/:id/export/:exportId/download',
  withAudit('EXPORT', 'case-export', (req) => req.params.exportId as string),
  requireStepUpMfa,
  requirePermission('case', 'export', { caseResolver: (req) => Promise.resolve(req.params.id as string) }),
  asyncHandler(async (req, res) => {
    // The export must belong to the case that was authorised above.
    const record = await prisma.caseExport.findFirst({
      where: { id: req.params.exportId as string, caseId: req.params.id as string, status: 'COMPLETED' },
      select: { id: true, storageKey: true },
    });
    if (!record?.storageKey) throw AppError.notFound(404, 'No completed export with this ID in this case.');
    const stream = await downloadStream(record.storageKey);
    res.set({
      'Content-Type': 'application/zip',
      'Content-Disposition': `attachment; filename="case-export-${record.id}.zip"`,
      'Cache-Control': 'no-store',
    });
    stream.on('error', (err) => res.destroy(err));
    stream.pipe(res);
  }),
);
