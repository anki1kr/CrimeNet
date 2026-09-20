// @ts-nocheck
import { describe, it, expect, mock, spyOn } from 'bun:test';

process.env.OPENAI_API_KEY = 'test-key';
process.env.INTERNAL_SERVICE_KEY = 'test';
process.env.GATEWAY_SECRET_TOKEN = 'test';

const mockPrisma = {
    person: {
        findMany: mock(() => Promise.resolve([]))
    }
};

mock.module('../lib/db.js', () => ({
    default: mockPrisma
}));

import { validateCypherString, resolveMentionsInCase } from './cypher-generator.service.js';

describe('validateCypherString', () => {
    it('accepts valid read-only cypher with valid labels and caseId', () => {
        expect(() => validateCypherString("MATCH (p:Person)-[r:CALLED]->(p2:Phone) WHERE r.caseId = $caseId RETURN p")).not.toThrow();
    });

    it('rejects query missing $caseId parameter when crossCase is not allowed', () => {
        expect(() => validateCypherString("MATCH (p:Person) RETURN p LIMIT 10", false)).toThrow(/missing the required \$caseId parameter/);
    });

    it('accepts query missing $caseId when crossCase is explicitly allowed', () => {
        expect(() => validateCypherString("MATCH (p:Person) RETURN p LIMIT 10", true)).not.toThrow();
    });

    it('rejects write clauses', () => {
        expect(() => validateCypherString("CREATE (p:Person {name: 'john'}) WHERE r.caseId = $caseId")).toThrow(/forbidden clauses/);
        expect(() => validateCypherString("MATCH (p:Person) DELETE p WHERE r.caseId = $caseId")).toThrow(/forbidden clauses/);
    });

    it('rejects unknown schema labels/relationships', () => {
        expect(() => validateCypherString("MATCH (a:Alien) WHERE r.caseId = $caseId RETURN a")).toThrow(/unknown schema element/);
    });
});

describe('resolveMentionsInCase', () => {
    it('resolves exact match alias correctly', async () => {
        mockPrisma.person.findMany.mockResolvedValue([
            { id: 'person-1', fullName: 'Robert Smith', aliases: ['Bob Smith'], identitySource: null, dateOfBirth: null, gender: null, status: 'UNIDENTIFIED', photoR2Key: null, createdAt: new Date(), updatedAt: new Date() }
        ] as any);

        const res = await resolveMentionsInCase("Give me links to Bob Smith", "case-1");
        expect(res.clarificationNeeded).toBeUndefined();
        expect(res.resolved).toHaveLength(1);
        expect(res.resolved[0].personId).toBe('person-1');
        expect(res.resolved[0].mention).toBe('Bob Smith');
    });

    it('resolves phonetic variant spelling correctly', async () => {
        mockPrisma.person.findMany.mockResolvedValue([
            { id: 'person-2', fullName: 'Rahul Kumar', aliases: [], identitySource: null, dateOfBirth: null, gender: null, status: 'UNIDENTIFIED', photoR2Key: null, createdAt: new Date(), updatedAt: new Date() }
        ] as any);

        const res = await resolveMentionsInCase("Who called Raahul Kumar?", "case-1");
        expect(res.clarificationNeeded).toBeUndefined();
        expect(res.resolved).toHaveLength(1);
        expect(res.resolved[0].personId).toBe('person-2');
        expect(res.resolved[0].mention).toBe('Raahul Kumar');
    });

    it('triggers clarification for ambiguous names', async () => {
        mockPrisma.person.findMany.mockResolvedValue([
            { id: 'person-3', fullName: 'John Doe', aliases: [], identitySource: null, dateOfBirth: null, gender: null, status: 'UNIDENTIFIED', photoR2Key: null, createdAt: new Date(), updatedAt: new Date() },
            { id: 'person-4', fullName: 'John Doe', aliases: ['Jon Doe'], identitySource: null, dateOfBirth: null, gender: null, status: 'UNIDENTIFIED', photoR2Key: null, createdAt: new Date(), updatedAt: new Date() }
        ] as any);

        const res = await resolveMentionsInCase("Give me connections for John Doe", "case-1");
        expect(res.resolved).toHaveLength(0);
        expect(res.clarificationNeeded).toContain("I found 2 people matching 'John Doe' in this case");
    });
});

