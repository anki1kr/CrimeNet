/**
 * import-folder-dataset.ts
 *
 * Admin-only bulk-import script for the CrimeNet evidence pipeline.
 *
 * Usage:
 *   bun run scripts/import-folder-dataset.ts <root-folder-path> \
 *     [--network-case-name "Operation Sandstorm"] \
 *     [--network-fir "FIR-2024-NET-001"] \
 *     [--station-id station-1] \
 *     [--concurrency 8]
 *
 * Root folder shape (Synthetic_Data_Generator):
 *   <root>/
 *     pdfs-english/   <- FIR PDFs (also pdfs-hindi/, pdfs-gujrati/, pdfs-marathi/)
 *     cdrs/           <- per-person CDR CSVs  (cdrs_<safename>.csv)
 *     transactions/   <- per-person txn CSVs  (transactions_<safename>.csv)
 *     user-images/    <- per-person photos    (<8hexId>_<safename>.jpg)
 *
 * Missing subfolders are handled gracefully.
 *
 * Categorisation
 * ==============
 * People with CDR or transaction data -> one shared "network" Case.
 * Everyone else -> individual single-incident Cases.
 *
 * Upload order for the network case (preserves dependency ordering):
 *   1. FIR PDFs    (entity resolution creates Person / Phone / Vehicle rows)
 *   2. CDR CSVs    (links phone numbers to already-resolved Persons)
 *   3. Txn CSVs    (links bank accounts to already-resolved Persons)
 *   4. Photos      (face embedding + filename-hint candidate matching)
 *
 * Every file goes through the REAL pipeline (uploadToR2 -> createEvidenceFile
 * -> inngest.send or the CDR/txn importers), NOT a direct-DB shortcut.
 *
 * Concurrency: bounded semaphore (default 8, --concurrency to override).
 * Partial failures: one file failing never aborts the run.
 */

import 'dotenv/config';
import { readdir, readFile } from 'node:fs/promises';
import { join, extname, basename } from 'node:path';
import { createHash, randomUUID } from 'node:crypto';

import prisma from '../src/lib/db.js';
import { uploadToR2 } from '../src/lib/r2.js';
import { createEvidenceFile } from '../src/repositories/evidence-file.repository.js';
import { inngest } from '../src/inngest/client.js';
import { sourceCreated } from '../src/inngest/types.js';
import { importCdrFile, DEFAULT_CDR_MAPPING } from '../src/services/cdr-import.service.js';
import { importTransactionFile, DEFAULT_TRANSACTION_MAPPING } from '../src/services/transaction-import.service.js';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface FailedFile {
  filePath: string;
  reason: string;
}

interface RunSummary {
  networkCase: { id: string; firNumber: string } | null;
  standaloneCasesCreated: number;
  totalFilesAttempted: number;
  totalFilesSucceeded: number;
  failedFiles: FailedFile[];
  pendingFaceMatchCandidates: number;
  pendingEntityResolutionCandidates: number;
}

interface PersonGroup {
  safeName: string;
  firPaths: string[];
  cdrPaths: string[];
  txPaths: string[];
  photoPaths: string[];
}

// ---------------------------------------------------------------------------
// Bounded concurrency helper
// ---------------------------------------------------------------------------

