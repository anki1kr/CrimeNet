/**
 * Zone-cache repository — persists computed ZoneRiskScore rows to Postgres.
 *
 * Design choices:
 * - UPSERT on (h3Index, offenseType) unique constraint — safe to call multiple
 *   times (idempotent). Prisma's upsert uses "ON CONFLICT DO UPDATE" under the
 *   hood when the index pair is provided in `where`.
 * - Bulk-upsert in a $transaction for atomicity: either the whole batch lands
 *   or none of it does.
 */
import prisma from '../lib/db.js';
import type { ZoneRiskScore } from './zone-risk.service.js';

/**
 * Persist a batch of zone risk scores to CrimeZoneScore.
 * Uses upsert so repeated recomputes overwrite stale rows without duplication.
 */
export async function upsertZoneScores(scores: ZoneRiskScore[]): Promise<void> {
  if (scores.length === 0) return;

  const now = new Date();

  await prisma.$transaction(
    scores.map((s) => {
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
  );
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
