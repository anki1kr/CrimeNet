/**
 * Agentic NL Query Pipeline (LangGraph Orchestrator).
 *
 * This orchestrator ties together memory, corrective RAG, and Cypher generation 
 * into a bounded, self-correcting state machine (graph).
 *
 * It replaces linear single-shot querying with loop engineering:
 * 
 *                  +----------------+
 *                  |   START        |
 *                  +-------+--------+
 *                          |
 *                          v
 *                  +----------------+
 *                  |   loadMemory   | (Fetches short-term & long-term mem0 context)
 *                  +-------+--------+
 *                          |
 *                          v
 *                  +----------------+
 *                  |    retrieve    | (HyDE + Corrective RAG grading & retry)
 *                  +-------+--------+
 *                          |
 *                          v
 *                  +----------------+<-----------------------+
 *                  | generateCypher |                        |
 *                  +-------+--------+                        | (If cypherError and 
 *                          |                                 |  cypherAttempts < 2)
 *                          v                                 |
 *                  +----------------+                        |
 *                  | executeCypher  |------------------------+
 *                  +-------+--------+
 *                          | (Success, or attempts exhausted)
 *                          v
 *                  +----------------+
 *                  |      END       |
 *                  +----------------+
 *
 * If cypher execution fails against Neo4j, the error is fed BACK into generateCypher 
 * so the LLM can self-correct instead of repeating the mistake. This dramatically 
 * improves reliability against complex graph schemas.
 */

import { StateGraph, END, START, Annotation } from '@langchain/langgraph';
import type { SemanticSearchResult } from '../vector-search/narrative-vector.service.js';
import { getRecentMessages, getRelevantLongTermMemories, addMessage } from './memory.service.js';
import { retrieveWithCorrection } from './corrective-rag.service.js';
import { GRAPH_SCHEMA, executeNeo4jCypher, type NlQueryResponse } from './cypher-generator.service.js';
import { runTextLlm } from '../lib/llm-harness.js';

export const QueryGraphAnnotation = Annotation.Root({
  caseId: Annotation<string>(),
  userId: Annotation<string>(),
  question: Annotation<string>(),
  recentMessages: Annotation<{ role: 'user' | 'assistant'; content: string }[]>(),
  longTermMemories: Annotation<string[]>(),
  ragContext: Annotation<SemanticSearchResult[]>(),
  ragGrade: Annotation<'CORRECT' | 'AMBIGUOUS' | 'INCORRECT' | null>(),
  ragContextUsed: Annotation<boolean>(),
  hypotheticalDocument: Annotation<string | null>(),
  cypher: Annotation<string | null>(),
  cypherError: Annotation<string | null>(),
  cypherAttempts: Annotation<number>(),
  results: Annotation<Record<string, unknown>[]>(),
});

export type QueryGraphState = typeof QueryGraphAnnotation.State;

// Extend existing NlQueryResponse to include new metadata fields for the orchestrator
export interface AgenticNlQueryResponse extends NlQueryResponse {
  ragGrade: 'CORRECT' | 'AMBIGUOUS' | 'INCORRECT' | null;
  ragContextUsed: boolean;
  cypherAttempts: number;
  hypotheticalDocument: string | null;
}

const AGENTIC_CYPHER_PROMPT = `
You are a Neo4j Cypher expert assisting an investigator.
Convert the user's natural language question into a valid Cypher query based on the schema below.

SCHEMA:
{schema}

RAG CONTEXT (from case files, use this to resolve exact names or details):
{context}

LONG-TERM MEMORY (relevant background facts about this case):
{longTermMemories}

RECENT CONVERSATION (short-term thread context):
{recentMessages}

PREVIOUS ERROR:
{cypherError}

RULES:
1. ONLY return the raw Cypher query text. No markdown blocks, no explanations.
2. Use case-insensitive matching for names where possible (e.g., toLower(p.fullName) CONTAINS 'rahul').
3. Limit the results to 50 using LIMIT 50.
4. Ensure the query is read-only (MATCH and RETURN only). Never generate write clauses (CREATE, MERGE, SET, DELETE).
5. If there is a PREVIOUS ERROR provided above, ensure you fix the mistake in your new query.

Investigator's Question:
{question}
`;

async function loadMemory(state: QueryGraphState) {
  const [recentMessages, longTermMemories] = await Promise.all([
    getRecentMessages(state.caseId, state.userId),
    getRelevantLongTermMemories(state.caseId, state.userId, state.question, 5)
  ]);
  
  return { recentMessages, longTermMemories };
}

