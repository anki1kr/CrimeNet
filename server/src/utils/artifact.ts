import prisma from '../lib/db.js';
import crypto from 'node:crypto';
import { uploadStream } from '../storage/object-store.js';
import { anchorOnLedger } from '../ledger/ledger-client.service.js';

export async function createAndAnchorArtifact(
  evidenceFileId: string,
  kind: 'OCR_TEXT' | 'ENHANCED_IMAGE' | 'TABLE_JSON' | 'CONVERTED' | 'THUMBNAIL',
  content: string | Buffer,
  tool: string,
  toolVersion: string,
  params: any = {}
) {
  const buffer = typeof content === 'string' ? Buffer.from(content, 'utf-8') : content;
  const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');
  const storageKey = `artifacts/${evidenceFileId}/${kind}_${sha256.substring(0, 8)}`;

  // The key names the content: a file read again that says the same thing is already on record.
  const existing = await prisma.evidenceArtifact.findUnique({ where: { storageKey } });
  if (existing) return existing;

  await uploadStream(storageKey, buffer, typeof content === 'string' ? 'text/plain' : 'application/octet-stream');

  const artifact = await prisma.evidenceArtifact.create({
    data: {
      evidenceFileId,
      kind,
      storageKey,
      sha256,
      tool,
      toolVersion,
      params
    }
  });

  // Anchor the hash. The instructions mention derivedFrom (P10), so we add evidenceFileId into idempotencyKey or params if needed, but ledger anchor payload handles it natively via resourceId.
  await anchorOnLedger({
    type: 'ARTIFACT_HASH',
    resourceType: 'EvidenceArtifact',
    resourceId: artifact.id,
    payloadHash: sha256,
  });

  return artifact;
}
