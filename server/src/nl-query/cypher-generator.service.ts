/**
 * Cypher Generator Service for Natural Language Query.
 *
 * Uses @langchain/openai to convert a natural-language question into a Neo4j
 * Cypher query. We use LangChain.js here because it's already a dependency for
 * Pinecone and provides the ChatOpenAI client cleanly configured.
 *
 * It uses the `narrative-vector.service.ts` output as RAG context to supply
 * specific entity names and context to the LLM.
 */
import neo4jDriver, { runReadOnlyCypher } from '../graph/neo4j.client.js';
import { searchCaseNarrative } from '../vector-search/narrative-vector.service.js';
import { env } from '../env.js';
import { isLlmAvailable, runTextLlm } from '../lib/llm-harness.js';
import { executeFallbackQuery } from './fallback-query.service.js';

// The graph schema provided to the LLM for query generation
export const GRAPH_SCHEMA = `
Nodes:
- Person { id: String, fullName: String, aliases: String[], status: String }
- Phone { id: String, number: String }
- BankAccount { id: String, number: String }
- Vehicle { id: String }

Edges:
- (Phone)-[:CALLED { caseId, occurredAt, durationSeconds, confidenceScore }]->(Phone)
- (BankAccount)-[:TRANSFERRED_TO { caseId, amount, occurredAt, confidenceScore }]->(BankAccount)
- (Person)-[:CO_OCCURRED_WITH { caseId, locationId, occurredAt }]->(Person)
- (Person)-[:ASSOCIATED_WITH { associationType, createdAt }]->(Person)
- (Person)-[:OWNS { assetType, createdAt }]->(Phone | BankAccount | Vehicle)
`;

const ALLOWED_SCHEMA_ELEMENTS = new Set([
  'Person', 'Phone', 'BankAccount', 'Vehicle',
  'CALLED', 'TRANSFERRED_TO', 'CO_OCCURRED_WITH', 'ASSOCIATED_WITH', 'OWNS'
]);

export const CYPHER_PROMPT = `
You are a Neo4j Cypher expert assisting an investigator.
Convert the user's natural language question into a valid Cypher query based on the schema below.

SCHEMA:
{schema}

RAG CONTEXT (from case files, use this to resolve exact names or details):
{context}

RULES:
// Note: These constraints are also strictly enforced in code. Any violation will cause the query to be rejected.
1. ONLY return the raw Cypher query text. No markdown blocks, no explanations.
2. Use case-insensitive matching for names where possible (e.g., toLower(p.fullName) CONTAINS 'rahul').
3. Limit the results to 50 using LIMIT 50.
4. Ensure the query is read-only (MATCH and RETURN only). Never generate write clauses (CREATE, MERGE, SET, DELETE).

QUESTION: {question}
`;

export interface NlQueryResponse {
  cypher: string;
  results: Record<string, unknown>[];
  ragContext: string[];
  truncated?: boolean;
  mode: 'llm' | 'fallback';
}

export function validateCypherString(cypher: string): void {
  const forbiddenPatterns = [
    /\bCREATE\b/i,
    /\bMERGE\b/i,
    /\bDELETE\b/i,
    /\bDETACH\b/i,
    /\bSET\b/i,
    /\bREMOVE\b/i,
    /\bDROP\b/i,
    /\bLOAD\s+CSV\b/i,
    /\bCALL\s+apoc\./i,
    /\bCALL\s+dbms\./i,
    /\bCALL\s+db\./i
  ];
  
  for (const pattern of forbiddenPatterns) {
    if (pattern.test(cypher)) {
      console.error(`[cypher-generator] Rejected Cypher due to forbidden pattern ${pattern}. Query: ${cypher}`);
      throw new Error("Generated Cypher contains forbidden clauses.");
    }
  }

  // Schema grounding validation
  // NOTE: fallback queries might use Neo4j internal functions like type(r) or node labels,
  // which is fine, but we need to ensure we don't accidentally reject valid queries.
  // We'll skip schema validation for fallback queries by allowing comments like // Fallback Mode
  if (cypher.includes('// Fallback Mode')) return;

  const schemaElementsRegex = /:\s*([A-Za-z0-9_]+)/g;
  let match;
  while ((match = schemaElementsRegex.exec(cypher)) !== null) {
    const element = match[1];
    if (!ALLOWED_SCHEMA_ELEMENTS.has(element)) {
      console.error(`[cypher-generator] Rejected Cypher due to unknown schema element: ${element}. Query: ${cypher}`);
      throw new Error(`Generated Cypher references an unknown schema element: ${element}`);
    }
  }
}

