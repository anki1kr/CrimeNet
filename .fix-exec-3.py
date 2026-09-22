import re
with open('server/src/nl-query/graph-write-executor.service.ts', 'r', encoding='utf-8') as f:
    text = f.read()

text = text.replace("import { importCdrFile } from '../services/cdr-import.service.js';", "")
text = text.replace("import { importTransactionFile } from '../services/transaction-import.service.js';", "")
if "import { commitImport }" not in text:
    text = text.replace("import { downloadAsBuffer } from '../storage/object-store.js';", "import { downloadAsBuffer } from '../storage/object-store.js';\nimport { commitImport } from '../importers/import.service.js';")

old_func = r"async function executeImportCsv\(proposal: Extract<WriteProposal, \{ type: 'ImportCsv' \}>, approvedByUserId: string, caseId: string\) \{[\s\S]*?return result;\n\}"

new_func = """async function executeImportCsv(proposal: Extract<WriteProposal, { type: 'ImportCsv' }>, approvedByUserId: string, caseId: string) {
    const e = await prisma.evidenceFile.findFirst({ where: { id: proposal.evidenceFileId, caseId } });
    if (!e) throw new Error(`Validation failed: EvidenceFile ${proposal.evidenceFileId} does not belong to case ${caseId} or does not exist.`);
    
    // In the new world, natural language import proposals rely on auto-detection or a default mapping.
    // In a real system we might require UI mapping first, but for AI workflow we pass empty mapping to use auto-detected profile.
    let result = await commitImport(proposal.evidenceFileId, {}, null, approvedByUserId, 'unknown-holder');
    
    await logAuditAction({
        userId: approvedByUserId,
        action: 'GRAPH_WRITE',
        resourceId: caseId,
        resourceType: 'case',
        caseId,
        metadata: { proposal, result }
    });
    
    return result;
}"""

text = re.sub(old_func, new_func, text)

# Check for validatePostgresCaseLinks logic left over
text = text.replace('await validatePostgresCaseLinks(proposal, caseId);', '')

# Remove validatePostgresCaseLinks function if it's there
text = re.sub(r'async function validatePostgresCaseLinks.*?\}\n', '', text, flags=re.DOTALL)

with open('server/src/nl-query/graph-write-executor.service.ts', 'w', encoding='utf-8') as f:
    f.write(text)
