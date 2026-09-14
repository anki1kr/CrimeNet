/**
 * Corrective RAG (CRAG) Service.
 *
 * This module introduces a grading step BEFORE retrieved narrative chunks are used 
 * to generate a Cypher query. Bad context can cause the LLM to hallucinate false
 * connections between people in a criminal case, which is a real harm in a policing
 * tool. By grading the retrieval, we ensure that bad context visibly degrades the 
 * pipeline's confidence rather than silently producing a confident-looking wrong answer.
 *
 * Pattern:
 * - CORRECT: Excerpts directly support the question -> proceed.
 * - AMBIGUOUS: Excerpts are topically related but don't clearly answer it -> 
 *   retry once with a rewritten query.
 * - INCORRECT: Excerpts are unrelated noise -> drop context (`ragContextUsed: false`).
 *
 * When `ragContextUsed: false` is returned, downstream consumers (like Cypher generation)
 * must proceed WITHOUT narrative context, preventing them from grounding on bad evidence.
 * The investigator should be informed that "no supporting case narrative was found".
 */

import { z } from 'zod';
import { runStructuredLlm } from '../lib/llm-harness.js';
import { retrieveWithHyde } from './hyde.service.js';
import type { SemanticSearchResult } from '../vector-search/narrative-vector.service.js';

export const CragGradeSchema = z.object({
  grade: z.enum(['CORRECT', 'AMBIGUOUS', 'INCORRECT']),
  reasoning: z.string().describe("Explanation for the assigned grade."),
  rewrittenQuery: z.string().optional().describe("A reformulated version of the question, only populated if grade is AMBIGUOUS."),
});

type CragGrade = z.infer<typeof CragGradeSchema>;

const CRAG_PROMPT = `
You are a strict relevance judge for a police intelligence system.
Given the investigator's question and a set of retrieved excerpts from case narratives, evaluate if the excerpts contain sufficient and relevant information to answer the question.

Decide on a grade:
- CORRECT: The excerpts directly support answering the question.
- AMBIGUOUS: The excerpts are topically related but don't clearly answer it. In this case, suggest a 'rewrittenQuery' that might retrieve better context.
- INCORRECT: The excerpts are unrelated noise. Proceeding with them risks fabricating a connection that isn't in the evidence.

Investigator's Question:
{question}

Retrieved Excerpts:
{excerpts}
`;

/**
 * Grades the retrieved semantic search results for relevance to the original question.
 */
export async function gradeRetrieval(
  question: string, 
  results: SemanticSearchResult[]
): Promise<CragGrade> {
  if (results.length === 0) {
    return {
      grade: 'INCORRECT',
      reasoning: 'No narrative context retrieved.',
    };
  }

  const formattedExcerpts = results
    .map((r, i) => `--- Excerpt ${i + 1} ---\n${r.text}`)
    .join('\n\n');

  return runStructuredLlm({
    prompt: CRAG_PROMPT,
    schema: CragGradeSchema,
    input: {
      question,
      excerpts: formattedExcerpts,
    },
    context: 'corrective-rag-grade',
  });
}

export interface CorrectiveRagResult {
  finalResults: SemanticSearchResult[];
  grade: 'CORRECT' | 'AMBIGUOUS' | 'INCORRECT';
  ragContextUsed: boolean;
  attempts: number;
  hypotheticalDocument: string | null;
}

/**
 * Orchestrates the full retrieval and correction flow.
 * Retrieves initial results using HyDE, grades them, and performs a single bounded 
 * query-rewrite retry if the initial grade is AMBIGUOUS.
 */
export async function retrieveWithCorrection(
  caseId: string, 
  question: string
): Promise<CorrectiveRagResult> {
  // Attempt 1
  const initialData = await retrieveWithHyde(caseId, question);
  const initialGrade = await gradeRetrieval(question, initialData.results);

  if (initialGrade.grade === 'CORRECT') {
    return {
      finalResults: initialData.results,
      grade: 'CORRECT',
      ragContextUsed: true,
      attempts: 1,
      hypotheticalDocument: initialData.hypotheticalDocument,
    };
  }

  // Attempt 2 (Bounded single retry)
  if (initialGrade.grade === 'AMBIGUOUS' && initialGrade.rewrittenQuery) {
    const retryData = await retrieveWithHyde(caseId, initialGrade.rewrittenQuery);
    return {
      finalResults: retryData.results,
      grade: 'AMBIGUOUS',
      ragContextUsed: true,
      attempts: 2,
      hypotheticalDocument: retryData.hypotheticalDocument,
    };
  }

  // INCORRECT or (AMBIGUOUS without rewrittenQuery)
  return {
    finalResults: [],
    grade: initialGrade.grade,
    ragContextUsed: false,
    attempts: 1,
    hypotheticalDocument: initialData.hypotheticalDocument,
  };
}