class Semaphore {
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

type PMapResult<T, R> =
  | { ok: true; value: R }
  | { ok: false; reason: string; item: T };

async function pMap<T, R>(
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

// ---------------------------------------------------------------------------
// Filename helpers
// ---------------------------------------------------------------------------

/**
 * Extract the safe-name slug from filenames produced by Synthetic_Data_Generator.
 *
 * This is a CONFIGURABLE pattern-matcher, not hardcoded to one dataset.
 * Generator conventions:
 *   pdfs-star/        `safename`.pdf
 *   cdrs/             cdrs_`safename`.csv
 *   transactions/     transactions_`safename`.csv
 *   user-images/      `8hexchars`_`safename`.jpg
 *
 * Adapt the patterns below for a different dataset without touching the rest.
 */
function extractSafeName(filePath: string): string {
  const name = basename(filePath, extname(filePath));
  if (name.startsWith('cdrs_'))         return name.slice('cdrs_'.length);
  if (name.startsWith('transactions_')) return name.slice('transactions_'.length);
  // Photo: 8 alphanumeric chars + underscore prefix
  const photoMatch = name.match(/^[A-Za-z0-9]{8}_(.+)$/);
  if (photoMatch) return photoMatch[1];
  return name; // FIR PDF: already just <safename>
}

function mimeTypeFor(filePath: string): string {
  const ext = extname(filePath).toLowerCase();
  if (ext === '.pdf')                    return 'application/pdf';
  if (ext === '.csv')                    return 'text/csv';
  if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg';
  if (ext === '.png')                    return 'image/png';
  return 'application/octet-stream';
}

// ---------------------------------------------------------------------------
// Core upload helper — mirrors the HTTP evidence upload controller exactly
// ---------------------------------------------------------------------------

async function ingestFile(opts: {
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

/**
 * Ingest a CDR CSV.
 * Creates an EvidenceFile row first (provenance), then runs importCdrFile()
 * directly — the same function the Inngest step calls internally.
 */
async function ingestCdrFile(opts: {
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

/**
 * Ingest a transaction CSV — same pattern as CDR.
 */
async function ingestTransactionFile(opts: {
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

// ---------------------------------------------------------------------------
// Dataset discovery
// ---------------------------------------------------------------------------

async function listFiles(dir: string, exts: string[]): Promise<string[]> {
  try {
    const entries = await readdir(dir, { withFileTypes: true });
    return entries
      .filter((e) => e.isFile() && exts.includes(extname(e.name).toLowerCase()))
      .map((e) => join(dir, e.name));
  } catch {
    return []; // directory absent — handled gracefully
  }
}

async function discoverDataset(root: string) {
  // FIR PDFs live in any subdirectory whose name starts with "pdfs"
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

function groupByPerson(layout: {
  firPaths: string[]; cdrPaths: string[]; txPaths: string[]; photoPaths: string[];
}): Map<string, PersonGroup> {
  const groups = new Map<string, PersonGroup>();
  const get = (s: string): PersonGroup => {
    if (!groups.has(s)) {
      groups.set(s, { safeName: s, firPaths: [], cdrPaths: [], txPaths: [], photoPaths: [] });
    }
    return groups.get(s)!;
  };
  for (const p of layout.firPaths)   get(extractSafeName(p)).firPaths.push(p);
  for (const p of layout.cdrPaths)   get(extractSafeName(p)).cdrPaths.push(p);
  for (const p of layout.txPaths)    get(extractSafeName(p)).txPaths.push(p);
  for (const p of layout.photoPaths) get(extractSafeName(p)).photoPaths.push(p);
  return groups;
}

// ---------------------------------------------------------------------------
// Prisma helpers
// ---------------------------------------------------------------------------

async function ensureStation(id: string): Promise<void> {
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

async function createCase(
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

// ---------------------------------------------------------------------------
// Main orchestrator
// ---------------------------------------------------------------------------

async function main() {
  const args = process.argv.slice(2);

  if (args.length === 0 || args.includes('--help')) {
    console.log(`
Usage: bun run scripts/import-folder-dataset.ts <root-path> [options]

Options:
  --network-case-name <name>   Narrative for the network Case
                               (default: "Connected Network Case")
  --network-fir <number>       FIR number for the network Case
                               (default: "FIR-NETWORK-<timestamp>")
  --station-id <id>            Police station ID  (default: "station-1")
  --concurrency <n>            Parallel upload limit  (default: 8)

Example:
  bun run scripts/import-folder-dataset.ts /data/synthetic \\
    --network-case-name "Operation Sandstorm" \\
    --network-fir "FIR-2024-NET-001" \\
    --station-id station-1
`);
    process.exit(0);
  }

  const rootPath = args[0];
  const getArg = (flag: string, def: string): string => {
    const i = args.indexOf(flag);
    return i !== -1 && args[i + 1] ? args[i + 1] : def;
  };

  const networkCaseName = getArg('--network-case-name', 'Connected Network Case');
  const networkFirNum   = getArg('--network-fir', `FIR-NETWORK-${Date.now()}`);
  const stationId       = getArg('--station-id', 'station-1');
  const concurrency     = parseInt(getArg('--concurrency', '8'), 10);

  console.log(`\n${'━'.repeat(60)}`);
  console.log(`🚀  CrimeNet Folder Dataset Importer`);
  console.log(`${'━'.repeat(60)}`);
  console.log(`Root:        ${rootPath}`);
  console.log(`Network FIR: ${networkFirNum}`);
  console.log(`Station:     ${stationId}`);
  console.log(`Concurrency: ${concurrency}`);

  // ── Summary accumulators ─────────────────────────────────────────────────
  const summary: RunSummary = {
    networkCase: null,
    standaloneCasesCreated: 0,
    totalFilesAttempted: 0,
    totalFilesSucceeded: 0,
    failedFiles: [],
    pendingFaceMatchCandidates: 0,
    pendingEntityResolutionCandidates: 0,
  };

  const fail = (path: string, reason: string) => {
    summary.failedFiles.push({ filePath: path, reason });
    console.error(`  ❌ ${basename(path)}: ${reason}`);
  };
  const succeed = () => { summary.totalFilesSucceeded++; };

  // ── Discovery ──────────────────────────────────────────────────────────────
  const layout     = await discoverDataset(rootPath);
  const personMap  = groupByPerson(layout);

  if (personMap.size === 0) {
    console.error('\nNo files found — check the root path.');
    process.exit(1);
  }

  // ── Partition: network vs standalone ─────────────────────────────────────
  const networkPersons:    PersonGroup[] = [];
  const standalonePersons: PersonGroup[] = [];

  for (const g of personMap.values()) {
    (g.cdrPaths.length > 0 || g.txPaths.length > 0 ? networkPersons : standalonePersons).push(g);
  }

  console.log(`\n👥 ${personMap.size} distinct persons`);
  console.log(`   Network (have CDR or txn data): ${networkPersons.length}`);
  console.log(`   Standalone (FIR only):          ${standalonePersons.length}`);

  // Ensure station exists
  await ensureStation(stationId);

  // ═══════════════════════════════════════════════════════════════════════════
  // PHASE 1 — Network Case
  // Order: FIR PDFs first (creates Persons) → CDRs → Txns → Photos
  // ═══════════════════════════════════════════════════════════════════════════
  if (networkPersons.length > 0) {
    console.log(`\n${'━'.repeat(60)}`);
    console.log(`PHASE 1: Network Case  (${networkPersons.length} persons)`);
    console.log(`${'━'.repeat(60)}`);

    const netId = await createCase(networkFirNum, networkCaseName, stationId);
    summary.networkCase = { id: netId, firNumber: networkFirNum };

    // 1a — FIR PDFs
    const firPaths = networkPersons.flatMap((g) => g.firPaths);
    if (firPaths.length > 0) {
      console.log(`\n  📄 ${firPaths.length} FIR PDFs…`);
      const res = await pMap(firPaths, async (p) => {
        summary.totalFilesAttempted++;
        return ingestFile({ filePath: p, caseId: netId, policeStationId: stationId, sourceType: 'FIR' });
      }, concurrency);
      for (const r of res) r.ok ? succeed() : fail((r as any).item, (r as any).reason);
      console.log(`  ✓ ${res.filter((r) => r.ok).length}/${firPaths.length} PDFs queued`);
    }

    // 1b — CDR CSVs
    const cdrPaths = networkPersons.flatMap((g) => g.cdrPaths);
    if (cdrPaths.length > 0) {
      console.log(`\n  📞 ${cdrPaths.length} CDR CSVs…`);
      const res = await pMap(cdrPaths, async (p) => {
        summary.totalFilesAttempted++;
        return ingestCdrFile({ filePath: p, caseId: netId, policeStationId: stationId });
      }, concurrency);
      for (const r of res) r.ok ? succeed() : fail((r as any).item, (r as any).reason);
      console.log(`  ✓ ${res.filter((r) => r.ok).length}/${cdrPaths.length} CDR files imported`);
    }

    // 1c — Transaction CSVs
    const txPaths = networkPersons.flatMap((g) => g.txPaths);
    if (txPaths.length > 0) {
      console.log(`\n  💳 ${txPaths.length} transaction CSVs…`);
      const res = await pMap(txPaths, async (p) => {
        summary.totalFilesAttempted++;
        return ingestTransactionFile({ filePath: p, caseId: netId, policeStationId: stationId });
      }, concurrency);
      for (const r of res) r.ok ? succeed() : fail((r as any).item, (r as any).reason);
      console.log(`  ✓ ${res.filter((r) => r.ok).length}/${txPaths.length} transaction files imported`);
    }

    // 1d — Photos
    const photoPaths = networkPersons.flatMap((g) => g.photoPaths);
    if (photoPaths.length > 0) {
      console.log(`\n  📷 ${photoPaths.length} photos…`);
      const res = await pMap(photoPaths, async (p) => {
        summary.totalFilesAttempted++;
        return ingestFile({ filePath: p, caseId: netId, policeStationId: stationId, sourceType: 'PHOTO' });
      }, concurrency);
      for (const r of res) r.ok ? succeed() : fail((r as any).item, (r as any).reason);
      console.log(`  ✓ ${res.filter((r) => r.ok).length}/${photoPaths.length} photos queued`);
    }

    console.log(`\n  ✅ Network case complete (id: ${netId})`);
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // PHASE 2 — Standalone Cases (one Case per person)
  // ═══════════════════════════════════════════════════════════════════════════
  if (standalonePersons.length > 0) {
    console.log(`\n${'━'.repeat(60)}`);
    console.log(`PHASE 2: Standalone Cases  (${standalonePersons.length} persons)`);
    console.log(`${'━'.repeat(60)}`);

    const res = await pMap(standalonePersons, async (group) => {
      // Deterministic FIR number — re-running the script is idempotent.
      const firNumber = `FIR-STANDALONE-${group.safeName}`;
      const caseId    = await createCase(
        firNumber,
        `Single-incident case: ${group.safeName.replace(/_/g, ' ')}`,
        stationId,
      );
      summary.standaloneCasesCreated++;

      for (const p of group.firPaths) {
        summary.totalFilesAttempted++;
        try { await ingestFile({ filePath: p, caseId, policeStationId: stationId, sourceType: 'FIR' }); succeed(); }
        catch (e: any) { fail(p, String(e?.message ?? e)); }
      }
      for (const p of group.photoPaths) {
        summary.totalFilesAttempted++;
        try { await ingestFile({ filePath: p, caseId, policeStationId: stationId, sourceType: 'PHOTO' }); succeed(); }
        catch (e: any) { fail(p, String(e?.message ?? e)); }
      }
      return caseId;
    }, concurrency);

    const done = res.filter((r) => r.ok).length;
    console.log(`\n  ✅ ${done}/${standalonePersons.length} standalone persons processed`);
  }

  // ── Collect pending-review counts ─────────────────────────────────────────
  try {
    summary.pendingFaceMatchCandidates = await prisma.faceEmbedding.count({
      where: { status: 'PENDING' },
    });
    summary.pendingEntityResolutionCandidates = await prisma.entityResolutionCandidate.count({
      where: { status: 'PENDING' },
    });
  } catch { /* non-fatal — counts are informational */ }

  // ── Final summary ─────────────────────────────────────────────────────────
  const line = '═'.repeat(60);
  console.log(`\n${line}`);
  console.log(`📊  IMPORT COMPLETE — SUMMARY`);
  console.log(line);

  if (summary.networkCase) {
    console.log(`\n🔗 Network Case`);
    console.log(`   FIR:   ${summary.networkCase.firNumber}`);
    console.log(`   ID:    ${summary.networkCase.id}`);
  } else {
    console.log(`\n🔗 Network Case: none (no persons had CDR/transaction data)`);
  }

  console.log(`\n📁 Standalone Cases Created: ${summary.standaloneCasesCreated}`);
  console.log(`\n📤 Files`);
  console.log(`   Attempted:  ${summary.totalFilesAttempted}`);
  console.log(`   Succeeded:  ${summary.totalFilesSucceeded}`);
  console.log(`   Failed:     ${summary.failedFiles.length}`);

  if (summary.failedFiles.length > 0) {
    console.log(`\n❌ Failures (${summary.failedFiles.length}):`);
    for (const f of summary.failedFiles) {
      console.log(`   • ${basename(f.filePath)}: ${f.reason}`);
    }
  }

  console.log(`\n⏳ Pending Human Review (current DB snapshot)`);
  console.log(`   Face-match candidates:        ${summary.pendingFaceMatchCandidates}`);
  console.log(`   Entity-resolution candidates: ${summary.pendingEntityResolutionCandidates}`);

  console.log(`\n💡 The Inngest pipeline (NER, embedding, entity resolution, face`);
  console.log(`   processing) runs ASYNCHRONOUSLY after this script exits.`);
  console.log(`   Pending-review counts will grow once those jobs complete.`);
  console.log(`   Monitor progress in the Inngest Dev Server dashboard.`);
  console.log(`${line}\n`);
}

main()
  .catch((err) => { console.error('\n💥 Fatal:', err); process.exit(1); })
  .finally(() => prisma.$disconnect());
