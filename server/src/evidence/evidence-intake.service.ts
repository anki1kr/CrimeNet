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

const ALLOWED_EXTS = ['.pdf', '.docx', '.doc', '.xlsx', '.xls', '.csv', '.txt', '.json', '.jpeg', '.jpg', '.png', '.webp', '.tiff', '.heic', '.svg'];
const ALLOWED_MIMES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-excel',
  'text/csv',
  'text/plain',
  'application/json',
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/tiff',
  'image/heic',
  'image/svg+xml'
];

/** How much of a file is read to work out what it really is. */
const HEAD_BYTES = 4100;

interface ScanResult {
  isInfected: boolean;
  details?: string;
}

/**
 * Feeds bytes to ClamAV as they arrive. A scanner that is configured but cannot answer is a
 * failure: a file nobody scanned must not be accepted as clean.
 */
function startVirusScan(host: string): { write(chunk: Buffer): void; end(): void; result: Promise<ScanResult> } {
  const socket = net.createConnection({ host, port: 3310 });
  // Queued before any data, so the command is always the first thing the scanner reads.
  socket.write('zINSTREAM\0');
  const frame = (length: number) => {
    const size = Buffer.alloc(4);
    size.writeUInt32BE(length, 0);
    return size;
  };
  const result = new Promise<ScanResult>((resolve, reject) => {
    let response = '';
    socket.on('data', (chunk) => {
      response += chunk.toString();
    });
    socket.on('end', () => {
      if (response.includes('FOUND')) resolve({ isInfected: true, details: response.trim() });
      else if (response.includes('OK')) resolve({ isInfected: false });
      else reject(AppError.serviceUnavailable(503, 'The virus scanner could not check this file'));
    });
    socket.on('error', (err) => {
      logger.error({ err }, 'ClamAV scan failed');
      reject(AppError.serviceUnavailable(503, 'The virus scanner is not reachable'));
    });
  });
  return {
    write(chunk) {
      socket.write(frame(chunk.length));
      socket.write(chunk);
    },
    end() {
      socket.write(frame(0));
    },
    result,
  };
}

/**
 * The first bytes of a stream. `ended` says the whole file is already in `head`: a short file
 * finishes while it is being read, and its `end` event will not fire a second time.
 */
function readHead(stream: Readable, want: number): Promise<{ head: Buffer; ended: boolean }> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    const done = (ended: boolean) => {
      stream.off('data', onData);
      stream.off('end', onEnd);
      stream.off('error', reject);
      resolve({ head: Buffer.concat(chunks), ended });
    };
    const onEnd = () => done(true);
    const onData = (chunk: Buffer) => {
      chunks.push(chunk);
      size += chunk.length;
      if (size >= want) {
        stream.pause();
        done(false);
      }
    };
    stream.on('data', onData);
    stream.once('end', onEnd);
    stream.once('error', reject);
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
  
  // 1. Sniff magic bytes from the start of the file
  const { head: headBuffer, ended } = await readHead(stream, HEAD_BYTES);
  let detectedMime = 'application/octet-stream';

  if (headBuffer.length > 0) {
    const typeInfo = await fileTypeFromBuffer(headBuffer);
    if (typeInfo) {
      detectedMime = typeInfo.mime;
    }
  }

  // Allow SVG text detection fallback
  const isText = !headBuffer.includes(0x00) && detectedMime === 'application/octet-stream';
  // Windows browsers report a .csv file as an Excel sheet.
  if (declaredMime === 'application/vnd.ms-excel' && extname(fileName).toLowerCase() === '.csv' && isText) {
    declaredMime = 'text/csv';
  }
  // Some systems send a .json file with no type or as plain bytes.
  if (extname(fileName).toLowerCase() === '.json' && isText && (!declaredMime || declaredMime === 'application/octet-stream' || declaredMime === 'text/json')) {
    declaredMime = 'application/json';
  }
  if (declaredMime === 'image/svg+xml' && headBuffer.toString().includes('<svg')) {
    detectedMime = 'image/svg+xml';
  } else if (declaredMime === 'text/csv' || declaredMime === 'text/plain' || declaredMime === 'application/json') {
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

  const hash256Stream = createHash('sha256');
  const hash512Stream = createHash('sha512');
  const s3UploadStream = new PassThrough();
  const scan = env.CLAMAV_HOST ? startVirusScan(env.CLAMAV_HOST) : null;
  let totalBytes = 0;

  const consume = (chunk: Buffer) => {
    totalBytes += chunk.length;
    hash256Stream.update(chunk);
    hash512Stream.update(chunk);
    s3UploadStream.write(chunk);
    scan?.write(chunk);
  };
  const finish = () => {
    s3UploadStream.end();
    scan?.end();
  };

  const evidenceFileId = randomUUID();
  const storageKey = `cases/${caseId}/evidence/${evidenceFileId}/original${ext}`;

  // Both readers start before any byte is written, so neither misses the beginning.
  const stored = Promise.all([
    scan ? scan.result : Promise.resolve<ScanResult>({ isInfected: false }),
    uploadStream(storageKey, s3UploadStream, detectedMime)
  ]);

  if (headBuffer.length > 0) consume(headBuffer);
  // A small file can finish while its type is being worked out, and `end` is not emitted twice.
  if (ended || stream.readableEnded) {
    finish();
  } else if (stream.errored) {
    s3UploadStream.destroy(stream.errored);
  } else {
    stream.on('data', consume);
    stream.on('end', finish);
    stream.on('error', (err) => s3UploadStream.destroy(err));
    stream.resume();
  }

  const [scanResult] = await stored;

  const sha256 = hash256Stream.digest('hex');
  const sha512 = hash512Stream.digest('hex');

  let suggested: EvidenceSourceType | undefined = undefined;
  const headStr = headBuffer.toString('utf-8').toLowerCase();
  
  if (detectedMime.startsWith('image/')) {
    suggested = 'PHOTO';
  } else if (detectedMime === 'application/json') {
    suggested = 'SOCIAL_MEDIA';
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
        const typed = await tx.evidenceFile.update({ where: { id: existing.id }, data: { sourceType } });
        return { ...typed, duplicate: true };
      }
      return { ...existing, duplicate: true };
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
            origin,
            runId: randomUUID()
          },
          status: 'PENDING'
        }
      });
    }

    return { ...evidence, duplicate: false };
  });
}
