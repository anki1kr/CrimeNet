import re

# 1. fix link-entities.step.ts
with open('server/src/inngest/steps/link-entities.step.ts', 'r', encoding='utf-8') as f:
    text = f.read()
text = re.sub(r'imei:.*?,\n', '', text)
with open('server/src/inngest/steps/link-entities.step.ts', 'w', encoding='utf-8') as f:
    f.write(text)

# 2. fix reader.ts
with open('server/src/importers/reader.ts', 'r', encoding='utf-8') as f:
    text = f.read()
text = text.replace('const parser = csvParse(Buffer.from(decoded), {', 'const parser = csvParse(decoded, {')
with open('server/src/importers/reader.ts', 'w', encoding='utf-8') as f:
    f.write(text)

# 3. fix graph-write-executor.service.ts missing import
with open('server/src/nl-query/graph-write-executor.service.ts', 'r', encoding='utf-8') as f:
    text = f.read()
if "import { commitImport }" not in text:
    text = text.replace("import { logAuditAction } from '../audit/audit.service.js';", "import { logAuditAction } from '../audit/audit.service.js';\nimport { commitImport } from '../importers/import.service.js';")
with open('server/src/nl-query/graph-write-executor.service.ts', 'w', encoding='utf-8') as f:
    f.write(text)

# 4. fix import.service.ts type error (w implicitly has any type)
with open('server/src/importers/import.service.ts', 'r', encoding='utf-8') as f:
    text = f.read()
text = text.replace("r.warnings.some((w)", "r.warnings.some((w: string)")
with open('server/src/importers/import.service.ts', 'w', encoding='utf-8') as f:
    f.write(text)
