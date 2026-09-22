"""Fix graph-write-executor.service.ts"""

with open('server/src/nl-query/graph-write-executor.service.ts', 'r', encoding='utf-8') as f:
    text = f.read()

text = text.replace("import { importCdrFile } from '../services/cdr-import.service.js';", "")
text = text.replace("import { importTransactionFile } from '../services/transaction-import.service.js';", "")
text = text.replace("import { downloadAsBuffer } from '../storage/object-store.js';", "import { downloadAsBuffer } from '../storage/object-store.js';\nimport { commitImport } from '../importers/import.service.js';")

execute_import_csv = """async function executeImportCsv(proposal: Extract<WriteProposal, { type: 'ImportCsv' }>, approvedByUserId: string, caseId: string) {
    const e = await prisma.evidenceFile.findFirst({ where: { id: proposal.evidenceFileId, caseId } });
    if (!e) throw new Error(`Validation failed: EvidenceFile ${proposal.evidenceFileId} does not belong to case ${caseId} or does not exist.`);
    
    // In the new world, natural language import proposals rely on auto-detection or a default mapping.
    // In a real system we might require UI mapping first, but for AI workflow we pass empty mapping to use auto-detected profile.
    let result = await commitImport(proposal.evidenceFileId, {}, null, approvedByUserId, 'unknown-holder');
    
    await logAuditAction({
        userId: approvedByUserId,
        action: 'GRAPH_WRITE',
        resourceId: proposal.evidenceFileId,
        resourceType: 'evidence',
        caseId,
        metadata: { proposal, result }
    });
    
    return result;
}"""

import re
text = re.sub(r'async function validatePostgresCaseLinks.*?\}\n', '', text, flags=re.DOTALL)

text = re.sub(r'async function executeImportCsv\(proposal: Extract<WriteProposal, \{ type: \'ImportCsv\' \}>, approvedByUserId: string, \ncaseId: string\) \{.*?(?=\nasync function|\nexport async function|\Z)', execute_import_csv + '\n', text, flags=re.DOTALL)
text = text.replace("await validatePostgresCaseLinks(proposal, caseId);", "")

with open('server/src/nl-query/graph-write-executor.service.ts', 'w', encoding='utf-8') as f:
    f.write(text)

# Fix link-entities.step.ts (imsi on Phone)
with open('server/src/inngest/steps/link-entities.step.ts', 'r', encoding='utf-8') as f:
    link_text = f.read()

# Remove imsi field from Phone upserts
link_text = re.sub(r'imsi:.*?,', '', link_text)
with open('server/src/inngest/steps/link-entities.step.ts', 'w', encoding='utf-8') as f:
    f.write(link_text)
