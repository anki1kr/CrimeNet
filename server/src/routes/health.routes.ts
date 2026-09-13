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
import neo4jDriver from '../graph/neo4j.client.js';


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
  try {
    const session = neo4jDriver.session();
    await session.run('RETURN 1');
    await session.close();
    services['neo4j'] = 'ok';
  } catch (err) {
    services['neo4j'] = `error: ${err instanceof Error ? err.message : String(err)}`;
  }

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
