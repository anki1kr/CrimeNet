import { previewImport, commitImport } from '../importers/import.service.js';
import { asyncHandler } from '../utils/async-handler.js';
import type { Request, Response } from 'express';
import { extname } from 'path';
import busboy from 'busboy';
import { getCaseById } from '../repositories/evidence-file.repository.js';
import { AppError } from '../types/app-error.js';
import { AppResponse } from '../types/app-response.js';
import { ingest } from '../evidence/evidence-intake.service.js';
import type { EvidenceSourceType } from '../generated/prisma/enums.js';
import type { ImportProfileDef } from '../importers/types.js';
import { evidenceSourceTypeSchema } from '../validations/evidence.validation.js';
import { importCommitBodySchema, importPreviewBodySchema } from '../validations/import.validation.js';
import { buildWorkingCopy } from '../dlp/working-copy.service.js';
import prisma from '../lib/db.js';
import { resolveEvidenceAccess } from '../access/access-grant.service.js';
import type { Role } from '../auth/policy/types.js';
import { issueViewerToken, consumeViewerToken } from '../dlp/viewer-token.service.js';
import { buildWatermarkText, renderTile } from '../dlp/watermark.service.js';
import { checkBudget, recordDownload } from '../dlp/download-budget.service.js';
import { checkTripwire } from '../dlp/tripwire.service.js';
import { checkNetworkFence } from '../dlp/network-fence.service.js';
import { createHash, randomUUID } from 'crypto';
import { audit } from '../audit/audit.service.js';
import { checkIntegrity } from '../evidence/evidence-integrity.service.js';
import { assertStillMayView } from '../evidence/evidence-access.js';
import { noteAuditCase } from '../middleware/audit.middleware.js';

export async function uploadEvidenceCases(req: Request, res: Response): Promise<void> {
  const caseId = req.params.caseId as string;
  if (!caseId) {
    throw AppError.badRequest(400, 'caseId is required');
  }

  const evidenceCase = await getCaseById(caseId);
  if (!evidenceCase) {
    throw AppError.notFound(404, `Case "${caseId}" not found.`);
  }

  // `sourceType` (CDR, BANK_STATEMENT, ...) comes in the query or as a field ahead of the files.
  const fromQuery = evidenceSourceTypeSchema.optional().parse(req.query.sourceType);
  let declaredType: string | undefined;

  const bb = busboy({ headers: req.headers, limits: { files: 20 }, defParamCharset: 'utf8' });
  
  const results: any[] = [];
  const errors: any[] = [];

  const promises: Promise<void>[] = [];

  bb.on('field', (name, value) => {
    if (name === 'sourceType') declaredType = value;
  });

  bb.on('file', (name, fileStream, info) => {
    const { filename, encoding, mimeType } = info;
    
    const sourceType = evidenceSourceTypeSchema.optional().safeParse(declaredType ?? fromQuery);
    if (!sourceType.success) {
      errors.push({ fileName: filename ?? '', error: 'Unknown sourceType' });
      fileStream.resume();
      return;
    }
    if (!filename) {
      errors.push({ fileName: '', error: 'The file has no name' });
      fileStream.resume();
      return;
    }

    // We sniff the stream via ingest
    const promise = ingest({
      user: req.session?.user,
      caseId,
      stream: fileStream,
      fileName: filename,
      declaredMime: mimeType,
      origin: 'UPLOAD',
      sourceType: sourceType.data as EvidenceSourceType | undefined,
    }).then((evidence) => {
      results.push({
        fileName: filename,
        evidenceFileId: evidence.id,
        status: evidence.processingStatus,
        sourceType: evidence.sourceType,
        duplicate: evidence.duplicate,
        suggestedSourceType: evidence.suggestedSourceType,
      });
    }).catch((err) => {
      errors.push({
        fileName: filename,
        error: err.message
      });
      // Drain stream to avoid blocking
      fileStream.resume();
    });

    promises.push(promise);
  });

  bb.on('error', (err: any) => {
    // Handling error
    errors.push({ error: err.message });
  });

  const uploadPromise = new Promise<void>((resolve, reject) => {
    bb.on('finish', () => {
      Promise.allSettled(promises).then(() => resolve());
    });
  });

  req.pipe(bb);
  await uploadPromise;

  if (errors.length > 0 && results.length === 0) {
    throw AppError.badRequest(400, `Upload failed: ${errors.map(e => e.error).join(', ')}`);
  }

  AppResponse.accepted(res, 'Files received and queued for processing.', {
    results,
    errors: errors.length > 0 ? errors : undefined
  });
}

