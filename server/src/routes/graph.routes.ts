import { Router } from 'express';
import { asyncHandler } from '../utils/async-handler.js';
import { requireAuth } from '../middleware/require-auth.middleware.js';
import { requirePermission } from '../auth/rbac.middleware.js';
import {
  getCentrality,
  getCommunities,
  getLinkPredictions,
  getAnomalies,
  getEdges,
} from '../controllers/graph.controller.js';

export const graphRouter = Router();

graphRouter.use(requireAuth);

const graphReadResolver = { caseResolver: (req: any) => Promise.resolve(req.params.caseId as string) };

graphRouter.get('/:caseId/centrality',      requirePermission('graph', 'read', graphReadResolver), asyncHandler(getCentrality));
graphRouter.get('/:caseId/communities',     requirePermission('graph', 'read', graphReadResolver), asyncHandler(getCommunities));
graphRouter.get('/:caseId/link-predictions',requirePermission('graph', 'read', graphReadResolver), asyncHandler(getLinkPredictions));
graphRouter.get('/:caseId/anomalies',       requirePermission('graph', 'read', graphReadResolver), asyncHandler(getAnomalies));
graphRouter.get('/:caseId/edges',           requirePermission('graph', 'read', graphReadResolver), asyncHandler(getEdges));
