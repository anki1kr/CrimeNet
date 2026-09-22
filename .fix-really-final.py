import re

# 1. reader.ts
with open('server/src/importers/reader.ts', 'r', encoding='utf-8') as f:
    text = f.read()

text = text.replace("counts[a] >= counts[b]", "counts[a]! >= counts[b]!")
text = text.replace("await wb.xlsx.load(raw)", "await wb.xlsx.load(raw as any)")

with open('server/src/importers/reader.ts', 'w', encoding='utf-8') as f:
    f.write(text)

# 2. link-entities.step.ts
with open('server/src/inngest/steps/link-entities.step.ts', 'r', encoding='utf-8') as f:
    text = f.read()

text = re.sub(r'imei:.*?(\n)', r'\1', text)

with open('server/src/inngest/steps/link-entities.step.ts', 'w', encoding='utf-8') as f:
    f.write(text)

# 3. graph-write-executor.service.test.ts (Since validatePostgresCaseLinks is removed from prod, we should update the test to expect the neo4j graph failure instead of the postgres failure)
with open('server/src/nl-query/graph-write-executor.service.test.ts', 'r', encoding='utf-8') as f:
    text = f.read()

# the test expects "does not exist in Postgres". Let's change the test to mock the Neo4j session failure instead, because now we rely on MATCH failing and throwing 'Neo4j execution failed: Target nodes (Person or EvidenceFile) do not exist in the graph.'

neo4j_mock_test = """it('fails cleanly if entities do not exist in Postgres', async () => {
    // We now rely on neo4j MATCH failing when target nodes don't exist
    // Let's just mock the driver to return 0 records
    mockSession.executeWrite.mockImplementation(async (cb: any) => {
        return await cb({
            run: async () => ({ records: [] })
        });
    });
    
    let err: any;
    try {
        await executeGraphWriteProposal({
            type: 'LinkPersonToEvidence',
            personId: 'p-1',
            evidenceFileId: 'e-1',
            relationshipType: 'MENTIONED_IN',
            reasoning: 'test'
        }, 'u-1', 'c-1');
    } catch (e) {
        err = e;
    }
    expect(err).toBeDefined();
    expect(err.message).toMatch(/Target nodes.*?do not exist in the graph/);
});"""

old_test_pattern = r"it\('fails cleanly if entities do not exist in Postgres', async \(\) => \{[\s\S]*?\}\);"

text = re.sub(old_test_pattern, neo4j_mock_test, text)

with open('server/src/nl-query/graph-write-executor.service.test.ts', 'w', encoding='utf-8') as f:
    f.write(text)