export async function getEvidenceCases(req: Request, res: Response): Promise<void> {
  const caseId = req.params.caseId as string;
  const items = await prisma.evidenceFile.findMany({
    where: { caseId },
    orderBy: { uploadedAt: 'desc' },
    take: 50,
    // Where a file is kept is the server's business.
    omit: { storageKey: true }
  });

  AppResponse.ok(res, 'Evidence retrieved', { items });
}

export async function getEvidenceDetails(req: Request, res: Response): Promise<void> {
  const id = req.params.id as string;
  const sessionUser = req.session?.user as Record<string, unknown>;
  const user = {
    id: sessionUser.id as string,
    role: sessionUser.role as Role,
    policeStationId: sessionUser.policeStationId as string | undefined,
  };

  const access = await resolveEvidenceAccess(user, id, 'VIEW', { spendView: false });

  // Under a grant the file is read only through its watermarked pages: its name and kind are
  // enough to open them, and nothing read out of it goes along.
  if (access.via === 'access-grant') {
    const named = await prisma.evidenceFile.findUnique({
      where: { id },
      select: { id: true, caseId: true, originalFileName: true, detectedMimeType: true },
    });
    if (!named) throw AppError.notFound(404, 'Evidence not found');
    const { caseId, ...shown } = named;
    noteAuditCase(req, caseId);
    AppResponse.ok(res, 'Evidence retrieved', { evidence: shown, entities: [] });
    return;
  }

  const evidence = await prisma.evidenceFile.findUnique({
    where: { id },
    include: { artifacts: { omit: { storageKey: true } } },
    omit: { storageKey: true }
  });

  if (!evidence) {
    throw AppError.notFound(404, 'Evidence not found');
  }
  noteAuditCase(req, evidence.caseId);

  // What was read out of the file, for the officer to check against the page.
  const entities = await prisma.extractedEntity.findMany({
    where: { evidenceFileId: id },
    select: { id: true, label: true, text: true, confidence: true },
    orderBy: [{ label: 'asc' }, { start: 'asc' }],
    take: 200
  });

  // The ledger's own id of the fingerprint entry, which its proof is asked for by.
  const anchor = evidence.ledgerTxId
    ? await prisma.ledgerAnchor.findUnique({ where: { id: evidence.ledgerTxId }, select: { ledgerEntryId: true } })
    : null;

  AppResponse.ok(res, 'Evidence retrieved', {
    evidence: { ...evidence, ledgerEntryId: anchor?.ledgerEntryId ?? null },
    entities,
  });
}

/**
 * GET /api/evidence/:id/viewer-session
 * Issues a single-use viewer token. No bytes or URLs leave this response.
 * The token is used by the client to request individual page tiles.
 */
export async function getViewerSession(req: Request, res: Response): Promise<void> {
  const id = req.params.id as string;
  const sessionUser = req.session?.user as Record<string, unknown>;
  const userId = sessionUser.id as string;
  const role = sessionUser.role as Role;

  await resolveEvidenceAccess({ id: userId, role, policeStationId: sessionUser.policeStationId as string | undefined }, id, 'VIEW');

  const evidence = await prisma.evidenceFile.findUnique({
    where: { id },
    include: { case: { select: { classification: true, policeStation: { select: { name: true } } } } },
  });
  if (!evidence) throw AppError.notFound(404, 'Evidence not found');
  noteAuditCase(req, evidence.caseId);

  // Check tripwire (silent — does not block)
  await checkTripwire({ resourceType: 'EVIDENCE_FILE', resourceId: id, userId, userRole: role, action: 'VIEW' });

  const classification = evidence.case.classification;
  const ip = (req.ip ?? '0.0.0.0').replace('::ffff:', '');
  const sessionId = (req.session as any)?.session?.id ?? 'unknown';

  await checkNetworkFence({ userId, classification, ip });

  const watermarkText = buildWatermarkText({
    userName: sessionUser.name as string ?? 'Unknown',
    userEmail: sessionUser.email as string ?? 'unknown@unknown',
    stationName: evidence.case.policeStation?.name ?? 'Unknown Station',
    sessionShort: sessionId.slice(0, 8),
    ipHash: createHash('sha256').update(ip).digest('hex').slice(0, 8),
  });

  const mimeType = evidence.detectedMimeType ?? evidence.declaredMimeType;
  const totalPages = mimeType === 'application/pdf' ? 1 : 1; // Doc service returns per-page

  const session = await issueViewerToken({
    userId, evidenceFileId: id, sessionId, ip,
    userAgent: req.headers['user-agent'] ?? '',
    totalPages,
    watermarkLabel: watermarkText.split(' | ')[0] ?? '',
  });

  AppResponse.ok(res, 'Viewer session issued', {
    ...session,
    // No storageKey, no object-store URL
    classification,
    mimeType,
    fileName: evidence.originalFileName,
    isRestricted: classification === 'RESTRICTED',
  });
}

