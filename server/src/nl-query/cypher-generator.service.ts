import { logger } from '../utils/logger.js';
/**
 * Cypher Generator Service for Natural Language Query.
 */
import neo4jDriver, { runReadOnlyCypher } from '../graph/neo4j.client.js';
import { searchCaseNarrative } from '../vector-search/narrative-vector.service.js';
import { env } from '../env.js';
import { isLlmAvailable, runTextLlm } from '../lib/llm-harness.js';
import { executeFallbackQuery } from './fallback-query.service.js';

import { getFuzzyScore } from '../entity-resolution/fuzzy-match.service.js';
import { isPhoneticMatch } from '../entity-resolution/phonetic-match.service.js';
import { getIndianNameVariantScore } from '../entity-resolution/name-variant-match.service.js';
import prisma from '../lib/db.js';

const TEXT_MATCH_THRESHOLDS = { high: 0.90, medium: 0.80 };
const PHONETIC_SENTINEL_SCORE = 0.75;

export interface ResolvedMention {
  mention: string;
  personId: string;
}

export async function resolveMentionsInCase(question: string, caseId: string): Promise<{ resolved: ResolvedMention[], clarificationNeeded?: string }> {
  // Extract candidate capitalized phrases. (e.g., John Doe)
  const matches = question.match(/\b[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*\b/g) || [];
  const uniqueMentions = Array.from(new Set(matches)).filter(m => m.length > 2);
  
  if (uniqueMentions.length === 0) return { resolved: [] };

  const personsInCase = await prisma.person.findMany({
    where: { caseLinks: { some: { caseId } } },
    select: { id: true, fullName: true, aliases: true }
  });
  
  const resolved: ResolvedMention[] = [];

  for (const name of uniqueMentions) {
    let bestCandidates: { person: any, score: number }[] = [];
    
    for (const p of personsInCase) {
      let maxScore = 0;
      
      const checkScore = (val: string | null) => {
        if (!val) return;
        maxScore = Math.max(maxScore, getFuzzyScore(name, val));
        if (maxScore < TEXT_MATCH_THRESHOLDS.medium) {
          maxScore = Math.max(maxScore, getIndianNameVariantScore(name, val));
        }
        if (maxScore < TEXT_MATCH_THRESHOLDS.medium && isPhoneticMatch(name, val)) {
          maxScore = Math.max(maxScore, PHONETIC_SENTINEL_SCORE);
        }
      };
      
      checkScore(p.fullName);
      for (const alias of p.aliases) {
        checkScore(alias);
      }
      
      if (maxScore >= PHONETIC_SENTINEL_SCORE) {
        bestCandidates.push({ person: p, score: maxScore });
      }
    }
    
    if (bestCandidates.length > 0) {
      bestCandidates.sort((a, b) => b.score - a.score);
      const topScore = bestCandidates[0]!.score;
      const plausibleCandidates = bestCandidates.filter(c => Math.abs(c!.score - topScore) < 0.05);
      
      if (plausibleCandidates.length > 1) {
        const names = plausibleCandidates.map(c => `${c!.person.fullName || 'Unknown'} (ID: ${c!.person.id})`).join(', ');
        return { 
          resolved: [], 
          clarificationNeeded: `I found ${plausibleCandidates.length} people matching '${name}' in this case: ${names}. Which one did you mean?` 
        };
      }
      
      resolved.push({ mention: name, personId: plausibleCandidates[0]!.person.id });
    }
  }
  
  return { resolved };
}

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
2. Use case-insensitive matching for names where possible, UNLESS a specific parameter is provided in the RAG CONTEXT for that entity.
3. Limit the results to 50 using LIMIT 50.
{caseScopeRule}
5. Ensure the query is read-only (MATCH and RETURN only). Never generate write clauses (CREATE, MERGE, SET, DELETE).

QUESTION: {question}
`;

export interface NlQueryResponse {
  cypher: string;
  results: Record<string, unknown>[];
  ragContext: string[];
  truncated?: boolean;
  mode: 'llm' | 'fallback';
  clarificationNeeded?: string;
}

export function validateCypherString(cypher: string, crossCaseAllowed: boolean = false): void {
  const forbiddenPatterns = [
    /\bCREATE\b/i, /\bMERGE\b/i, /\bDELETE\b/i, /\bDETACH\b/i, /\bSET\b/i,
    /\bREMOVE\b/i, /\bDROP\b/i, /\bLOAD\s+CSV\b/i, /\bCALL\s+apoc\./i,
    /\bCALL\s+dbms\./i, /\bCALL\s+db\./i
  ];
  
  for (const pattern of forbiddenPatterns) {
    if (pattern.test(cypher)) {
      logger.error(`[cypher-generator] Rejected Cypher due to forbidden pattern ${pattern}.`);
      throw new Error("Generated Cypher contains forbidden clauses.");
    }
  }

  if (cypher.includes('// Fallback Mode')) return;

  if (!crossCaseAllowed && !cypher.includes('$caseId')) {
    logger.error(`[cypher-generator] Rejected Cypher due to missing $caseId constraint.`);
    throw new Error("Generated Cypher is missing the required $caseId parameter to scope the query.");
  }

  const schemaElementsRegex = /:\s*([A-Za-z0-9_]+)/g;
  let match;
  while ((match = schemaElementsRegex.exec(cypher)) !== null) {
    const element = match[1];
    if (element && !ALLOWED_SCHEMA_ELEMENTS.has(element)) {
      logger.error(`[cypher-generator] Rejected Cypher due to unknown schema element: ${element}.`);
      throw new Error(`Generated Cypher references an unknown schema element: ${element}`);
    }
  }
}

export async function executeNeo4jCypher(cypher: string, params: Record<string, any> = {}, crossCaseAllowed: boolean = false): Promise<Record<string, unknown>[]> {
  validateCypherString(cypher, crossCaseAllowed);

  let truncated = false;
  let formattedResults: Record<string, unknown>[] = [];
  
  const res = await runReadOnlyCypher(cypher, params, 5000);
  
  const MAX_ROWS = 50;
  if (res.records.length > MAX_ROWS) {
    truncated = true;
  }
  
  const recordsToProcess = res.records.slice(0, MAX_ROWS);
  
  formattedResults = recordsToProcess.map((rec) => {
    const row: Record<string, unknown> = {};
    rec.keys.forEach((key) => {
      let val = rec.get(key);
      if (val && typeof val === 'object' && typeof val.toNumber === 'function') {
        val = val.toNumber();
      } else if (val && val.properties) {
         val = val.properties;
      }
      row[key as string] = val;
    });
    return row;
  });

  const returnArray = formattedResults as any;
  returnArray.truncated = truncated;
  
  return returnArray;
}

export async function executeNlQuery(caseId: string, question: string, crossCaseAllowed: boolean = false): Promise<NlQueryResponse> {
  if (!isLlmAvailable()) {
    const fallbackRes = await executeFallbackQuery(caseId, question);
    return { ...fallbackRes, mode: 'fallback' };
  }

  const { resolved, clarificationNeeded } = await resolveMentionsInCase(question, caseId);
  if (clarificationNeeded) {
    return { cypher: '', results: [], ragContext: [], mode: 'llm', clarificationNeeded };
  }

  const ragResults = await searchCaseNarrative(caseId, { retrievalQuery: question, rerankQuery: question }, 5);
  const ragContextText = ragResults.map((r, i) => `[Doc ${i + 1}] ${r.text}`).join('\n\n');

  const params: Record<string, any> = { caseId };
  let paramInstructions = '';
  if (resolved.length > 0) {
    paramInstructions = '\nUse the following Neo4j query parameters for entity resolution (DO NOT use CONTAINS for these names):\n';
    resolved.forEach((res, idx) => {
      const pName = `personId_${idx}`;
      params[pName] = res.personId;
      paramInstructions += `- For "${res.mention}", use $${pName} (e.g. MATCH (p:Person {id: $${pName}}))\n`;
    });
  }

  const caseScopeRule = crossCaseAllowed 
      ? "4. You MAY span multiple cases, but prioritize the requested schema." 
      : "4. You MUST include `$caseId` in your MATCH clauses to restrict edges/nodes to the target case. E.g., `MATCH (p:Person)-[r]->(other) WHERE r.caseId = $caseId`. Your query will be rejected if it lacks $caseId.";

  let cypher = '';
  try {
    cypher = await runTextLlm({
      prompt: CYPHER_PROMPT,
      input: {
        schema: GRAPH_SCHEMA,
        context: (ragContextText || 'No relevant unstructured text found.') + paramInstructions,
        question,
        caseScopeRule
      },
      context: 'nl-query-cypher-gen'
    });
  } catch (error) {
    logger.warn(error, '[cypher-generator] LLM failed, falling back to template matching...');
    const fallbackRes = await executeFallbackQuery(caseId, question);
    return { ...fallbackRes, mode: 'fallback' };
  }

  cypher = cypher.replace(/^```(cypher)?/im, '').replace(/```$/m, '').trim();

  let results: Record<string, unknown>[] = [];
  let truncated = false;
  try {
    const executedResults = await executeNeo4jCypher(cypher, params, crossCaseAllowed);
    results = executedResults;
    truncated = (executedResults as any).truncated || false;
  } catch (error) {
    logger.error(error, '[cypher-generator] Failed to execute Cypher:');
    if (error instanceof Error && (error.message.includes("forbidden") || error.message.includes("unknown schema element") || error.message.includes("missing the required $caseId parameter"))) {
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