async function retrieve(state: QueryGraphState) {
  const result = await retrieveWithCorrection(state.caseId, state.question);
  return {
    ragContext: result.finalResults,
    ragGrade: result.grade,
    ragContextUsed: result.ragContextUsed,
    hypotheticalDocument: result.hypotheticalDocument,
  };
}

async function generateCypher(state: QueryGraphState) {
  const ragContextText = state.ragContextUsed 
    ? state.ragContext.map((r, i) => `[Doc ${i + 1}] ${r.text}`).join('\n\n')
    : 'No relevant unstructured text found (or context was deemed incorrect and discarded).';

  const longTermMemoriesText = state.longTermMemories.length > 0
    ? state.longTermMemories.map((m, i) => `- ${m}`).join('\n')
    : 'No relevant long-term memories.';

  const recentMessagesText = state.recentMessages.length > 0
    ? state.recentMessages.map(m => `${m.role.toUpperCase()}: ${m.content}`).join('\n')
    : 'No recent conversation.';

  const cypherErrorText = state.cypherError 
    ? `Your previous query failed with this error:\n${state.cypherError}\nPlease correct the query.`
    : 'None.';

  let cypher = await runTextLlm({
    prompt: AGENTIC_CYPHER_PROMPT,
    input: {
      schema: GRAPH_SCHEMA,
      context: ragContextText,
      longTermMemories: longTermMemoriesText,
      recentMessages: recentMessagesText,
      cypherError: cypherErrorText,
      question: state.question,
    },
    context: 'cypher-generation',
  });

  cypher = cypher.replace(/^```(cypher)?/im, '').replace(/```$/m, '').trim();

  return { cypher, cypherError: null }; // clear previous error since we generated a new query
}

async function executeCypher(state: QueryGraphState) {
  if (!state.cypher) {
    return { cypherError: 'No Cypher query generated', cypherAttempts: state.cypherAttempts + 1 };
  }

  try {
    const results = await executeNeo4jCypher(state.cypher);
    return { results, cypherError: null, cypherAttempts: state.cypherAttempts + 1 };
  } catch (error: any) {
    return { 
      cypherError: error.message || String(error), 
      cypherAttempts: state.cypherAttempts + 1 
    };
  }
}

function shouldRetryCypher(state: QueryGraphState) {
  if (state.cypherError && state.cypherAttempts < 2) {
    return 'generateCypher';
  }
  return END;
}

// Compile the graph
const workflow = new StateGraph(QueryGraphAnnotation)
  .addNode('loadMemory', loadMemory)
  .addNode('retrieve', retrieve)
  .addNode('generateCypher', generateCypher)
  .addNode('executeCypher', executeCypher)
  .addEdge(START, 'loadMemory')
  .addEdge('loadMemory', 'retrieve')
  .addEdge('retrieve', 'generateCypher')
  .addEdge('generateCypher', 'executeCypher')
  .addConditionalEdges('executeCypher', shouldRetryCypher, {
    'generateCypher': 'generateCypher',
    [END]: END,
  });

const agenticNlQueryApp = workflow.compile();

export async function executeAgenticNlQuery(
  caseId: string, 
  userId: string, 
  question: string
): Promise<AgenticNlQueryResponse> {
  const initialState: QueryGraphState = {
    caseId,
    userId,
    question,
    cypherAttempts: 0,
    cypherError: null,
    cypher: null,
    ragContextUsed: false,
    ragGrade: null,
    ragContext: [],
    hypotheticalDocument: null,
    longTermMemories: [],
    recentMessages: [],
    results: [],
  };

  const finalState = await agenticNlQueryApp.invoke(initialState);

  if (finalState.cypherError) {
    throw new Error(`Failed to execute generated Cypher query. The question may be too complex or ambiguously worded. Previous error: ${finalState.cypherError}`);
  }

  // Populate mem0 memory for the next turn
  await addMessage(caseId, userId, 'user', question);
  await addMessage(caseId, userId, 'assistant', `Returned ${finalState.results.length} result(s).`);

  return {
    cypher: finalState.cypher as string,
    results: finalState.results,
    ragContext: finalState.ragContext.map(r => r.text),
    ragGrade: finalState.ragGrade,
    ragContextUsed: finalState.ragContextUsed,
    cypherAttempts: finalState.cypherAttempts,
    hypotheticalDocument: finalState.hypotheticalDocument,
  };
}
