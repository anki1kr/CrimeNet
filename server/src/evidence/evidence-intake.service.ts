import { Readable, PassThrough } from 'stream';
import { createHash } from 'crypto';
import net from 'net';
import { fileTypeFromBuffer } from 'file-type';
import { randomUUID } from 'crypto';
import { extname } from 'path';

import prisma from '../lib/db.js';
import { env } from '../env.js';
import { uploadStream } from '../storage/object-store.js';
import { AppError } from '../types/app-error.js';
import { logger } from '../utils/logger.js';
import type { EvidenceSourceType } from '../generated/prisma/enums.js';

type OriginType = 'UPLOAD' | 'CHAT' | 'BULK';

interface IngestArgs {
  user: any;
  caseId: string;
  stream: Readable;
  fileName: string;
  declaredMime: string;
  origin: OriginType;
  sourceType?: EvidenceSourceType;
}

const ALLOWED_EXTS = ['.pdf', '.docx', '.doc', '.xlsx', '.xls', '.csv', '.txt', '.jpeg', '.jpg', '.png', '.webp', '.tiff', '.heic', '.svg'];
const ALLOWED_MIMES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-excel',
  'text/csv',
  'text/plain',
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/tiff',
  'image/heic',
  'image/svg+xml'
];

async function scanStreamWithClamAV(stream: Readable): Promise<{ isInfected: boolean, details?: string }> {
  if (!env.CLAMAV_HOST) {
    return { isInfected: false };
  }
  
  return new Promise((resolve, reject) => {
    const socket = net.createConnection({ host: env.CLAMAV_HOST, port: 3310 });
    let response = '';
    
    socket.on('connect', () => {
      socket.write('zINSTREAM\0');
    });

    socket.on('data', (chunk) => {
      response += chunk.toString();
    });

    socket.on('end', () => {
      if (response.includes('OK')) {
        resolve({ isInfected: false });
      } else {
        resolve({ isInfected: true, details: response.trim() });
      }
    });

    socket.on('error', (err) => {
      logger.error({ err }, 'ClamAV scan failed');
      resolve({ isInfected: false }); // Skip on error if optional
    });

    stream.on('data', (chunk) => {
      const sizeBuffer = Buffer.alloc(4);
      sizeBuffer.writeUInt32BE(chunk.length, 0);
      socket.write(sizeBuffer);
      socket.write(chunk);
    });

    stream.on('end', () => {
      const sizeBuffer = Buffer.alloc(4);
      sizeBuffer.writeUInt32BE(0, 0);
      socket.write(sizeBuffer);
    });
    
    stream.on('error', (err) => {
      socket.destroy();
      reject(err);
    });
  });
}

