import prisma from '../lib/db.js';
// @ts-ignore
import * as archiverPkg from 'archiver';
const archiver = (archiverPkg as any).default || archiverPkg;
import * as crypto from 'crypto';
import { PassThrough } from 'stream';
import { env } from '../env.js';
import { buildExportManifest } from './export-manifest.service.js';
import { generatePdfReport } from './export-pdf.service.js';
import { uploadStream, downloadStream } from '../storage/object-store.js';
import { anchorOnLedger } from '../ledger/ledger-client.service.js';
import { audit } from '../audit/audit.service.js';
import type { Prisma } from '../generated/prisma/client.js';

export async function createCaseExport(
  caseId: string,
  userId: string,
  filters?: { evidenceIds?: string[] }
) {
  // 1. Create Export Record
  let record = await prisma.caseExport.create({
    data: {
      caseId,
      exportedById: userId,
      filters: filters as Prisma.InputJsonValue | undefined,
      status: 'PENDING',
    },
  });

  try {
    // 2. Fetch Evidence Files
    let whereClause: any = { caseId };
    if (filters?.evidenceIds && filters.evidenceIds.length > 0) {
      whereClause.id = { in: filters.evidenceIds };
    }
    const files = await prisma.evidenceFile.findMany({ where: whereClause });

    // 3. Fetch Audit Logs
    const auditLogs = await prisma.auditLog.findMany({
      where: {
        caseId,
        resourceType: 'EvidenceFile',
        resourceId: { in: files.map(f => f.id) }
      },
      orderBy: { createdAt: 'asc' }
    });

    // 4. Build Manifest
    const manifest = buildExportManifest(caseId, userId, files, auditLogs);
    const manifestJson = JSON.stringify(manifest, null, 2);
    
    const hash = crypto.createHash('sha256');
    hash.update(manifestJson);
    const manifestHash = hash.digest('hex');

    // 5. Sign Manifest (if key is available)
    let signature: string | null = null;
    let fingerprint: string | null = null;
    if (env.EXPORT_SIGNING_PRIVATE_KEY) {
      try {
        const privateKey = crypto.createPrivateKey({
          key: Buffer.from(env.EXPORT_SIGNING_PRIVATE_KEY, 'base64'),
          format: 'der',
          type: 'pkcs8'
        });
        signature = crypto.sign(undefined, Buffer.from(manifestJson, 'utf-8'), privateKey).toString('base64');
        
        // Compute fingerprint (SHA-256 of public key SPKI DER)
        const pubKey = crypto.createPublicKey(privateKey);
        const spki = pubKey.export({ type: 'spki', format: 'der' }) as Buffer;
        fingerprint = crypto.createHash('sha256').update(spki).digest('hex');
      } catch (err) {
        console.error('Failed to sign export manifest', err);
      }
    }

    // 6. Generate PDF Report
    const pdfBuffer = await generatePdfReport(manifest);

    // 7. Create ZIP archive stream
    const archive = archiver('zip', { zlib: { level: 9 } });
    const passThrough = new PassThrough();
    
    const zipKey = `exports/${caseId}/${record.id}.zip`;
    const uploadPromise = uploadStream(zipKey, passThrough, 'application/zip');
    
    archive.pipe(passThrough);

    // Append manifest and signature
    archive.append(manifestJson, { name: 'manifest.json' });
    if (signature) {
      archive.append(signature, { name: 'manifest.sig' });
    }

    // Append PDF
    archive.append(pdfBuffer, { name: 'report.pdf' });

    // Append Files
    for (const file of files) {
      try {
        const fileStream = await downloadStream(file.storageKey);
        archive.append(fileStream as NodeJS.ReadableStream, { name: `evidence/${file.originalFileName}` });
      } catch (err) {
        console.error(`Failed to stream file ${file.id} to export`, err);
      }
    }

    await archive.finalize();
    await uploadPromise;

    // 8. Anchor on Ledger (Fire & Forget)
    let ledgerAnchorId: string | undefined;
    try {
      const anchorResp = await anchorOnLedger({
        type: 'EXPORT_MANIFEST',
        resourceType: 'CaseExport',
        resourceId: record.id,
        payloadHash: manifestHash
      });
      ledgerAnchorId = anchorResp?.id;
    } catch (err) {
      console.warn('Failed to anchor export on ledger immediately', err);
    }

    // 9. Update Record
    record = await prisma.caseExport.update({
      where: { id: record.id },
      data: {
        status: 'COMPLETED',
        storageKey: zipKey,
        manifestHash,
        ed25519Signature: signature,
        signingKeyFingerprint: fingerprint,
        ledgerAnchorId: ledgerAnchorId || null,
        completedAt: new Date(),
      }
    });

    // 10. Audit
    await audit.record({
      action: 'EXPORT',
      actorType: 'USER',
      userId,
      caseId,
      resourceType: 'CaseExport',
      resourceId: record.id,
      outcome: 'SUCCESS',
    });

    return record;
  } catch (error) {
    const errStr = error instanceof Error ? error.message : 'Unknown error';
    await prisma.caseExport.update({
      where: { id: record.id },
      data: {
        status: 'FAILED',
        errorMessage: errStr,
      }
    });
    
    await audit.record({
      action: 'EXPORT',
      actorType: 'USER',
      userId,
      caseId,
      resourceType: 'CaseExport',
      resourceId: record.id,
      outcome: 'ERROR',
      metadata: { error: errStr }
    });

    throw error;
  }
}
