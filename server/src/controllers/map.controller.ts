import type { Request, Response } from 'express';
import { AppResponse } from '../types/app-response.js';
import { getZoneScores } from '../geospatial/zone-cache.repository.js';
import { computeZoneRiskScores } from '../geospatial/zone-risk.service.js';
import { upsertZoneScores } from '../geospatial/zone-cache.repository.js';

/**
 * GET /api/map/zones
 * Returns cached CrimeZoneScore rows. Filters:
 *   - offenseType (string): filter to a specific offense type; omit for aggregates
 *   - band (GREEN | AMBER | RED): filter by risk band
 *   - windowDays (integer): re-score on-the-fly for the given recent window
 *   - jurisdiction (policeStationId): future-use (logged but not yet applied)
 */
export async function getMapZones(req: Request, res: Response): Promise<void> {
  const offenseType = typeof req.query.offenseType === 'string' ? req.query.offenseType : undefined;
  const band = typeof req.query.band === 'string' ? req.query.band : undefined;
  const windowDaysRaw = typeof req.query.windowDays === 'string' ? parseInt(req.query.windowDays, 10) : undefined;
  const windowDays = windowDaysRaw && !isNaN(windowDaysRaw) ? windowDaysRaw : undefined;

  // If a time-window filter is requested, recompute on the fly from Postgres
  // (the scheduled cache may be stale for short windows).
  if (windowDays) {
    const live = await computeZoneRiskScores(offenseType, windowDays);
    // Persist to cache opportunistically (fire-and-forget)
    void upsertZoneScores(live).catch((err) =>
      console.error('[map] background cache upsert failed', err),
    );
    AppResponse.ok(res, 'Zone scores (live).', live);
    return;
  }

  const scores = await getZoneScores({ offenseType, band });
  AppResponse.ok(res, 'Zone scores (cached).', scores);
}
