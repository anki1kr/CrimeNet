import express from 'express';
import cors from 'cors';
import { Pool } from 'pg';
import dotenv from 'dotenv';
import path from 'path';
import crypto from 'crypto';

// Load local .env
dotenv.config();

const INTERNAL_SERVICE_KEY = process.env.INTERNAL_SERVICE_KEY;
if (!INTERNAL_SERVICE_KEY) {
  throw new Error("INTERNAL_SERVICE_KEY environment variable is required");
}

const app = express();
app.use(cors({ origin: process.env.ALLOWED_ORIGIN || 'http://localhost:4000' }));
app.use(express.json());

app.use((req, res, next) => {
  const key = req.headers['x-internal-service-key'];
  if (key !== INTERNAL_SERVICE_KEY) {
    return res.status(401).json({ error: 'Unauthorized: Invalid internal service key' });
  }
  next();
});

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

function generateMockTxId(): string {
  return '0x' + crypto.randomBytes(32).toString('hex');
}

/**
 * POST /anchor-hash
 * Body: { resourceType, resourceId, hash, anchorType }
 * Simulates calling AnchorEvidenceHash or LogAuditAnchor on the blockchain.
 */
app.post('/anchor-hash', async (req, res) => {
  const { resourceType, resourceId, hash, anchorType = 'EVIDENCE' } = req.body;
  if (!resourceType || !hash) {
    return res.status(400).json({ error: 'resourceType and hash are required' });
  }

  const txId = generateMockTxId();
  try {
    const id = 'cuid_' + crypto.randomBytes(8).toString('hex'); // pseudo-cuid
    await pool.query(
      `INSERT INTO ledger_anchor (id, "anchorType", "resourceType", "resourceId", hash, "txId", "anchoredAt")
       VALUES ($1, $2, $3, $4, $5, $6, NOW())`,
      [id, anchorType, resourceType, resourceId || null, hash, txId]
    );
    res.status(201).json({ txId, message: 'Hash securely anchored to ledger.' });
  } catch (error: any) {
    console.error(error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /verify-hash
 * Body: { resourceType, resourceId, hash }
 * Simulates VerifyEvidenceHash.
 */
app.post('/verify-hash', async (req, res) => {
  const { resourceType, resourceId, hash } = req.body;
  
  try {
    // Find latest anchor
    let query = `SELECT hash, "txId", "anchoredAt" FROM ledger_anchor WHERE "resourceType" = $1`;
    const params: any[] = [resourceType];
    
    if (resourceId) {
      query += ` AND "resourceId" = $2`;
      params.push(resourceId);
    }
    query += ` ORDER BY "anchoredAt" DESC LIMIT 1`;

    const result = await pool.query(query, params);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ verified: false, error: 'No anchor found on ledger' });
    }

    const onChainHash = result.rows[0].hash;
    const verified = onChainHash === hash;
    
    res.json({
      verified,
      onChainHash,
      txId: result.rows[0].txId,
      anchoredAt: result.rows[0].anchoredAt,
      message: verified ? 'Hash matches ledger.' : 'TAMPER DETECTED: Hash mismatch.',
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /grant-access
 * Body: { caseId, resource, grantedToId, warrantHash, expiresAt }
 */
app.post('/grant-access', async (req, res) => {
  const { caseId, resource, grantedToId, warrantHash, expiresAt } = req.body;
  
  const txId = generateMockTxId();
  try {
    const id = 'cuid_' + crypto.randomBytes(8).toString('hex');
    await pool.query(
      `INSERT INTO "WarrantAccess" (id, "caseId", resource, "grantedToId", "warrantHash", "txId", "grantedAt", "expiresAt")
       VALUES ($1, $2, $3, $4, $5, $6, NOW(), $7)`,
      [id, caseId, resource, grantedToId, warrantHash, txId, expiresAt || null]
    );
    res.status(201).json({ txId, message: 'Warrant access granted on-chain.' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /verify-warrant
 * Query: ?caseId=...&resource=...&userId=...
 */
app.get('/verify-warrant', async (req, res) => {
  const { caseId, resource, userId } = req.query;
  
  try {
    const result = await pool.query(
      `SELECT "txId", "expiresAt" FROM "WarrantAccess" 
       WHERE "caseId" = $1 AND resource = $2 AND "grantedToId" = $3
       ORDER BY "grantedAt" DESC LIMIT 1`,
      [caseId, resource, userId]
    );

    if (result.rows.length === 0) {
      return res.json({ hasAccess: false, error: 'No warrant found.' });
    }

    const warrant = result.rows[0];
    if (warrant.expiresAt && new Date(warrant.expiresAt) < new Date()) {
      return res.json({ hasAccess: false, error: 'Warrant expired.' });
    }

    res.json({ hasAccess: true, txId: warrant.txId });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /tx-history (for UI block explorer)
 */
app.get('/tx-history', async (req, res) => {
  try {
    // Merge both tables for a pseudo-ledger history
    const anchors = await pool.query(`SELECT 'ANCHOR' as type, "txId", "anchoredAt" as timestamp, "resourceType" as resource, "resourceId" as ref FROM ledger_anchor ORDER BY "anchoredAt" DESC LIMIT 50`);
    const warrants = await pool.query(`SELECT 'WARRANT' as type, "txId", "grantedAt" as timestamp, resource, "caseId" as ref FROM "WarrantAccess" ORDER BY "grantedAt" DESC LIMIT 50`);
    
    const all = [...anchors.rows, ...warrants.rows].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()).slice(0, 50);
    res.json(all);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

const PORT = 3002;
app.listen(PORT, () => {
  console.log(`Mock Ledger Service running on port ${PORT}`);
});