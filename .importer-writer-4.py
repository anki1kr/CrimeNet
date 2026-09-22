"""Write phase 4 files: API routes, controllers, and inngest step"""

# ── evidence.controller.ts (Update) ──────────────────────────────────────────
# Read current, insert importPreviewController and importCommitController

import re

with open('server/src/controllers/evidence.controller.ts', 'r', encoding='utf-8') as f:
    content = f.read()

import_statement = "import { previewImport, commitImport } from '../importers/import.service.js';\n"
if "import { previewImport" not in content:
    content = content.replace("import { EvidenceService", import_statement + "import { EvidenceService")

NEW_CONTROLLERS = """
export const importPreviewController = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const { mapping, profile } = req.body;
  const result = await previewImport(id, mapping, profile);
  AppResponse.ok(res, result);
});

export const importCommitController = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const { mapping, profileId, holderAccountId } = req.body;
  const requesterId = req.user!.id;
  const result = await commitImport(id, mapping, profileId, requesterId, holderAccountId);
  AppResponse.ok(res, result);
});
"""

if "export const importPreviewController" not in content:
    content += NEW_CONTROLLERS

with open('server/src/controllers/evidence.controller.ts', 'w', encoding='utf-8') as f:
    f.write(content)

# ── evidence.routes.ts (Update) ─────────────────────────────────────────────
with open('server/src/routes/evidence.routes.ts', 'r', encoding='utf-8') as f:
    rcontent = f.read()

import_controllers = ", importPreviewController, importCommitController"
if "importPreviewController" not in rcontent:
    rcontent = rcontent.replace("downloadEvidenceController", "downloadEvidenceController" + import_controllers)

NEW_ROUTES = """
router.post(
  '/:id/import/preview',
  requireAuth,
  requirePermission('evidence', 'upload'),
  importPreviewController,
);

router.post(
  '/:id/import/commit',
  requireAuth,
  requirePermission('evidence', 'upload'),
  importCommitController,
);
"""

if "importPreviewController" not in rcontent.split('requirePermission')[1]:
    rcontent += NEW_ROUTES

with open('server/src/routes/evidence.routes.ts', 'w', encoding='utf-8') as f:
    f.write(rcontent)

# ── process-tabular.step.ts (Update) ────────────────────────────────────────
PROCESS_STEP = """\
import prisma from '../../lib/db.js';
import { commitImport } from '../../importers/import.service.js';

export async function processTabularStep(input: { evidenceFileId: string; caseId: string; storageKey: string }) {
  const fileRecord = await prisma.evidenceFile.findUnique({
    where: { id: input.evidenceFileId },
    select: { sourceType: true, importProfileId: true }
  });

  if (!fileRecord?.sourceType) {
    throw new Error('Tabular pipeline requires a valid sourceType (CDR or BANK_STATEMENT)');
  }

  // If importSummary is already set, or if we have an explicit pipeline step here.
  // Note: the task mentions "The chat 'ImportCsv' proposal uses the same two endpoints; nothing is written before commit."
  // So the Inngest pipeline for tabular files might just mark it ready for mapping, or run auto-commit if profile is known.
  // We'll leave a hook here.
  if (fileRecord.importProfileId) {
    // If a profile was pre-selected, we could auto-commit, but normally user drives this.
    // We'll just return for now as it's driven by the HTTP API.
    return { status: 'Awaiting human-in-the-loop import mapping via UI' };
  }
  
  return { status: 'Awaiting human-in-the-loop import mapping via UI' };
}
"""

with open('server/src/inngest/steps/process-tabular.step.ts', 'w', encoding='utf-8') as f:
    f.write(PROCESS_STEP)

print('Phase 4 files updated')
