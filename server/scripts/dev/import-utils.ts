// @ts-nocheck
import { readdir, readFile } from 'node:fs/promises';
import { join, extname, basename } from 'node:path';
import { createHash, randomUUID } from 'node:crypto';

import prisma from '../../src/lib/db.js';
import { uploadToR2 } from '../../src/lib/r2.js';
import { createEvidenceFile } from '../../src/repositories/evidence-file.repository.js';
import { inngest } from '../../src/inngest/client.js';
import { sourceCreated } from '../../src/inngest/types.js';
import { importCdrFile, DEFAULT_CDR_MAPPING } from '../../src/services/cdr-import.service.js';
import { importTransactionFile, DEFAULT_TRANSACTION_MAPPING } from '../../src/services/transaction-import.service.js';

export interface FailedFile {
  filePath: string;
  reason: string;
}

export interface RunSummary {
  networkCase: { id: string; firNumber: string } | null;
  standaloneCasesCreated: number;
  totalFilesAttempted: number;
  totalFilesSucceeded: number;
  failedFiles: FailedFile[];
  pendingFaceMatchCandidates: number;
  pendingEntityResolutionCandidates: number;
}

export interface PersonGroup {
  safeName: string;
  firPaths: string[];
  cdrPaths: string[];
  txPaths: string[];
  photoPaths: string[];
}

export class Semaphore {
  private queue: Array<() => void> = [];
  private running = 0;
  constructor(private readonly max: number) {}

  async acquire(): Promise<void> {
    if (this.running < this.max) { this.running++; return; }
    await new Promise<void>((res) => this.queue.push(res));
    this.running++;
  }

  release(): void {
    this.running--;
    this.queue.shift()?.();
  }
}

export type PMapResult<T, R> =
  | { ok: true; value: R }
  | { ok: false; reason: string; item: T };

export async function pMap<T, R>(
  items: T[],
  fn: (item: T) => Promise<R>,
  concurrency: number,
): Promise<PMapResult<T, R>[]> {
  const sem = new Semaphore(concurrency);
  return Promise.all(
    items.map(async (item): Promise<PMapResult<T, R>> => {
      await sem.acquire();
      try {
        const value = await fn(item);
        return { ok: true, value };
      } catch (err: any) {
        return { ok: false, reason: String(err?.message ?? err), item };
      } finally {
        sem.release();
      }
    }),
  );
}

export function extractSafeName(filePath: string): string {
  const name = basename(filePath, extname(filePath));
  if (name.startsWith('cdrs_'))         return name.slice('cdrs_'.length);
  if (name.startsWith('transactions_')) return name.slice('transactions_'.length);
  const photoMatch = name.match(/^[A-Za-z0-9]{8}_(.+)$/);
  if (photoMatch) return photoMatch[1];
  return name;
}

export function mimeTypeFor(filePath: string): string {
  const ext = extname(filePath).toLowerCase();
  if (ext === '.pdf')                    return 'application/pdf';
  if (ext === '.csv')                    return 'text/csv';
  if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg';
  if (ext === '.png')                    return 'image/png';
  return 'application/octet-stream';
}

export async function ingestFile(opts: {
  filePath: string;
  caseId: string;
  policeStationId: string;
  sourceType: 'FIR' | 'PHOTO';
}): Promise<string> {
  const { filePath, caseId, policeStationId, sourceType } = opts;
  const buffer     = await readFile(filePath);
  const fileName   = basename(filePath);
  const mimeType   = mimeTypeFor(filePath);
  const sha256Hash = createHash('sha256').update(buffer).digest('hex');
  const fileId     = randomUUID();
  const ext        = extname(fileName).toLowerCase() || '.bin';
  const r2Key      = `cases/${caseId}/evidence/${fileId}${ext}`;

  await uploadToR2(r2Key, buffer, mimeType);
  await createEvidenceFile({
    id: fileId, caseId, sourceType: sourceType as any,
    r2ObjectKey: r2Key, sha256Hash,
  });
  await inngest.send(sourceCreated.create({
    evidenceFileId: fileId, caseId, r2ObjectKey: r2Key,
    mimeType, fileName, policeStationId,
  }));

  return fileId;
}