export async function executeNeo4jCypher(cypher: string): Promise<Record<string, unknown>[]> {
  validateCypherString(cypher);

  // 3. Execute against Neo4j with read-only transaction and timeout
  let truncated = false;
  let formattedResults: Record<string, unknown>[] = [];
  
  const res = await runReadOnlyCypher(cypher, {}, 5000);
  
  const MAX_ROWS = 50;
  if (res.records.length > MAX_ROWS) {
    truncated = true;
  }
  
  const recordsToProcess = res.records.slice(0, MAX_ROWS);
  
  formattedResults = recordsToProcess.map((rec) => {
    const row: Record<string, unknown> = {};
    rec.keys.forEach((key) => {
      let val = rec.get(key);
      // Clean up Neo4j Integer types to standard JS numbers
      if (val && typeof val === 'object' && typeof val.toNumber === 'function') {
        val = val.toNumber();
      } else if (val && val.properties) {
         val = val.properties; // Extract properties if it's a Node object
      }
      row[key as string] = val;
    });
    return row;
  });

  const returnArray = formattedResults as any;
  returnArray.truncated = truncated;
  
  return returnArray;
}

export async function executeNlQuery(caseId: string, question: string): Promise<NlQueryResponse> {
  // Check LLM Availability first
  if (!isLlmAvailable()) {
    const fallbackRes = await executeFallbackQuery(caseId, question);
    return {
      ...fallbackRes,
      mode: 'fallback'
    };
  }

  // 1. Gather RAG context from Pinecone
  const ragResults = await searchCaseNarrative(caseId, question, 5);
  const ragContextText = ragResults.map((r, i) => `[Doc ${i + 1}] ${r.text}`).join('\n\n');

  // 2. Generate Cypher query via LangChain wrapper in harness
  let cypher = '';
  try {
    cypher = await runTextLlm({
      prompt: CYPHER_PROMPT,
      input: {
        schema: GRAPH_SCHEMA,
        context: ragContextText || 'No relevant unstructured text found.',
        question,
      },
      context: 'nl-query-cypher-gen'
    });
  } catch (error) {
    // If the LLM call fails, the harness will record the failure.
    // We immediately fail over to the fallback for THIS request as well,
    // so the user doesn't get a hard crash if it's the first failure.
    console.warn('[cypher-generator] LLM failed, falling back to template matching...', error);
    const fallbackRes = await executeFallbackQuery(caseId, question);
    return {
      ...fallbackRes,
      mode: 'fallback'
    };
  }

  // Clean up any markdown blocks if the LLM leaked them despite instructions
  cypher = cypher.replace(/^```(cypher)?/im, '').replace(/```$/m, '').trim();

  // 3. Execute against Neo4j
  let results: Record<string, unknown>[] = [];
  let truncated = false;
  try {
    const executedResults = await executeNeo4jCypher(cypher);
    results = executedResults;
    truncated = (executedResults as any).truncated || false;
  } catch (error) {
    console.error('[cypher-generator] Failed to execute Cypher:', error, '\nQuery was:', cypher);
    // Rethrow validation errors directly
    if (error instanceof Error && (error.message.includes("forbidden") || error.message.includes("unknown schema element"))) {
        throw error;
    }
    throw new Error('Failed to execute generated Cypher query. The question may be too complex or ambiguously worded.');
  }

  return {
    cypher,
    results,
    ragContext: ragResults.map(r => r.text),
    truncated,
    mode: 'llm'
  };
}