/**
 * GET /api/evidence/:id/tile/:page?token=<tokenId>
 * Validates token, fetches from R2 server-side, applies visible watermark,
 * returns PNG. No original bytes or URLs reach the browser.
 */
export async function getTile(req: Request, res: Response): Promise<void> {
  const id = req.params.id as string;
  const pageParam = req.params.page;
  const page = parseInt(Array.isArray(pageParam) ? pageParam[0] ?? '1' : (pageParam ?? '1'), 10);
  const rawToken = req.query.token;
  const tokenId: string | undefined = Array.isArray(rawToken)
    ? (rawToken[0] as string)
    : typeof rawToken === 'string' ? rawToken : undefined;
  const sessionUser = req.session?.user as Record<string, unknown>;
  const userId = sessionUser.id as string;

  if (!tokenId) throw AppError.badRequest(400, 'Viewer token required (query param: token).');

  const ip = (req.ip ?? '0.0.0.0').replace('::ffff:', '');
  const ua = req.headers['user-agent'] ?? '';

  const { evidenceFileId } = await consumeViewerToken({ tokenId, userId, ip, userAgent: ua });
  if (evidenceFileId !== id) throw AppError.forbidden(403, 'Token evidence mismatch.');

  const evidence = await prisma.evidenceFile.findUnique({
    where: { id },
    include: { case: { select: { classification: true, policeStation: { select: { name: true } } } } },
  });
  if (!evidence) throw AppError.notFound(404, 'Evidence not found');
  noteAuditCase(req, evidence.caseId);

  await assertStillMayView(
    { id: userId, role: sessionUser.role as Role, policeStationId: sessionUser.policeStationId as string | undefined },
    evidence,
  );

  const sessionId = (req.session as any)?.session?.id ?? 'unknown';
  const watermarkText = buildWatermarkText({
    userName: sessionUser.name as string ?? 'Unknown',
    userEmail: sessionUser.email as string ?? 'unknown@unknown',
    stationName: evidence.case.policeStation?.name ?? 'Unknown Station',
    sessionShort: sessionId.slice(0, 8),
    ipHash: createHash('sha256').update(ip).digest('hex').slice(0, 8),
  });

  const tileBuffer = await renderTile({
    storageKey: evidence.storageKey,
    page,
    watermarkText,
    classification: evidence.case.classification,
  });

  // Issue a NEW token for the next page (the old one is consumed)
  const nextToken = await issueViewerToken({
    userId, evidenceFileId: id, sessionId, ip, userAgent: ua,
    totalPages: 1, watermarkLabel: watermarkText.split(' | ')[0] ?? '',
  });

  res.set({
    'Content-Type': 'image/png',
    'Cache-Control': 'no-store, no-cache, must-revalidate',
    'X-Next-Viewer-Token': nextToken.tokenId,
    'X-Content-Type-Options': 'nosniff',
  });
  res.send(tileBuffer);
}

/**
 * GET /api/evidence/:id/download-working-copy
 * Downloads a watermarked working copy. Never alters the stored original.
 * Budget-gated, ledger-anchored, receipt-written.
 */
