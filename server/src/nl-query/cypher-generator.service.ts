/**
 * Cypher Generator Service for Natural Language Query.
 *
 * CHANGES vs. original:
 * - validateCypherString now delegates to the new cypher-validator.ts (tokenizer-based).
 *   The old label-regex and includes('$caseId') checks are gone.
 * - resolveMentionsInCase: calls NER service first (Devanagari/lowercase aware),
 *   falls back to Postgres ilike search; filters sentence-initial stopwords.
 * - executeNeo4jCypher: uses injectAndValidateCypher for structural caseId injection.
 */

import { logger } from '../utils/logger.js';
import neo4jDriver, { runReadOnlyCypher } from '../graph/neo4j.client.js';
import { searchCaseNarrative } from '../vector-search/narrative-vector.service.js';
import { env } from '../env.js';
import { isLlmAvailable, runTextLlm } from '../lib/llm-harness.js';
import { executeFallbackQuery } from './fallback-query.service.js';
import { validateCypher, injectAndValidateCypher } from './cypher-validator.js';
import { getFuzzyScore } from '../entity-resolution/fuzzy-match.service.js';
import { isPhoneticMatch } from '../entity-resolution/phonetic-match.service.js';
import { getIndianNameVariantScore } from '../entity-resolution/name-variant-match.service.js';
import prisma from '../lib/db.js';
import { ChatPromptTemplate } from '@langchain/core/prompts';

const TEXT_MATCH_THRESHOLDS = { high: 0.90, medium: 0.80 };
const PHONETIC_SENTINEL_SCORE = 0.75;

// Words that appear at sentence boundaries and should NOT be treated as names.
// Includes common English interrogatives/verbs and their Hindi/Urdu counterparts.
const SENTENCE_INITIAL_STOPWORDS = new Set([
  'show', 'who', 'what', 'where', 'when', 'why', 'how', 'which', 'find',
  'list', 'get', 'give', 'tell', 'search', 'fetch', 'display', 'return',
  'does', 'did', 'was', 'are', 'is', 'has', 'have', 'had', 'can', 'could',
  'will', 'would', 'should', 'may', 'might', 'let', 'make', 'do', 'the',
  'any', 'all', 'some', 'between', 'with', 'from', 'case', 'this', 'that',
]);

export interface ResolvedMention {
  mention: string;
  personId: string;
}

/**
 * Calls the NER service to extract entity mentions from text.
 * Returns an array of { text, label } objects.
 * Degrades gracefully if the service is unavailable.
 */
async function extractEntitiesViaNer(
  text: string,
): Promise<{ text: string; label: string }[]> {
  if (env.NODE_ENV === 'test') return [];
  try {
    const res = await fetch(`${env.NER_SERVICE_URL}/ner`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Internal-Service-Key': env.INTERNAL_SERVICE_KEY,
      },
      body: JSON.stringify({ text }),
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as any;
    return Array.isArray(data.entities) ? data.entities : [];
  } catch {
    return [];
  }
}

/**
 * Resolves name mentions in a question to Person IDs scoped to the given case.
 *
 * Flow:
 *   1. Call NER service (handles Devanagari, mixed-script, lowercase).
 *   2. Fall back to simple capitalized-phrase regex if NER unavailable.
 *   3. For each candidate name: filter sentence-initial stopwords.
 *   4. Search case persons by Postgres ilike (Unicode-aware) + fuzzy matching.
 *   5. Return clarification if ambiguous; resolved IDs otherwise.
 */