export async function ingest({
  user,
  caseId,
  stream,
  fileName,
  declaredMime,
  origin,
  sourceType
}: IngestArgs) {
  
  // 1. Sniff magic bytes dynamically using peek logic
  const peekBuffer: Buffer[] = [];
  let bytesRead = 0;
  
  // Buffer first 4100 bytes for file-type detection (it usually needs ~4KB)
  const magicBytesPromise = new Promise<Buffer>((resolve, reject) => {
    const onData = (chunk: Buffer) => {
      peekBuffer.push(chunk);
      bytesRead += chunk.length;
      if (bytesRead >= 4100) {
        stream.removeListener('data', onData);
        stream.pause();
        resolve(Buffer.concat(peekBuffer));
      }
    };
    stream.on('data', onData);
    stream.on('end', () => {
      stream.removeListener('data', onData);
      resolve(Buffer.concat(peekBuffer));
    });
    stream.on('error', reject);
  });

  const headBuffer = await magicBytesPromise;
  let detectedMime = 'application/octet-stream';
  
  if (headBuffer.length > 0) {
    const typeInfo = await fileTypeFromBuffer(headBuffer);
    if (typeInfo) {
      detectedMime = typeInfo.mime;
    }
  }

  // Allow SVG text detection fallback
  if (declaredMime === 'image/svg+xml' && headBuffer.toString().includes('<svg')) {
    detectedMime = 'image/svg+xml';
  } else if (declaredMime === 'text/csv' || declaredMime === 'text/plain') {
    // text files don't have magic bytes always
    if (!headBuffer.includes(0x00)) {
      detectedMime = declaredMime; // assume text if no null bytes
    }
  }

  if (detectedMime !== declaredMime) {
    throw AppError.badRequest(400, `Type spoofing detected: declared ${declaredMime}, but detected ${detectedMime}`);
  }

  const ext = extname(fileName).toLowerCase();
  
  if (!ALLOWED_EXTS.includes(ext) || !ALLOWED_MIMES.includes(detectedMime)) {
    throw AppError.badRequest(400, `File type not allowed: ${detectedMime} (${ext})`);
  }

  // We paused the stream; now we unshift the read chunks back to the stream so it's fully readable
  if (headBuffer.length > 0) {
    stream.unshift(headBuffer);
  }
  stream.resume();

  // Create branches for the stream
  const hash256Stream = createHash('sha256');
  const hash512Stream = createHash('sha512');
  const s3UploadStream = new PassThrough();
  const clamAvStream = new PassThrough();
  let totalBytes = 0;

  stream.on('data', (chunk) => {
    totalBytes += chunk.length;
    hash256Stream.update(chunk);
    hash512Stream.update(chunk);
    s3UploadStream.write(chunk);
    clamAvStream.write(chunk);
  });

  stream.on('end', () => {
    s3UploadStream.end();
    clamAvStream.end();
  });
  
  stream.on('error', (err) => {
    s3UploadStream.destroy(err);
    clamAvStream.destroy(err);
  });

  const evidenceFileId = randomUUID();
  const storageKey = `cases/${caseId}/evidence/${evidenceFileId}/original${ext}`;

  // Execute in parallel: ClamAV and S3 upload
  const [scanResult, uploadedKey] = await Promise.all([
    scanStreamWithClamAV(clamAvStream),
    uploadStream(storageKey, s3UploadStream, detectedMime)
  ]);

  const sha256 = hash256Stream.digest('hex');
  const sha512 = hash512Stream.digest('hex');

  let suggested: EvidenceSourceType | undefined = undefined;
  const headStr = headBuffer.toString('utf-8').toLowerCase();
  
  if (detectedMime.startsWith('image/')) {
    suggested = 'PHOTO';
  } else if (headStr.includes('caller') || headStr.includes('imei') || headStr.includes('cell_id')) {
    suggested = 'CDR';
  } else if (headStr.includes('account') && (headStr.includes('balance') || headStr.includes('transaction') || headStr.includes('deposit'))) {
    suggested = 'BANK_STATEMENT';
  } else if (headStr.includes('first information report') || headStr.includes('police station')) {
    suggested = 'FIR';
  }

  // Deduplication & Transaction
  return await prisma.$transaction(async (tx) => {
    const existing = await tx.evidenceFile.findUnique({
      where: { caseId_sha256Hash: { caseId, sha256Hash: sha256 } }
    });

    if (existing) {
      // Return existing and omit creating outbox event. A type declared now fills an empty one.
      if (sourceType && !existing.sourceType) {
        return tx.evidenceFile.update({ where: { id: existing.id }, data: { sourceType } });
      }
      return existing;
    }

    const isQuarantined = scanResult.isInfected;
    let status: any = isQuarantined ? 'QUARANTINED' : 'UPLOADED';

    const evidence = await tx.evidenceFile.create({
      data: {
        id: evidenceFileId,
        caseId,
        originalFileName: fileName,
        declaredMimeType: declaredMime,
        detectedMimeType: detectedMime,
        sizeBytes: totalBytes,
        sha256Hash: sha256,
        sha512Hash: sha512,
        processingStatus: status,
        processingError: scanResult.details,
        storageKey,
        origin,
        sourceType: sourceType || null,
        suggestedSourceType: suggested,
        uploadedById: user?.id,
      }
    });

    // Only enqueue if not quarantined
    if (!isQuarantined) {
      await tx.outboxEvent.create({
        data: {
          topic: 'evidence.received',
          payload: {
            evidenceFileId,
            caseId,
            storageKey,
            mimeType: detectedMime,
            fileName: fileName,
            origin
          },
          status: 'PENDING'
        }
      });
    }

    return evidence;
  });
}