export async function downloadWorkingCopy(req: Request, res: Response): Promise<void> {
  const id = req.params.id as string;
  const sessionUser = req.session?.user as Record<string, unknown>;
  const userId = sessionUser.id as string;
  const role = sessionUser.role as Role;

  const accessResult = await resolveEvidenceAccess(
    { id: userId, role, policeStationId: sessionUser.policeStationId as string | undefined }, id, 'DOWNLOAD'
  );

  const evidence = await prisma.evidenceFile.findUnique({
    where: { id },
    include: { case: { select: { classification: true } } },
  });
  if (!evidence) throw AppError.notFound(404, 'Evidence not found');
  noteAuditCase(req, evidence.caseId);

  const classification = evidence.case.classification;
  const ip = (req.ip ?? '0.0.0.0').replace('::ffff:', '');

  await checkNetworkFence({ userId, classification, ip });
  await checkTripwire({ resourceType: 'EVIDENCE_FILE', resourceId: id, userId, userRole: role, action: 'DOWNLOAD' });

  const { stepUpRequired } = await checkBudget(userId, role, evidence.sizeBytes as bigint, classification);

  const sessionId = (req.session as any)?.session?.id ?? 'unknown';
  const { bytes, fileName, mimeType, watermarkId } = await buildWorkingCopy(evidence, userId, sessionId);

  const deliveredSha256 = createHash('sha256').update(bytes).digest('hex');

  await recordDownload({
    userId, evidenceFileId: id, caseId: evidence.caseId,
    grantId: accessResult.grantId ?? null,
    deliveredSha256, watermarkId,
    sizeBytes: BigInt(bytes.length), role, classification,
  });

  // Encodes names a header cannot carry as written (Hindi, quotes); sets a type that is replaced below.
  res.attachment(fileName);
  res.set({
    'Content-Type': mimeType,
    'Cache-Control': 'no-store',
    'X-Watermark': watermarkId ? 'invisible' : 'none',
    ...(watermarkId ? { 'X-Watermark-Id': watermarkId.slice(0, 8) } : {}),
    ...(stepUpRequired ? { 'X-Step-Up-Required': '1' } : {}),
  });
  res.send(bytes);
}

export async function verifyEvidence(req: Request, res: Response): Promise<void> {
  const id = req.params.id as string;
  const evidence = await prisma.evidenceFile.findUnique({ where: { id } });
  if (!evidence) {
    throw AppError.notFound(404, 'Evidence not found');
  }
  noteAuditCase(req, evidence.caseId);

  const result = await checkIntegrity(evidence);
  await audit.record({
    action: 'EVIDENCE_VERIFY',
    actorType: 'USER',
    outcome: 'SUCCESS',
    userId: (req.session?.user as { id?: string } | undefined)?.id,
    caseId: evidence.caseId,
    resourceType: 'evidence',
    resourceId: id,
    metadata: { verified: result.verified, stored: result.stored, ledger: result.ledger },
  });

  const message = result.verified
    ? 'The stored file matches its recorded fingerprint.'
    : 'The file could not be verified.';
  AppResponse.ok(res, message, result);
}

export async function reprocessEvidence(req: Request, res: Response): Promise<void> {
  const id = req.params.id as string;
  const evidence = await prisma.evidenceFile.findUnique({
    where: { id }
  });

  if (!evidence) throw AppError.notFound(404, 'Evidence not found');

  // We re-queue it by inserting into outbox
  await prisma.outboxEvent.create({
    data: {
      topic: 'evidence.received',
      payload: {
        evidenceFileId: evidence.id,
        caseId: evidence.caseId,
        storageKey: evidence.storageKey,
        mimeType: evidence.detectedMimeType,
        fileName: evidence.originalFileName,
        origin: evidence.origin,
        runId: randomUUID()
      }
    }
  });

  await prisma.evidenceFile.update({
    where: { id },
    data: { processingStatus: 'QUEUED' }
  });

  AppResponse.accepted(res, 'Evidence queued for reprocessing', { evidenceId: id });
}

export async function getEvidenceTimeline(req: Request, res: Response): Promise<void> {
  const id = req.params.id as string;
  const timeline = await prisma.evidenceStageLog.findMany({
    where: { evidenceFileId: id },
    orderBy: { startedAt: 'asc' }
  });

  AppResponse.ok(res, 'Evidence timeline retrieved', { timeline });
}

export const importPreviewController = asyncHandler(async (req: Request, res: Response) => {
  const id = req.params.id as string;
  if (!id) throw AppError.badRequest(400, 'id is required');
  const { mapping, profile, sourceType } = importPreviewBodySchema.parse(req.body ?? {});
  const result = await previewImport(id, mapping, profile as ImportProfileDef | undefined, sourceType);
  AppResponse.ok(res, 'Success', result);
});

export const importCommitController = asyncHandler(async (req: Request, res: Response) => {
  const id = req.params.id as string;
  if (!id) throw AppError.badRequest(400, 'id is required');
  const requesterId = (req.session?.user as { id?: string } | undefined)?.id;
  if (!requesterId) throw AppError.unauthorized(401, 'Sign in again to import this file');
  const { mapping, profileId, holderAccountId, sourceType, holderAccount } =
    importCommitBodySchema.parse(req.body ?? {});
  const result = await commitImport(id, mapping, null, requesterId, holderAccountId, {
    profileId,
    sourceType,
    holderAccount,
  });
  AppResponse.ok(res, 'Success', result);
});
