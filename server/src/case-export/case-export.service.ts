import prisma from '../lib/db.js';
import { ZipArchive } from 'archiver';
import * as crypto from 'crypto';
import { PassThrough } from 'stream';
import { env } from '../env.js';
import { buildExportManifest } from './export-manifest.service.js';
import { sha256Of } from './package-entries.js';
import { AppError } from '../types/app-error.js';
import { generatePdfReport } from './export-pdf.service.js';
import { uploadStream, downloadStream } from '../storage/object-store.js';
import { anchorManifest } from './package-anchor.js';
import { audit } from '../audit/audit.service.js';
import { logger } from '../utils/logger.js';
import type { Prisma } from '../generated/prisma/client.js';
import { protectedTextMask } from '../sensitive/protected-text.js';
import { dropDecoys } from '../dlp/tripwire-scope.js';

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

  // Whatever the package says about the case names no protected person. The files themselves are
  // the originals: changing them would break their hashes.
  let mask = (text: string) => text;
  try {
    mask = await protectedTextMask(caseId);

    // 2. Fetch Evidence Files
    const whereClause: Prisma.EvidenceFileWhereInput = { caseId };
    const picked = filters?.evidenceIds?.length ? filters.evidenceIds : null;
    if (picked) whereClause.id = { in: picked };
    const found = await prisma.evidenceFile.findMany({ where: whereClause });
    const files = await dropDecoys('EVIDENCE_FILE', found, (f) => f.id);

    // A signed list naming a file the package does not hold, or holds altered, proves nothing.
    for (const file of files) {
      const actual = await downloadStream(file.storageKey).then(sha256Of).catch(() => null);
      if (actual === null) throw AppError.conflict(409, `Export stopped: ${file.originalFileName} could not be read from storage.`);
      if (actual !== file.sha256Hash.toLowerCase()) {
        throw AppError.conflict(409, `Export stopped: ${file.originalFileName} no longer matches the hash recorded when it was uploaded.`);
      }
    }

    // 3. Fetch Audit Logs
    const auditLogs = await prisma.auditLog.findMany({
      where: {
        caseId,
        resourceType: { in: ['evidence', 'EvidenceFile'] },
        resourceId: { in: files.map(f => f.id) }
      },
      orderBy: { createdAt: 'asc' }
    });

    // 4. Build Manifest
    const { policeStation, ...officer } = await prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { id: true, name: true, role: true, policeStation: { select: { name: true } } },
    });
    const manifest = buildExportManifest(
      caseId,
      { exportId: record.id, requestedBy: { ...officer, station: policeStation?.name ?? null }, filters: { evidenceIds: picked } },
      files.map((f) => ({ ...f, originalFileName: mask(f.originalFileName) })),
      auditLogs.map((log) => ({ ...log, purpose: log.purpose && mask(log.purpose) })),
    );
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
        logger.error(err, '[case-export] failed to sign the manifest');
      }
    }

    // 6. Anchor the manifest first, so that the package can say where the ledger holds it
    const anchor = await anchorManifest(record.id, manifestHash);
    const pdfBuffer = await generatePdfReport(manifest, anchor);

    // 7. Create ZIP archive stream
    const archive = new ZipArchive({ zlib: { level: 9 } });
    const passThrough = new PassThrough();
    
    const zipKey = `exports/${caseId}/${record.id}.zip`;
    const uploadPromise = uploadStream(zipKey, passThrough, 'application/zip');
    
    archive.pipe(passThrough);
    archive.on('error', (err) => passThrough.destroy(err));

    try {
      // Append manifest and signature
      archive.append(manifestJson, { name: 'manifest.json' });
      if (signature) {
        archive.append(signature, { name: 'manifest.sig' });
      }

      archive.append(JSON.stringify(anchor, null, 2), { name: 'anchor.json' });

      // Append PDF
      archive.append(pdfBuffer, { name: 'report.pdf' });

      // Append Files, in the order the manifest lists them
      for (const [index, file] of files.entries()) {
        const fileStream = await downloadStream(file.storageKey);
        archive.append(fileStream, { name: `evidence/${manifest.files[index]!.packagedAs}` });
      }

      await archive.finalize();
    } catch (err) {
      passThrough.destroy(err as Error);
      await uploadPromise.catch(() => {});
      throw err;
    }
    await uploadPromise;

    // 8. Update Record
    record = await prisma.caseExport.update({
      where: { id: record.id },
      data: {
        status: 'COMPLETED',
        storageKey: zipKey,
        manifestHash,
        ed25519Signature: signature,
        signingKeyFingerprint: fingerprint,
        ledgerAnchorId: anchor.ledgerEntryId,
        completedAt: new Date(),
      }
    });

    // 9. Audit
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
    const errStr = mask(error instanceof Error ? error.message : 'Unknown error');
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

    throw error instanceof AppError ? AppError.conflict(error.statusCode, errStr) : error;
  }
}
