/**
 * Inngest cron function: zone-risk-recompute
 *
 * Scheduled every 6 hours (at minute 0). Re-runs the full zone risk computation
 * pipeline and upserts results into CrimeZoneScore.
 *
 * Steps follow the §7 Inngest pattern: each step calls exactly one service function.
 *
 * This function is NOT triggered on-demand (no HTTP trigger) — the map API
 * reads from the pre-computed CrimeZoneScore cache.
 */
import { inngest } from './client.js';
import { indexMissingLocations } from '../geospatial/h3-indexing.service.js';
import { computeZoneRiskScores } from '../geospatial/zone-risk.service.js';
import { upsertZoneScores } from '../geospatial/zone-cache.repository.js';

export const zoneRiskRecompute = inngest.createFunction(
  {
    id: 'zone-risk-recompute',
    name: 'Zone Risk Recompute (scheduled)',
    retries: 2,
    triggers: [{ cron: '0 */6 * * *' }], // every 6 hours
  },
  async ({ step }: { step: any }) => {
    // Step 1: Stamp h3Index on any Location rows added since the last run
    const locationsIndexed = await step.run('index-missing-locations', () =>
      indexMissingLocations(),
    );

    // Step 2: Recompute aggregate scores (all offense types combined)
    const aggregateScores = await step.run('compute-aggregate-scores', () =>
      computeZoneRiskScores(),  // no filter → aggregate
    );

    // Step 3: Persist aggregate scores
    await step.run('upsert-aggregate-scores', () =>
      upsertZoneScores(aggregateScores),
    );

    return {
      locationsIndexed,
      aggregateCells: aggregateScores.length,
    };
  },
);
