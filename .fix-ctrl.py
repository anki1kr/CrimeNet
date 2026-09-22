import re

with open('server/src/controllers/evidence.controller.ts', 'r', encoding='utf-8') as f:
    text = f.read()

import_statement = "import { previewImport, commitImport } from '../importers/import.service.js';\nimport { asyncHandler } from '../utils/async-handler.js';\n"
if "previewImport" not in text:
    text = import_statement + text

controllers = """
export const importPreviewController = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const { mapping, profile } = req.body;
  if (!id) throw AppError.badRequest(400, 'id is required');
  const result = await previewImport(id, mapping, profile);
  AppResponse.ok(res, result);
});

export const importCommitController = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const { mapping, profileId, holderAccountId } = req.body;
  if (!id) throw AppError.badRequest(400, 'id is required');
  const requesterId = (req as any).user!.id;
  const result = await commitImport(id, mapping, profileId, requesterId, holderAccountId);
  AppResponse.ok(res, result);
});
"""

if "importPreviewController" not in text:
    text += controllers

with open('server/src/controllers/evidence.controller.ts', 'w', encoding='utf-8') as f:
    f.write(text)
    
# Fix routes (in `evidence.routes.ts`)
with open('server/src/routes/evidence.routes.ts', 'r', encoding='utf-8') as f:
    rcontent = f.read()

# I wrote asyncHandler directly without executing the function. In express it needs `asyncHandler` properly mapped if it returns a promise. Wait, asyncHandler handles a function and returns RequestHandler.
# The previous TS error was: Argument of type 'RequestHandler<ParamsDictionary, any, any, ParsedQs, Record<string, any>>' is not assignable to parameter of type 'AsyncRequestHandler'.
# Wait, `importPreviewController` is ALREADY wrapped in `asyncHandler`! So `asyncHandler(importPreviewController)` is double wrapping.
rcontent = rcontent.replace("asyncHandler(importPreviewController)", "importPreviewController")
rcontent = rcontent.replace("asyncHandler(importCommitController)", "importCommitController")

with open('server/src/routes/evidence.routes.ts', 'w', encoding='utf-8') as f:
    f.write(rcontent)