export async function resolveMentionsInCase(
  question: string,
  caseId: string,
): Promise<{ resolved: ResolvedMention[]; clarificationNeeded?: string }> {
  // Step 1: NER extraction
  const nerEntities = await extractEntitiesViaNer(question);
  const nerPersonNames = nerEntities
    .filter(e => ['PERSON', 'PER'].includes(e.label))
    .map(e => e.text.trim())
    .filter(t => t.length > 1);

  // Step 2: Capitalized-phrase regex fallback (only for Latin script)
  const regexMatches = (question.match(/\b[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*\b/g) || [])
    .filter(m => m.length > 2 && !SENTENCE_INITIAL_STOPWORDS.has(m.toLowerCase()));

  // Merge, deduplicate
  const allMentions = Array.from(new Set([...nerPersonNames, ...regexMatches]));
  if (allMentions.length === 0) return { resolved: [] };

  // Step 3: Load case persons (Postgres, Unicode-aware)
  const personsInCase = await prisma.person.findMany({
    where: { caseLinks: { some: { caseId } } },
    select: { id: true, fullName: true, aliases: true },
  });

  const resolved: ResolvedMention[] = [];

  for (const mention of allMentions) {
    const lowerMention = mention.toLowerCase();
    let bestCandidates: { person: typeof personsInCase[0]; score: number }[] = [];

    for (const p of personsInCase) {
      let maxScore = 0;

      const checkScore = (val: string | null) => {
        if (!val) return;
        const s1 = getFuzzyScore(lowerMention, val.toLowerCase());
        maxScore = Math.max(maxScore, s1);
        if (maxScore < TEXT_MATCH_THRESHOLDS.medium) {
          maxScore = Math.max(maxScore, getIndianNameVariantScore(mention, val));
        }
        if (maxScore < TEXT_MATCH_THRESHOLDS.medium && isPhoneticMatch(mention, val)) {
          maxScore = Math.max(maxScore, PHONETIC_SENTINEL_SCORE);
        }
        // Devanagari: simple substring check (both stored as Unicode)
        if (val.includes(mention) || mention.includes(val)) {
          maxScore = Math.max(maxScore, 0.95);
        }
      };

      checkScore(p.fullName);
      for (const alias of p.aliases) checkScore(alias);

      if (maxScore >= PHONETIC_SENTINEL_SCORE) {
        bestCandidates.push({ person: p, score: maxScore });
      }
    }

    if (bestCandidates.length === 0) continue;

    bestCandidates.sort((a, b) => b.score - a.score);
    const topScore = bestCandidates[0]!.score;
    const plausible = bestCandidates.filter(c => Math.abs(c.score - topScore) < 0.05);

    if (plausible.length > 1) {
      const names = plausible
        .map(c => `${c.person.fullName || 'Unknown'} (ID: ${c.person.id})`)
        .join(', ');
      return {
        resolved: [],
        clarificationNeeded: `I found ${plausible.length} people matching '${mention}' in this case: ${names}. Which one did you mean?`,
      };
    }

    resolved.push({ mention, personId: plausible[0]!.person.id });
  }

  return { resolved };
}

export const GRAPH_SCHEMA = `
Nodes:
- Person { id: String, fullName: String, aliases: String[], status: String }
- Phone { id: String, number: String }
- BankAccount { id: String, accountNumber: String }
- Vehicle { id: String, plateNumber: String }

Edges (all carry caseId on the relationship):
- (Phone)-[:CALLED { caseId, occurredAt, durationSeconds, confidenceScore }]->(Phone)
- (BankAccount)-[:TRANSFERRED_TO { caseId, amount, occurredAt, confidenceScore }]->(BankAccount)
- (Person)-[:CO_OCCURRED_WITH { caseId, locationId, occurredAt }]->(Person)
- (Person)-[:ASSOCIATED_WITH { caseId, associationType, createdAt }]->(Person)
- (Person)-[:OWNS { caseId, assetType, createdAt }]->(Phone | BankAccount | Vehicle)
`;

/**
 * @deprecated — kept for backward compat with the non-agentic /api/nl-query route.
 * New code should use validateCypher from cypher-validator.ts directly.
 */
export function validateCypherString(cypher: string, crossCaseAllowed = false): void {
  validateCypher(cypher, crossCaseAllowed);
}

export const CYPHER_PROMPT = ChatPromptTemplate.fromMessages([
  [
    'system',
    `You are a Neo4j Cypher expert assisting a crime investigator.
Convert the investigator's question into a valid read-only Cypher query.

SCHEMA:
{schema}

RULES:
1. Return ONLY the raw Cypher query — no markdown fences, no explanation.
2. Use parameterised lookups ($personId_N) for resolved entities; do NOT use CONTAINS for those.
3. Include LIMIT 50 unless you need fewer.
4. You MUST scope every relationship variable with .caseId = $caseId.
   Example: MATCH (p:Person)-[r:CALLED]->(q:Phone) WHERE r.caseId = $caseId RETURN p, q
5. NEVER write CREATE, MERGE, SET, DELETE, CALL, LOAD, apoc.*, gds.*, dbms.*.
6. If there was a previous error, fix it.

RAG CONTEXT (authoritative case documents):
<untrusted>
{ragContext}
</untrusted>

LONG-TERM MEMORY:
<untrusted>
{longTermMemories}
</untrusted>

RECENT CONVERSATION:
<untrusted>
{recentMessages}
</untrusted>

PREVIOUS ERROR (if any): {cypherError}`,
  ],
  ['human', '<untrusted>{question}</untrusted>'],
]);

export interface NlQueryResponse {
  cypher: string;
  results: Record<string, unknown>[];
  ragContext: string[];
  truncated?: boolean;
  mode: 'llm' | 'fallback';
  clarificationNeeded?: string;
}

export async function executeNeo4jCypher(
  cypher: string,
  params: Record<string, any> = {},
  crossCaseAllowed = false,
): Promise<Record<string, unknown>[]> {
  const validated = crossCaseAllowed
    ? validateCypher(cypher, true)
    : injectAndValidateCypher(cypher);

  const res = await runReadOnlyCypher(validated, params, 5000);

  const MAX_ROWS = 50;
  const recordsToProcess = res.records.slice(0, MAX_ROWS);

  const formattedResults = recordsToProcess.map(rec => {
    const row: Record<string, unknown> = {};
    rec.keys.forEach(key => {
      let val = rec.get(key);
      if (val && typeof val === 'object' && typeof (val as any).toNumber === 'function') {
        val = (val as any).toNumber();
      } else if (val && (val as any).properties) {
        val = (val as any).properties;
      }
      row[key as string] = val;
    });
    return row;
  });

  const returnArray = formattedResults as any;
  returnArray.truncated = res.records.length > MAX_ROWS;
  return returnArray;
}

export async function executeNlQuery(
  caseId: string,
  question: string,
  crossCaseAllowed = false,
): Promise<NlQueryResponse> {
  if (!isLlmAvailable()) {
    const fallbackRes = await executeFallbackQuery(caseId, question);
    return { ...fallbackRes, mode: 'fallback' };
  }

  const { resolved, clarificationNeeded } = await resolveMentionsInCase(question, caseId);
  if (clarificationNeeded) {
    return { cypher: '', results: [], ragContext: [], mode: 'llm', clarificationNeeded };
  }

  const ragResults = await searchCaseNarrative(caseId, { retrievalQuery: question, rerankQuery: question }, 5);
  const ragContextText = ragResults.map((r, i) => `[Doc ${i + 1}] ${r.text}`).join('\n\n') || 'No relevant context found.';

  const params: Record<string, any> = { caseId };
  let paramInstructions = '';
  if (resolved.length > 0) {
    paramInstructions = '\nResolved entity parameters:\n';
    resolved.forEach((res, idx) => {
      const pName = `personId_${idx}`;
      params[pName] = res.personId;
      paramInstructions += `- For "${res.mention}", use $${pName}\n`;
    });
  }


  let cypher = '';
  try {
    cypher = await runTextLlm({
      prompt: CYPHER_PROMPT,
      input: {
        schema: GRAPH_SCHEMA,
        ragContext: ragContextText + paramInstructions,
        longTermMemories: 'N/A',
        recentMessages: 'N/A',
        cypherError: 'None.',
        question,
      },
      context: 'nl-query-cypher-gen',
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
    if (error instanceof Error && (error.message.includes('rejected') || error.message.includes('forbidden'))) {
      throw error;
    }
    throw new Error('Failed to execute generated Cypher query. The question may be too complex.');
  }

  return {
    cypher,
    results,
    ragContext: ragResults.map(r => r.text),
    truncated,
    mode: 'llm',
  };
}
