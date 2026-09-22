with open('server/src/nl-query/graph-write-executor.service.ts', 'r', encoding='utf-8') as f:
    text = f.read()

import re

# We know the exact body of validatePostgresCaseLinks
to_remove = """async function validatePostgresCaseLinks(proposal: WriteProposal, caseId: string) {
    if (proposal.type === 'LinkPersonToEvidence') {
        const p = await prisma.personCase.findFirst({ where: { personId: proposal.personId, caseId } });
        if (!p) throw new Error(`Validation failed: Person ${proposal.personId} does not belong to case ${caseId} or does not exist.`);
        const e = await prisma.evidenceFile.findFirst({ where: { id: proposal.evidenceFileId, caseId } });
        if (!e) throw new Error(`Validation failed: EvidenceFile ${proposal.evidenceFileId} does not belong to case ${caseId} or does not exist.`);
    } else if (proposal.type === 'LinkPersonToPerson') {
        const pA = await prisma.personCase.findFirst({ where: { personId: proposal.personAId, caseId } });
        if (!pA) throw new Error(`Validation failed: Person A ${proposal.personAId} does not belong to case ${caseId} or does not exist.`);
        const pB = await prisma.personCase.findFirst({ where: { personId: proposal.personBId, caseId } });
        if (!pB) throw new Error(`Validation failed: Person B ${proposal.personBId} does not belong to case ${caseId} or does not exist.`);
    } else if (proposal.type === 'LinkPersonToAsset') {
        const p = await prisma.personCase.findFirst({ where: { personId: proposal.personId, caseId } });
        if (!p) throw new Error(`Validation failed: Person ${proposal.personId} does not belong to case ${caseId} or does not exist.`);
    }
}"""

# Sometimes backticks are interpolated, so doing a rough replace is better:
text = re.sub(r'async function validatePostgresCaseLinks\(proposal: WriteProposal, caseId: string\) \{.*?\}\n\}\n', '', text, flags=re.DOTALL)
text = text.replace('await validatePostgresCaseLinks(proposal, caseId);', '')
text = text.replace("import { importCdrFile } from '../services/cdr-import.service.js';", "")
text = text.replace("import { importTransactionFile } from '../services/transaction-import.service.js';", "")

old_exec = r"async function executeImportCsv\(proposal: Extract<WriteProposal, \{ type: 'ImportCsv' \}>, approvedByUserId: string, caseId: string\) \{[\s\S]*?return result;\n\}"
new_exec = """async function executeImportCsv(proposal: Extract<WriteProposal, { type: 'ImportCsv' }>, approvedByUserId: string, caseId: string) {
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
text = re.sub(old_exec, new_exec, text)

# Just in case there is a lone '}' from previous bad regex:
text = re.sub(r'\n\}\n\nasync function executeLinkPersonToEvidence', '\n\nasync function executeLinkPersonToEvidence', text)

with open('server/src/nl-query/graph-write-executor.service.ts', 'w', encoding='utf-8') as f:
    f.write(text)

