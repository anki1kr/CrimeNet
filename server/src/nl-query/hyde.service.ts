/**
 * HyDE (Hypothetical Document Embeddings) Generator.
 *
 * Investigator questions are often terse ("who talked to Rahul before the transfer?").
 * This creates a vocabulary mismatch when performing similarity search against 
 * narrative-style case documents, which are written in a factual, descriptive register.
 *
 * HyDE bridges this gap by asking the LLM to write a hypothetical excerpt from a 
 * police case file that WOULD answer the question. This hypothetical document is 
 * then embedded and searched against the vector database, yielding significantly 
 * higher semantic recall than embedding the raw question.
 *
 * The hypothetical document is used for retrieval only and is never shown to the user.
 */

import { runTextLlm } from '../lib/llm-harness.js';
import { searchCaseNarrative, type SemanticSearchResult } from '../vector-search/narrative-vector.service.js';

const HYDE_PROMPT = `
You are an expert police investigator writing a factual case narrative.
Given the following question, write a short, hypothetical excerpt (2-4 sentences) from a police case file or investigator's report that would contain the answer.

Write in a terse, factual register typical of law enforcement reports (using names, dates, and specific actions).
DO NOT answer the question directly. DO NOT hedge or use phrases like "I don't know" or "This report details".
Just write the hypothetical factual passage.

Question: {question}
`;

/**
 * Generates a hypothetical narrative document for a given question to improve semantic search recall.
 */
export async function generateHypotheticalDocument(question: string): Promise<string> {
  return runTextLlm({
    prompt: HYDE_PROMPT,
    input: { question },
    context: 'hyde-generation',
  });
}

/**
 * Retrieves case narrative chunks using HyDE.
 * 
 * Generates a hypothetical document, searches Pinecone using it, and returns both
 * the generated document and the semantic search results.
 */
export async function retrieveWithHyde(
  caseId: string, 
  question: string, 
  k?: number
): Promise<{ hypotheticalDocument: string; results: SemanticSearchResult[] }> {
  const hypotheticalDocument = await generateHypotheticalDocument(question);
  // Note: HyDE's retrieval is automatically reranked via the underlying searchCaseNarrative call
  const results = await searchCaseNarrative(caseId, { retrievalQuery: hypotheticalDocument, rerankQuery: question }, k);
  
  return {
    hypotheticalDocument,
    results,
  };
}