export async function ingestCdrFile(opts: {
  filePath: string;
  caseId: string;
  policeStationId: string;
}): Promise<string> {
  const { filePath, caseId } = opts;
  const buffer     = await readFile(filePath);
  const sha256Hash = createHash('sha256').update(buffer).digest('hex');
  const fileId     = randomUUID();
  const r2Key      = `cases/${caseId}/evidence/${fileId}.csv`;

  await uploadToR2(r2Key, buffer, 'text/csv');
  await createEvidenceFile({
    id: fileId, caseId, sourceType: 'CDR' as any,
    r2ObjectKey: r2Key, sha256Hash,
  });
  await importCdrFile(buffer, caseId, fileId, DEFAULT_CDR_MAPPING);
  return fileId;
}

export async function ingestTransactionFile(opts: {
  filePath: string;
  caseId: string;
  policeStationId: string;
}): Promise<string> {
  const { filePath, caseId } = opts;
  const buffer     = await readFile(filePath);
  const sha256Hash = createHash('sha256').update(buffer).digest('hex');
  const fileId     = randomUUID();
  const r2Key      = `cases/${caseId}/evidence/${fileId}.csv`;

  await uploadToR2(r2Key, buffer, 'text/csv');
  await createEvidenceFile({
    id: fileId, caseId, sourceType: 'BANK_STATEMENT' as any,
    r2ObjectKey: r2Key, sha256Hash,
  });
  await importTransactionFile(buffer, caseId, fileId, DEFAULT_TRANSACTION_MAPPING);
  return fileId;
}

export async function listFiles(dir: string, exts: string[]): Promise<string[]> {
  try {
    const entries = await readdir(dir, { withFileTypes: true });
    return entries
      .filter((e) => e.isFile() && exts.includes(extname(e.name).toLowerCase()))
      .map((e) => join(dir, e.name));
  } catch {
    return [];
  }
}

export async function discoverDataset(root: string) {
  let firPaths: string[] = [];
  try {
    const entries = await readdir(root, { withFileTypes: true });
    const pdfDirs = entries
      .filter((e) => e.isDirectory() && e.name.toLowerCase().startsWith('pdfs'))
      .map((e) => join(root, e.name));
    for (const d of pdfDirs) firPaths.push(...await listFiles(d, ['.pdf']));
  } catch {
    console.warn(`Could not read root directory: ${root}`);
  }

  const cdrPaths   = await listFiles(join(root, 'cdrs'),        ['.csv']);
  const txPaths    = await listFiles(join(root, 'transactions'), ['.csv']);
  const photoPaths = await listFiles(join(root, 'user-images'), ['.jpg', '.jpeg', '.png']);

  console.log(`\n📁 Dataset discovered: ${root}`);
  console.log(`   FIR PDFs:       ${firPaths.length}`);
  console.log(`   CDR CSVs:       ${cdrPaths.length}`);
  console.log(`   Txn CSVs:       ${txPaths.length}`);
  console.log(`   Photos:         ${photoPaths.length}`);

  return { firPaths, cdrPaths, txPaths, photoPaths };
}

export function groupByPerson(layout: {
  firPaths: string[]; cdrPaths: string[]; txPaths: string[]; photoPaths: string[];
}): Map<string, PersonGroup> {
  const groups = new Map<string, PersonGroup>();
  const get = (s: string): PersonGroup => {
    if (!groups.has(s)) {
      groups.set(s, { safeName: s, firPaths: [], cdrPaths: [], txPaths: [], photoPaths: [] });
    }
    return groups.get(s)!;
  }
  for (const p of layout.firPaths)   get(extractSafeName(p)).firPaths.push(p);
  for (const p of layout.cdrPaths)   get(extractSafeName(p)).cdrPaths.push(p);
  for (const p of layout.txPaths)    get(extractSafeName(p)).txPaths.push(p);
  for (const p of layout.photoPaths) get(extractSafeName(p)).photoPaths.push(p);
  return groups;
}

export async function ensureStation(id: string): Promise<void> {
  const exists = await prisma.policeStation.findUnique({ where: { id } });
  if (!exists) {
    await prisma.policeStation.create({
      data: {
        id,
        name: 'Import Station',
        code: id.toUpperCase().slice(0, 10),
        district: 'Unknown',
        state: 'Unknown',
      },
    });
    console.log(`\n🏛  Created placeholder police station "${id}"`);
  }
}

export async function createCase(
  firNumber: string,
  narrative: string,
  policeStationId: string,
): Promise<string> {
  const existing = await prisma.case.findUnique({ where: { firNumber } });
  if (existing) {
    console.log(`ℹ  Reusing existing case "${firNumber}" (id: ${existing.id})`);
    return existing.id;
  }
  const c = await prisma.case.create({
    data: { firNumber, offenseType: 'Organised Crime', narrative, status: 'OPEN', policeStationId },
  });
  return c.id;
}


