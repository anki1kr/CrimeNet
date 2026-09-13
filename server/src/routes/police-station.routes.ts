import { Router } from 'express';
import { asyncHandler } from '../utils/async-handler.js';
import { requireAuth } from '../middleware/require-auth.middleware.js';
import { requirePermission } from '../auth/rbac.middleware.js';
import {
  createPoliceStation,
  getPoliceStations,
  getPoliceStation,
  updatePoliceStation,
  deletePoliceStation,
} from '../controllers/police-station.controller.js';

export const policeStationRouter = Router();

// Ensure user is authenticated before any police station route
policeStationRouter.use(requireAuth);

policeStationRouter.post(
  '/',
  requirePermission('policeStation', 'write'),
  asyncHandler(createPoliceStation)
);

policeStationRouter.get(
  '/',
  requirePermission('policeStation', 'read'),
  asyncHandler(getPoliceStations)
);

policeStationRouter.get(
  '/:id',
  requirePermission('policeStation', 'read'),
  asyncHandler(getPoliceStation)
);

policeStationRouter.patch(
  '/:id',
  requirePermission('policeStation', 'write'),
  asyncHandler(updatePoliceStation)
);

policeStationRouter.delete(
  '/:id',
  requirePermission('policeStation', 'write'),
  asyncHandler(deletePoliceStation)
);
