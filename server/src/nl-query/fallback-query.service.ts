/**
 * Fallback Natural Language Query Service.
 * 
 * This service provides a lightweight safety net for a small number of common
 * analytical questions when the main LLM pipeline is unavailable or misconfigured.
 * It does NOT attempt to replicate the full HyDE/CorrectiveRAG sophistication.
 * It simply pattern-matches the user's string to a few fixed query templates
 * and routes them to safe parameterized graph queries. 
 * 
 * Unrecognized questions are gracefully rejected with a helpful message.
 */

import prisma from '../lib/db.js';
import { executeNeo4jCypher } from './cypher-generator.service.js';
import { getCaseCentrality } from '../graph/analytics/centrality.service.js';
import { getFuzzyScore } from '../entity-resolution/fuzzy-match.service.js';

export interface FallbackQueryResponse {
  cypher: string;
  results: Record<string, unknown>[];
  ragContext: string[];
  truncated?: boolean;
}

export async function executeFallbackQuery(caseId: string, question: string): Promise<FallbackQueryResponse> {
  const normalizedQuestion = question.toLowerCase().trim();

  // Pattern 1: Centrality / Key Player
  if (
    normalizedQuestion.includes('most connected person') ||
    normalizedQuestion.includes('who is the key player') ||
    normalizedQuestion.includes('most connected')
  ) {
    // Run the existing centrality calculation safely without the LLM
    const centralityResults = await getCaseCentrality(caseId);
    
    // Map the centrality results to the shape expected by the frontend
    const results = centralityResults.map(r => ({
      'p.id': r.personId,
      'p.fullName': r.fullName,
      'score': r.score
    }));

    return {
      cypher: '// Fallback Mode: Executed getCaseCentrality() internally',
      results,
      ragContext: ['LLM Unavailable: used exact graph algorithm fallback.'],
      truncated: false
    };
  }

  // Pattern 2: 1-hop connections ("who is connected to <name>", "who does <name> know")
  const connectionMatch = normalizedQuestion.match(/who (?:is connected to|does) ([a-z\s]+)(?: know)?/i);
  if (connectionMatch && connectionMatch[1]) {
    const rawName = connectionMatch[1].trim();

    // Find all persons involved in this case
    // We fetch all case persons to do a quick fuzzy match in memory since it's a fallback
    const casePersons = await prisma.person.findMany({
      where: {
        caseLinks: {
          some: { caseId }
        }
      }
    });

    let bestMatch = null;
    let bestScore = 0;

    for (const person of casePersons) {
      if (!person.fullName) continue;
      const score = getFuzzyScore(rawName, person.fullName);
      if (score > bestScore) {
        bestScore = score;
        bestMatch = person;
      }
    }

    if (bestMatch && bestScore > 0.6) {
      // Execute a safely parameterized Cypher template using the resolved Person ID
      const cypher = `MATCH (p:Person {id: $personId})-[r]-(neighbor) WHERE r.caseId = $caseId RETURN type(r) AS relType, neighbor LIMIT 50`;

      const results = await executeNeo4jCypher(cypher, { personId: bestMatch.id, caseId });

      return {
        cypher,
        results: results as Record<string, unknown>[],
        ragContext: [`LLM Unavailable: matched "${rawName}" to "${bestMatch.fullName}" and executed 1-hop fallback template.`],
        truncated: (results as any).truncated || false
      };
    }
  }

  // Unrecognized pattern: Return a clear, honest error message
  throw new Error(
    "Natural-language query is temporarily degraded (LLM offline). " +
    "Try asking 'who is the key player' or 'who is connected to [name]', or use the Graph View and Analytics panels directly."
  );
}
