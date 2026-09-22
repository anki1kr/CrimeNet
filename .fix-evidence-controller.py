"""Fix evidence controller"""
with open('server/src/controllers/evidence.controller.ts', 'r', encoding='utf-8') as f:
    text = f.read()

text = text.replace('req.user!.id', '(req as any).user!.id')

if "import { asyncHandler }" not in text:
    text = "import { asyncHandler } from '../utils/async-handler.js';\n" + text

with open('server/src/controllers/evidence.controller.ts', 'w', encoding='utf-8') as f:
    f.write(text)
