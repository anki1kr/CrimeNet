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
import { extractEntitiesAndRelations } from '../nlp/ner-client.service.js';
import neo4jDriver, { runReadOnlyCypher } from '../graph/neo4j.client.js';
import { searchCaseNarrative } from '../vector-search/narrative-vector.service.js';
import { env } from '../env.js';
import { isLlmAvailable, runTextLlm } from '../lib/llm-harness.js';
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

const PERSON_LABELS = new Set(['person', 'accused', 'complainant', 'victim', 'witness']);

/** The names of people among what the extraction service found. */
export function personNames(entities: { text: string; label: string }[]): string[] {
  return entities
    .filter((e) => PERSON_LABELS.has(e.label.toLowerCase()))
    .map((e) => e.text.trim())
    .filter((t) => t.length > 1);
}

/** Empty when the service is unavailable: the capitalised-word fallback below still applies. */
async function namesViaNer(text: string): Promise<string[]> {
  if (env.NODE_ENV === 'test') return [];
  try {
    const [reply] = await extractEntitiesAndRelations([text], 1, 3000);
    return personNames(reply?.entities ?? []);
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
  const nerPersonNames = await namesViaNer(question);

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
 * @deprecated â€” kept for backward compat with the non-agentic /api/nl-query route.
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
1. Return ONLY the raw Cypher query â€” no markdown fences, no explanation.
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

