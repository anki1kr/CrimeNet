import { logger } from '../utils/logger.js';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { AppResponse } from '../types/app-response.js';
import { getZoneScores } from '../geospatial/zone-cache.repository.js';
import { computeZoneRiskScores } from '../geospatial/zone-risk.service.js';
import { upsertZoneScores } from '../geospatial/zone-cache.repository.js';

const mapQuerySchema = z.object({
  offenseType: z.string().min(1).optional(),
  band: z.enum(['GREEN', 'AMBER', 'RED']).optional(),
  windowDays: z.coerce.number().int().min(1).max(365).optional(),
  jurisdiction: z.string().optional(),
});

/**
 * GET /api/map/zones
 * Returns cached CrimeZoneScore rows. Filters:
 *   - offenseType (string): filter to a specific offense type; omit for aggregates
 *   - band (GREEN | AMBER | RED): filter by risk band
 *   - windowDays (integer): re-score on-the-fly for the given recent window
 *   - jurisdiction (policeStationId): applied to live queries
 */
export async function getMapZones(req: Request, res: Response): Promise<void> {
  const { offenseType, band, windowDays, jurisdiction } = mapQuerySchema.parse(req.query);

  // If a time-window filter is requested, recompute on the fly from Postgres
  // (the scheduled cache may be stale for short windows).
  if (windowDays) {
    const live = await computeZoneRiskScores(jurisdiction, offenseType, windowDays);
    // Persist to cache opportunistically (fire-and-forget)
    void upsertZoneScores(live).catch((err) =>
      logger.error(err, '[map] background cache upsert failed'),
    );
    AppResponse.ok(res, 'Zone scores (live).', live);
    return;
  }

  const scores = await getZoneScores({ offenseType, band });
  AppResponse.ok(res, 'Zone scores (cached).', scores);
}

