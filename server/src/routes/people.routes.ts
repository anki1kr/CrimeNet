import { Router } from 'express';
import { asyncHandler } from '../utils/async-handler.js';
import { requireAuth } from '../middleware/require-auth.middleware.js';
import { requirePermission } from '../auth/rbac.middleware.js';
import { withAudit } from '../middleware/audit.middleware.js';
import * as peopleController from '../controllers/people.controller.js';

export const peopleRouter = Router();

peopleRouter.use(requireAuth);

peopleRouter.get('/',
  withAudit('READ', 'person'),
  requirePermission('person', 'read'),
  asyncHandler(peopleController.getPeople),
);

peopleRouter.get('/:id',
  withAudit('READ', 'person', (req) => String(req.params.id)),
  requirePermission('person', 'read'),
  asyncHandler(peopleController.getPersonProfile),
);
