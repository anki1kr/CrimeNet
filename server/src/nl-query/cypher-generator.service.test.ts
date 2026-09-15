import { describe, it, expect } from 'bun:test';

// Set process.env to bypass runtime validation errors in env.ts
process.env.OPENAI_API_KEY = 'test-key';
process.env.INTERNAL_SERVICE_KEY = 'test';
process.env.GATEWAY_SECRET_TOKEN = 'test';

import { validateCypherString } from './cypher-generator.service.js';

describe('validateCypherString', () => {
    it('accepts valid read-only cypher with valid labels', () => {
        expect(() => validateCypherString("MATCH (p:Person) RETURN p LIMIT 10")).not.toThrow();
        expect(() => validateCypherString("MATCH (p:Person)-[:CALLED]->(p2:Phone) RETURN p")).not.toThrow();
    });

    it('rejects write clauses', () => {
        expect(() => validateCypherString("CREATE (p:Person {name: 'john'})")).toThrow(/forbidden clauses/);
        expect(() => validateCypherString("MATCH (p:Person) DELETE p")).toThrow(/forbidden clauses/);
        expect(() => validateCypherString("MERGE (p:Person)")).toThrow(/forbidden clauses/);
        expect(() => validateCypherString("MATCH (p:Person) SET p.name = 'x'")).toThrow(/forbidden clauses/);
    });

    it('rejects unknown schema labels/relationships', () => {
        expect(() => validateCypherString("MATCH (a:Alien) RETURN a")).toThrow(/unknown schema element/);
        expect(() => validateCypherString("MATCH (p:Person)-[:UNKNOWN_REL]->(p2) RETURN p")).toThrow(/unknown schema element/);
    });
});
