/**
 * Health check routes — GET /healthz
 *
 * Used by Docker Compose `depends_on` health checks and external uptime
 * monitors to verify that the backend and its dependencies are reachable.
 *
 * Current checks:
 *   ✅ Postgres — prisma.$queryRaw`SELECT 1`
 *   ⏳ Neo4j   — not_configured (TODO: fill in when Neo4j prompt lands)
 *   ⏳ Pinecone — not_configured (TODO: fill in when Pinecone prompt lands)
 *
 * Response shape:
 *   200 { status: "ok",    services: { postgres: "ok", neo4j: "not_configured", pinecone: "not_configured" } }
 *   503 { status: "degraded", services: { postgres: "error: <msg>", ... } }
 */

import { Router } from 'express';
import prisma from '../lib/db.js';

const healthRouter = Router();

healthRouter.get('/', async (_req, res) => {
  const services: Record<string, string> = {};

  // ── Postgres ────────────────────────────────────────────────────────────────
  try {
    await prisma.$queryRaw`SELECT 1`;
    services['postgres'] = 'ok';
  } catch (err) {
    services['postgres'] = `error: ${err instanceof Error ? err.message : String(err)}`;
  }

  // ── Neo4j ───────────────────────────────────────────────────────────────────
  // TODO(gap): ping Neo4j driver once it's wired in.
  services['neo4j'] = 'not_configured';

  // ── Pinecone ─────────────────────────────────────────────────────────────────
  // TODO(gap): call pinecone.describeIndex(env.PINECONE_INDEX_NAME) once the
  //            face-embeddings/case-narratives indexes are provisioned.
  services['pinecone'] = 'not_configured';

  const allOk = Object.values(services).every(
    (v) => v === 'ok' || v === 'not_configured',
  );
  const anyError = Object.values(services).some((v) => v.startsWith('error'));

  res.status(anyError ? 503 : 200).json({
    status: anyError ? 'degraded' : 'ok',
    services,
  });
});

export { healthRouter };
