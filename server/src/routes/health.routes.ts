import { withAudit } from '../middleware/audit.middleware.js';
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
import { env } from '../env.js';
import { Pinecone } from '@pinecone-database/pinecone';
import { S3Client, HeadBucketCommand } from '@aws-sdk/client-s3';

const healthRouter = Router();
const readyRouter = Router();

healthRouter.get('/', (_req, res) => {
  res.status(200).json({ status: 'ok' });
});

readyRouter.get('/', async (_req, res) => {
  const services: Record<string, string> = {};

  try {
    await prisma.$queryRaw`SELECT 1`;
    services['postgres'] = 'ok';
  } catch (err) {
    services['postgres'] = `error: ${err instanceof Error ? err.message : String(err)}`;
  }

  const session = neo4jDriver.session();
  try {
    await session.run('RETURN 1');
    services['neo4j'] = 'ok';
  } catch (err) {
    services['neo4j'] = `error: ${err instanceof Error ? err.message : String(err)}`;
  } finally {
    await session.close();
  }

  try {
    const s3 = new S3Client({ endpoint: env.S3_ENDPOINT, region: env.S3_REGION, credentials: { accessKeyId: env.S3_ACCESS_KEY_ID, secretAccessKey: env.S3_SECRET_ACCESS_KEY } });
    await s3.send(new HeadBucketCommand({ Bucket: env.S3_BUCKET }));
    services['object_store'] = 'ok';
  } catch (err) {
    services['object_store'] = `error: ${err instanceof Error ? err.message : String(err)}`;
  }

  try {
    const pc = new Pinecone({ apiKey: env.PINECONE_API_KEY });
    await pc.describeIndex(env.PINECONE_INDEX_NAME);
    services['vector_store'] = 'ok';
  } catch (err) {
    services['vector_store'] = `error: ${err instanceof Error ? err.message : String(err)}`;
  }
  
  try {
    const res = await fetch(`${env.INNGEST_BASE_URL}/api/health`);
    if (!res.ok) throw new Error(`Inngest returned ${res.status}`);
    services['inngest'] = 'ok';
  } catch (err) {
    services['inngest'] = `error: ${err instanceof Error ? err.message : String(err)}`;
  }

  const anyError = Object.values(services).some((v) => v.startsWith('error'));

  res.status(anyError ? 503 : 200).json({
    status: anyError ? 'degraded' : 'ok',
    services,
  });
});

export { healthRouter, readyRouter };

