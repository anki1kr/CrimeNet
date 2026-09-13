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

// All graph endpoints require authentication + the 'graph' resource permission.
// Per RBAC policy, every role (INSPECTOR, ADMIN, AUDIT_LOGGER) has graph: ['all'],
// so requirePermission here acts as a blanket authenticated-read gate.
graphRouter.use(requireAuth);

/**
 * GET /api/graph/:caseId/centrality
 * Returns PageRank, degree, and betweenness scores for all persons in a case,
 * ranked by PageRank descending.
 */
graphRouter.get(
  '/:caseId/centrality',
  requirePermission('graph', 'read'),
  asyncHandler(getCentrality),
);

/**
 * GET /api/graph/:caseId/communities
 * Returns Louvain community IDs for all persons in a case.
 */
graphRouter.get(
  '/:caseId/communities',
  requirePermission('graph', 'read'),
  asyncHandler(getCommunities),
);

/**
 * GET /api/graph/:caseId/link-predictions?topK=10
 * Returns the most likely future links (common-neighbors / Jaccard / Adamic-Adar).
 */
graphRouter.get(
  '/:caseId/link-predictions',
  requirePermission('graph', 'read'),
  asyncHandler(getLinkPredictions),
);

/**
 * GET /api/graph/:caseId/anomalies
 * Returns statistical anomalies: high-value / outlier transactions and call bursts.
 */
graphRouter.get(
  '/:caseId/anomalies',
  requirePermission('graph', 'read'),
  asyncHandler(getAnomalies),
);

/**
 * GET /api/graph/:caseId/edges
 * Returns actual graph edges (e.g. CallRecord) mapped with source reliability.
 */
graphRouter.get(
  '/:caseId/edges',
  requirePermission('graph', 'read'),
  asyncHandler(getEdges),
);
