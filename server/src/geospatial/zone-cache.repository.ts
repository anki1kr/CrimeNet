/**
 * Zone-cache repository — persists computed ZoneRiskScore rows to Postgres.
 *
 * Design choices:
 * - Rows are upserted on (h3Index, offenseType) unique constraint — safe to call multiple
 *   times (idempotent). Prisma's upsert uses "ON CONFLICT DO UPDATE" under the
 *   hood when the index pair is provided in `where`.
 * - Bulk-upsert in a $transaction for atomicity: either the whole batch lands
 *   or none of it does.
 */
import prisma from '../lib/db.js';
import type { ZoneRiskScore } from './zone-risk.service.js';

/**
 * Make CrimeZoneScore hold exactly this full recomputation: cells are written, and cells
 * that no longer have a score are removed. Pass the whole result, never a filtered one.
 */
export async function replaceZoneScores(scores: ZoneRiskScore[]): Promise<void> {
  const now = new Date();

  await prisma.$transaction([
    ...scores.map((s) => {
      const offenseKey = s.offenseType ?? 'ALL';
      return prisma.crimeZoneScore.upsert({
        where: {
          h3Index_offenseKey: {
            h3Index: s.h3Index,
            offenseKey: offenseKey,
          },
        },
        update: {
          riskScore: s.riskScore,
          band: s.band,
          computedAt: now,
        },
        create: {
          h3Index: s.h3Index,
          offenseType: s.offenseType,
          offenseKey: offenseKey,
          riskScore: s.riskScore,
          band: s.band,
          computedAt: now,
        },
      });
    }),
    prisma.crimeZoneScore.deleteMany({ where: { computedAt: { lt: now } } }),
  ]);
}

/**
 * Read cached scores from Postgres with optional filters.
 * Used by the map API endpoint — no GDS/Neo4j involved; this is pure PG.
 */
export async function getZoneScores(opts: {
  offenseType?: string | null;
  band?: string | null;
  limit?: number;
}) {
  const where: Record<string, unknown> = {};

  if (opts.offenseType) {
    where['offenseType'] = opts.offenseType;
  } else {
    // Default: return aggregate rows (offenseType = null)
    where['offenseType'] = null;
  }

  if (opts.band) where['band'] = opts.band;

  return prisma.crimeZoneScore.findMany({
    where: where as any,
    orderBy: { riskScore: 'desc' },
    take: opts.limit ?? 5000,
    select: {
      h3Index: true,
      offenseType: true,
      riskScore: true,
      band: true,
      computedAt: true,
    },
  });
}
