/**
 * Integrity check of one evidence file: the stored bytes are hashed again and compared with the
 * hashes recorded at intake and with the fingerprint held by the ledger. A comparison that could
 * not be made is reported as such and never counts as verified.
 */
import { createHash } from 'node:crypto';
import { downloadStream } from '../storage/object-store.js';
import { ledgerRead } from '../ledger/ledger-read.js';
import { logger } from '../utils/logger.js';

export interface EvidenceFingerprintRecord {
  id: string;
  storageKey: string;
  sha256Hash: string;
  sha512Hash: string;
  ledgerTxId: string | null;
}

export type StoredCheck = 'MATCH' | 'MISMATCH' | 'MISSING' | 'NOT_CHECKED';
export type LedgerCheck = 'MATCH' | 'MISMATCH' | 'NOT_ANCHORED' | 'MISSING' | 'NOT_CHECKED';

export interface IntegrityResult {
  verified: boolean;
  stored: StoredCheck;
  ledger: LedgerCheck;
  originalHash: string;
  computedSha256: string | null;
  computedSha512: string | null;
}

type Computed = { sha256: string; sha512: string };

const same = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase();

async function hashStored(file: EvidenceFingerprintRecord): Promise<{ stored: StoredCheck; computed: Computed | null }> {
  const sha256 = createHash('sha256');
  const sha512 = createHash('sha512');
  try {
    for await (const chunk of await downloadStream(file.storageKey)) {
      const bytes = Buffer.from(chunk as Uint8Array);
      sha256.update(bytes);
      sha512.update(bytes);
    }
  } catch (err) {
    if (err instanceof Error && err.name === 'NoSuchKey') return { stored: 'MISSING', computed: null };
    logger.warn({ err, evidenceFileId: file.id }, 'stored evidence could not be read for verification');
    return { stored: 'NOT_CHECKED', computed: null };
  }
  const computed = { sha256: sha256.digest('hex'), sha512: sha512.digest('hex') };
  const matches = same(computed.sha256, file.sha256Hash) && same(computed.sha512, file.sha512Hash);
  return { stored: matches ? 'MATCH' : 'MISMATCH', computed };
}

async function checkLedger(file: EvidenceFingerprintRecord, computed: Computed | null): Promise<LedgerCheck> {
  const query = new URLSearchParams({ resourceType: 'EvidenceFile', resourceId: file.id });
  let entry: { payloadHash: string } | null;
  try {
    entry = await ledgerRead<{ payloadHash: string }>(`/anchor/entry?${query}`);
  } catch (err) {
    logger.warn({ err, evidenceFileId: file.id }, 'ledger could not be checked for this evidence');
    return 'NOT_CHECKED';
  }
  if (!entry) return file.ledgerTxId ? 'MISSING' : 'NOT_ANCHORED';
  const agrees = same(entry.payloadHash, file.sha256Hash) && (!computed || same(entry.payloadHash, computed.sha256));
  return agrees ? 'MATCH' : 'MISMATCH';
}

export async function checkIntegrity(file: EvidenceFingerprintRecord): Promise<IntegrityResult> {
  const { stored, computed } = await hashStored(file);
  const ledger = await checkLedger(file, computed);
  return {
    // A file that was never anchored can still match its recorded hashes; `ledger` says which it was.
    verified: stored === 'MATCH' && (ledger === 'MATCH' || ledger === 'NOT_ANCHORED'),
    stored,
    ledger,
    originalHash: file.sha256Hash,
    computedSha256: computed?.sha256 ?? null,
    computedSha512: computed?.sha512 ?? null,
  };
}
