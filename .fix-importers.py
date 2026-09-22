"""Fix TypeScript errors in importers"""

import re

# normalise-date.ts: parseInt arguments might be string | undefined
with open('server/src/importers/normalise-date.ts', 'r') as f:
    text = f.read()

text = text.replace("parseInt(parts[0], 10)", "parseInt(parts[0] ?? '', 10)")
text = text.replace("parseInt(parts[1], 10)", "parseInt(parts[1] ?? '', 10)")
with open('server/src/importers/normalise-date.ts', 'w') as f:
    f.write(text)

# normalise-misc.ts: match results possibly undefined/null
with open('server/src/importers/normalise-misc.ts', 'r') as f:
    text = f.read()

text = text.replace("vpaMatch[1]", "vpaMatch[1]!")
text = text.replace("upiRefMatch[1]", "upiRefMatch[1]!")
text = text.replace("neftRefMatch[1]", "neftRefMatch[1]!")
text = text.replace("rtgsRefMatch[1]", "rtgsRefMatch[1]!")
text = text.replace("impsRefMatch[1]", "impsRefMatch[1]!")
text = text.replace("export interface CounterpartyInfo {\n  vpa: string | null;\n  upiRef: string | null;\n  neftRef: string | null;\n  rtgsRef: string | null;\n  impsRef: string | null;\n  counterpartyName: string | null;\n  mode: 'UPI' | 'NEFT' | 'RTGS' | 'IMPS' | 'CHEQUE' | 'ATM' | 'OTHER';\n}", "export interface CounterpartyInfo {\n  vpa?: string | null;\n  upiRef?: string | null;\n  neftRef?: string | null;\n  rtgsRef?: string | null;\n  impsRef?: string | null;\n  counterpartyName?: string | null;\n  mode: 'UPI' | 'NEFT' | 'RTGS' | 'IMPS' | 'CHEQUE' | 'ATM' | 'OTHER';\n}")
with open('server/src/importers/normalise-misc.ts', 'w') as f:
    f.write(text)

# normalise-phone.ts: d might be undefined
with open('server/src/importers/normalise-phone.ts', 'r') as f:
    text = f.read()

text = text.replace("let d = digits[i];", "let d = digits[i]!;")
text = text.replace("sum += d;", "sum += d!;")
text = text.replace("sum + digits[digits.length - 1]", "sum + digits[digits.length - 1]!")
with open('server/src/importers/normalise-phone.ts', 'w') as f:
    f.write(text)

# reader.ts: chardet.detect might return null or array
with open('server/src/importers/reader.ts', 'r') as f:
    text = f.read()
text = text.replace("const counts: Record<string, number> = {};", "const counts: Record<string, number> = {',':0, '|':0, ';':0, '\\t':0};")
with open('server/src/importers/reader.ts', 'w') as f:
    f.write(text)

# import.service.ts
with open('server/src/importers/import.service.ts', 'r') as f:
    text = f.read()
text = text.replace("const previewRows: (NormalisedCdrRow | NormalisedTxRow)[] = [];", "const previewRows: any[] = [];")
text = text.replace("const summary = file.importSummary as ImportCommitResult;", "const summary = file.importSummary as unknown as ImportCommitResult;")
text = text.replace("importSummary: summary as object,", "importSummary: summary as any,")
with open('server/src/importers/import.service.ts', 'w') as f:
    f.write(text)

# writer.ts
with open('server/src/importers/writer.ts', 'r') as f:
    text = f.read()
text = text.replace("import { Decimal } from '../generated/prisma/client.js';", "import Decimal from 'decimal.js';")
with open('server/src/importers/writer.ts', 'w') as f:
    f.write(text)

print('Importer TS fixed')
