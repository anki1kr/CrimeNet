"""Fix executeImportCsv in graph-write-executor.service.ts properly"""
with open('server/src/nl-query/graph-write-executor.service.ts', 'r', encoding='utf-8') as f:
    text = f.read()

import re

# Find executeImportCsv function body
execute_import_csv = """async function executeImportCsv(proposal: Extract<WriteProposal, { type: 'ImportCsv' }>, approvedByUserId: string, caseId: string) {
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

text = re.sub(r'async function executeImportCsv\(proposal: Extract<WriteProposal, \{ type: \'ImportCsv\' \}>, approvedByUserId: string, caseId: string\) \{.*?(?=\nexport async function)', execute_import_csv + '\n\n', text, flags=re.DOTALL)

with open('server/src/nl-query/graph-write-executor.service.ts', 'w', encoding='utf-8') as f:
    f.write(text)
