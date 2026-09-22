/**
 * Ledger Service v2 -- signed, sequenced hash chain with Merkle checkpoints.
 *
 * TAMPER-EVIDENCE NOTE: Postgres-only mode provides tamper-evidence within
 * the DB trust boundary. A privileged DB admin can still alter ledger_entry
 * rows and recompute hashes, UNLESS an external anchor (rfc3161, nbf) has
 * already been published. Set LEDGER_EXTERNAL=rfc3161 in production with a
 * trusted TSA to achieve tamper-PROOF anchoring outside the DB boundary.
 *
 * Key management: LEDGER_KEY_FILE must point to a 32-byte hex-encoded Ed25519
 * private key seed, readable only by the ledger service process. In production,
 * replace loadSigningKey() in chain.ts with a KMS/HSM call.
 */
import express from 'express';
import cors from 'cors';
import { Pool } from 'pg';
import dotenv from 'dotenv';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

dotenv.config();

const INTERNAL_SERVICE_KEY = process.env.INTERNAL_SERVICE_KEY;
if (!INTERNAL_SERVICE_KEY) {
  throw new Error('INTERNAL_SERVICE_KEY environment variable is required');
}
if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL environment variable is required');
}
if (!process.env.LEDGER_KEY_FILE) {
  const devKeyPath = path.join(process.cwd(), '.dev-signing.key');
  if (!fs.existsSync(devKeyPath)) {
    const seed = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(devKeyPath, seed, { mode: 0o600 });
    console.log(`[ledger] Generated dev signing key at ${devKeyPath}`);
  }
  process.env.LEDGER_KEY_FILE = devKeyPath;
}

const app = express();
app.use(cors({ origin: process.env.ALLOWED_ORIGIN || 'http://localhost:4000' }));
app.use(express.json());

app.use((req, res, next) => {
  const key = req.headers['x-internal-service-key'] as string;
  if (!key || key.length !== INTERNAL_SERVICE_KEY!.length) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  if (!crypto.timingSafeEqual(Buffer.from(key), Buffer.from(INTERNAL_SERVICE_KEY!))) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  return next();
});

const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 5 });

async function runMigrations() {
  const migrationsDir = path.join(import.meta.dir ?? process.cwd(), 'migrations');
  if (!fs.existsSync(migrationsDir)) return;
  const files = fs.readdirSync(migrationsDir).filter(f => f.endsWith('.sql')).sort();
  for (const file of files) {
    const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
    try {
      await pool.query(sql);
      console.log(`[ledger] Migration applied: ${file}`);
    } catch (err: any) {
      if (!err.message.includes('already exists')) {
        console.error(`[ledger] Migration error in ${file}:`, err.message);
        throw err;
      }
    }
  }
}

import { createAnchorRouter } from './src/routes/anchor.js';
import { createWarrantRouter } from './src/routes/warrant.js';

app.use('/anchor', createAnchorRouter(pool));
app.use('/warrant', createWarrantRouter(pool));

app.get('/health', (_req, res) => res.json({ ok: true }));

const PORT = parseInt(process.env.PORT ?? '3002', 10);
runMigrations()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`[ledger] Service running on port ${PORT} -- mode: ${process.env.LEDGER_EXTERNAL ?? 'none'}`);
    });
  })
  .catch((err) => {
    console.error('[ledger] Startup failed:', err);
    process.exit(1);
  });
