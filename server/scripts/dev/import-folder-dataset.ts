// @ts-nocheck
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
import { basename } from 'node:path';
import prisma from '../../src/lib/db.js';
import {
  RunSummary,
  PersonGroup,
  pMap,
  ingestFile,
  ingestCdrFile,
  ingestTransactionFile,
  discoverDataset,
  groupByPerson,
  ensureStation,
  createCase
} from './import-utils.js';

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


