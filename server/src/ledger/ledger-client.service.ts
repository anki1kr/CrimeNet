/**
 * REST Client to the standalone Ledger Service (which mimics Hyperledger Fabric Gateway)
 */
import { env } from '../env.js';
import { serviceHeaders } from '../utils/service-headers.js';

// Hardcoding the mock ledger service URL for local dev
const LEDGER_URL = 'http://127.0.0.1:3002';

export async function anchorHashOnLedger(resourceType: string, resourceId: string, hash: string, anchorType = 'EVIDENCE'): Promise<string> {
  const res = await fetch(`${LEDGER_URL}/anchor-hash`, {
    method: 'POST',
      headers: serviceHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ resourceType, resourceId, hash, anchorType }),
  });
  
  if (!res.ok) {
    throw new Error(`Ledger anchor failed: ${await res.text()}`);
  }
  
  const data = await res.json() as any;
  return data.txId;
}

export async function verifyHashOnLedger(resourceType: string, resourceId: string, hash: string): Promise<boolean> {
  const res = await fetch(`${LEDGER_URL}/verify-hash`, {
    method: 'POST',
      headers: serviceHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ resourceType, resourceId, hash }),
  });
  
  if (!res.ok) {
    if (res.status === 404) return false;
    throw new Error(`Ledger verify failed: ${await res.text()}`);
  }
  
  const data = await res.json() as any;
  return data.verified;
}

export async function grantWarrantOnLedger(caseId: string, resource: string, grantedToId: string, warrantHash: string, expiresAt?: Date): Promise<string> {
  const res = await fetch(`${LEDGER_URL}/grant-access`, {
    method: 'POST',
      headers: serviceHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ caseId, resource, grantedToId, warrantHash, expiresAt: expiresAt?.toISOString() }),
  });
  
  if (!res.ok) {
    throw new Error(`Ledger grant failed: ${await res.text()}`);
  }
  
  const data = await res.json() as any;
  return data.txId;
}

export async function verifyWarrantOnLedger(caseId: string, resource: string, userId: string): Promise<boolean> {
  const params = new URLSearchParams({ caseId, resource, userId });
  const res = await fetch(`${LEDGER_URL}/verify-warrant?${params.toString()}`, {
      headers: serviceHeaders(),
  });
  
  if (!res.ok) {
    throw new Error(`Ledger verify warrant failed: ${await res.text()}`);
  }
  
  const data = await res.json() as any;
  return data.hasAccess;
}
