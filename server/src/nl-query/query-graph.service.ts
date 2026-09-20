import { StateGraph, END, START, Annotation, MemorySaver, interrupt, Command } from '@langchain/langgraph';
import type { SemanticSearchResult } from '../vector-search/narrative-vector.service.js';
import { getRecentMessages, getRelevantLongTermMemories, addMessage } from './memory.service.js';
import { retrieveWithCorrection } from './corrective-rag.service.js';
import { GRAPH_SCHEMA, executeNeo4jCypher, resolveMentionsInCase, type NlQueryResponse } from './cypher-generator.service.js';
import { runTextLlm, runStructuredLlm } from '../lib/llm-harness.js';
import { z } from 'zod';
import prisma from '../lib/db.js';

export type WriteProposal = 
  | { type: 'LinkPersonToEvidence'; personId: string; evidenceFileId: string; relationshipType: 'MENTIONED_IN' | 'ASSOCIATED_WITH'; reasoning: string }
  | { type: 'LinkPersonToPerson'; personAId: string; personBId: string; relationshipType: 'ASSOCIATED_WITH' | 'CO_OCCURRED_WITH'; reasoning: string }
  | { type: 'LinkPersonToAsset'; personId: string; assetId: string; assetType: 'Phone' | 'BankAccount' | 'Vehicle'; reasoning: string }
  | { type: 'ImportCsv'; evidenceFileId: string; format: 'CDR' | 'TRANSACTION'; summary: any; reasoning: string };

export const WriteProposalSchema = z.union([
  z.object({
    type: z.literal('LinkPersonToEvidence'),
    personId: z.string(),
    evidenceFileId: z.string(),
    relationshipType: z.enum(['MENTIONED_IN', 'ASSOCIATED_WITH']),
    reasoning: z.string().min(1, 'Reasoning is required')
  }),
  z.object({
    type: z.literal('LinkPersonToPerson'),
    personAId: z.string(),
    personBId: z.string(),
    relationshipType: z.enum(['ASSOCIATED_WITH', 'CO_OCCURRED_WITH']),
    reasoning: z.string().min(1, 'Reasoning is required')
  }),
  z.object({
    type: z.literal('LinkPersonToAsset'),
    personId: z.string(),
    assetId: z.string(),
    assetType: z.enum(['Phone', 'BankAccount', 'Vehicle']),
    reasoning: z.string().min(1, 'Reasoning is required')
  }),
  z.object({
    type: z.literal('ImportCsv'),
    evidenceFileId: z.string(),
    format: z.enum(['CDR', 'TRANSACTION']),
    summary: z.any(),
    reasoning: z.string().min(1, 'Reasoning is required')
  })
]);

const IntentSchema = z.object({
  intent: z.enum(['read', 'write']).describe("Whether the user's question is asking to read/search data ('read'), or proposing to add/link/write data ('write')."),
  proposal: WriteProposalSchema.nullable().describe("If intent is 'write', the exact structured proposal.")
});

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
  clarificationNeeded: Annotation<string | null>(),
  cypherParams: Annotation<Record<string, unknown> | null>(),
  cypher: Annotation<string | null>(),
  cypherError: Annotation<string | null>(),
  cypherAttempts: Annotation<number>(),
  results: Annotation<Record<string, unknown>[]>(),
  intent: Annotation<'read' | 'write' | null>(),
  proposal: Annotation<WriteProposal | null>(),
  proposalStatus: Annotation<'pending' | 'approved' | 'rejected' | null>(),
  attachment: Annotation<{ evidenceFileId: string; r2ObjectKey: string; mimeType: string } | null>(),
});

export type QueryGraphState = typeof QueryGraphAnnotation.State;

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
6. You MUST include $caseId in your MATCH clauses to restrict edges/nodes to the target case. E.g., MATCH (p:Person)-[r]->(other) WHERE r.caseId = $caseId. Your query will be rejected if it lacks $caseId. Target Case ID: {caseId}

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

async function analyzeIntent(state: QueryGraphState) {
  const recentMessagesText = state.recentMessages.map(m => `${m.role.toUpperCase()}: ${m.content}`).join('\n');
  const prompt = `You are an AI assistant helping a crime investigator.
  
Given the following conversation and the user's latest question, determine if the user is asking to SEARCH/READ information, or if they are asking to ADD/LINK/WRITE new information to the graph database.

Recent conversation:
${recentMessagesText}

Latest Question: ${state.question}
`;

  const result = await runStructuredLlm({
    prompt,
    schema: IntentSchema,
    input: {},
    context: 'analyze-intent'
  });
  
  return { intent: result.intent, proposal: result.proposal };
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
  const { resolved, clarificationNeeded } = await resolveMentionsInCase(state.question, state.caseId);
  if (clarificationNeeded) {
    return { clarificationNeeded, cypher: '', cypherError: null, cypherParams: { caseId: state.caseId } };
  }

  const cypherParams: Record<string, any> = { caseId: state.caseId };
  let paramInstructions = '';
  if (resolved.length > 0) {
    paramInstructions = '\nUse the following Neo4j query parameters for entity resolution (DO NOT use CONTAINS for these names):\n';
    resolved.forEach((res, idx) => {
      const pName = `personId_${idx}`;
      cypherParams[pName] = res.personId;
      paramInstructions += `- For "${res.mention}", use $${pName} (e.g. MATCH (p:Person {id: $${pName}}))\n`;
    });
  }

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
      context: ragContextText + paramInstructions,
      longTermMemories: longTermMemoriesText,
      recentMessages: recentMessagesText,
      cypherError: cypherErrorText,
      question: state.question,
      caseId: state.caseId,
    },
    context: 'cypher-generation',
  });

  cypher = cypher.replace(/^```(cypher)?/im, '').replace(/```$/m, '').trim();

  return { cypher, cypherError: null, cypherParams };
}

async function executeCypher(state: QueryGraphState) {
  if (!state.cypher) {
    return { cypherError: 'No Cypher query generated', cypherAttempts: state.cypherAttempts + 1 };
  }
  try {
    const results = await executeNeo4jCypher(state.cypher, state.cypherParams ?? { caseId: state.caseId });
    return { results, cypherError: null, cypherAttempts: state.cypherAttempts + 1 };
  } catch (error: any) {
    return { cypherError: error.message || String(error), cypherAttempts: state.cypherAttempts + 1 };
  }
}

async function validateProposal(state: QueryGraphState) {
  const proposal = state.proposal;
  if (!proposal) throw new Error('No write proposal provided for intent "write".');
  
  try {
    if (proposal.type === 'LinkPersonToEvidence') {
      const person = await prisma.person.findUnique({ where: { id: proposal.personId }});
      if (!person) throw new Error(`Person ID ${proposal.personId} does not exist.`);
      const ev = await prisma.evidenceFile.findUnique({ where: { id: proposal.evidenceFileId }});
      if (!ev) throw new Error(`EvidenceFile ID ${proposal.evidenceFileId} does not exist.`);
    } else if (proposal.type === 'LinkPersonToPerson') {
      const pA = await prisma.person.findUnique({ where: { id: proposal.personAId }});
      if (!pA) throw new Error(`Person A ID ${proposal.personAId} does not exist.`);
      const pB = await prisma.person.findUnique({ where: { id: proposal.personBId }});
      if (!pB) throw new Error(`Person B ID ${proposal.personBId} does not exist.`);
    } else if (proposal.type === 'LinkPersonToAsset') {
      const p = await prisma.person.findUnique({ where: { id: proposal.personId }});
      if (!p) throw new Error(`Person ID ${proposal.personId} does not exist.`);
    }
  } catch (error: any) {
    throw new Error(`Validation failed for write proposal: ${error.message}`);
  }
  return {};
}

async function proposeWrite(state: QueryGraphState) {
  const proposal = state.proposal!;
  let resolvedNames: Record<string, string> = {};

  const fetchPersonName = async (id: string) => {
    const p = await prisma.person.findUnique({ where: { id }, select: { fullName: true, aliases: true } });
    if (!p) return 'Unknown Person';
    if (p.fullName) return p.fullName;
    if (p.aliases && p.aliases.length > 0) return p.aliases[0];
    return 'Unknown Person';
  };

  if (proposal.type === 'LinkPersonToEvidence') {
    resolvedNames[proposal.personId] = (await fetchPersonName(proposal.personId)) || 'Unknown Person';
    const ef = await prisma.evidenceFile.findUnique({ where: { id: proposal.evidenceFileId }, select: { r2ObjectKey: true } });
    resolvedNames[proposal.evidenceFileId] = ef?.r2ObjectKey ? ef.r2ObjectKey.split('/').pop() || ef.r2ObjectKey : 'Unknown File';
  } else if (proposal.type === 'LinkPersonToPerson') {
    resolvedNames[proposal.personAId] = (await fetchPersonName(proposal.personAId)) || 'Unknown Person A';
    resolvedNames[proposal.personBId] = (await fetchPersonName(proposal.personBId)) || 'Unknown Person B';
  } else if (proposal.type === 'LinkPersonToAsset') {
    resolvedNames[proposal.personId] = (await fetchPersonName(proposal.personId)) || 'Unknown Person';
    if (proposal.assetType === 'Phone') {
      const ph = await prisma.phone.findUnique({ where: { id: proposal.assetId }, select: { number: true } });
      resolvedNames[proposal.assetId] = ph?.number || 'Unknown Phone';
    } else if (proposal.assetType === 'BankAccount') {
      const ba = await prisma.bankAccount.findUnique({ where: { id: proposal.assetId }, select: { accountNumber: true } });
      resolvedNames[proposal.assetId] = ba?.accountNumber || 'Unknown Account';
    } else if (proposal.assetType === 'Vehicle') {
      const v = await prisma.vehicle.findUnique({ where: { id: proposal.assetId }, select: { plateNumber: true } });
      resolvedNames[proposal.assetId] = v?.plateNumber || 'Unknown Vehicle';
    }
  } else if (proposal.type === 'ImportCsv') {
    const ef = await prisma.evidenceFile.findUnique({ where: { id: proposal.evidenceFileId }, select: { r2ObjectKey: true } });
    resolvedNames[proposal.evidenceFileId] = ef?.r2ObjectKey ? ef.r2ObjectKey.split('/').pop() || ef.r2ObjectKey : 'Unknown File';
  }

  const decision = interrupt({
    proposalType: proposal.type,
    proposal: proposal,
    reasoning: proposal.reasoning,
    affectedCaseId: state.caseId,
    resolvedNames
  });
  
  if (decision === 'approve') {
    return { proposalStatus: 'approved' as const };
  } else {
    return { proposalStatus: 'rejected' as const };
  }
}

import { executeGraphWriteProposal } from './graph-write-executor.service.js';

async function executeWrite(state: QueryGraphState) {
  const proposal = state.proposal;
  if (!proposal) throw new Error('No proposal to execute');
  
  try {
    const result = await executeGraphWriteProposal(proposal, state.userId, state.caseId);
    return { results: [{ message: 'Write proposal executed successfully.', details: result }] };
  } catch (error: any) {
    return { results: [{ message: 'Write proposal execution failed.', error: error.message }] };
  }
}

async function cancelWrite(state: QueryGraphState) {
  console.log('[query-graph] Write proposal REJECTED:', state.proposal);
  return { results: [{ message: 'Write proposal rejected. No changes were made.' }] };
}

function routeIntent(state: QueryGraphState) {
  if (state.intent === 'write') {
    return 'validateProposal';
  }
  return 'retrieve';
}

function routeProposal(state: QueryGraphState) {
  if (state.proposalStatus === 'approved') return 'executeWrite';
  if (state.proposalStatus === 'rejected') return 'cancelWrite';
  return END;
}

function shouldRetryCypher(state: QueryGraphState) {
  if (state.cypherError && state.cypherAttempts < 2) {
    return 'generateCypher';
  }
  return END;
}

// TODO: This uses MemorySaver for now. Needs a durable Postgres-backed checkpointer
// (e.g. @langchain/langgraph-checkpoint-postgres) before real production deployment
// since MemorySaver loses pending approvals on restart.
function routeGenerateCypher(state: QueryGraphState) {
  if (state.clarificationNeeded) return END;
  return 'executeCypher';
}

const checkpointer = new MemorySaver();

const workflow = new StateGraph(QueryGraphAnnotation)
  .addNode('loadMemory', loadMemory)
  .addNode('analyzeIntent', analyzeIntent)
  .addNode('retrieve', retrieve)
  .addNode('generateCypher', generateCypher)
  .addNode('executeCypher', executeCypher)
  .addNode('validateProposal', validateProposal)
  .addNode('proposeWrite', proposeWrite)
  .addNode('executeWrite', executeWrite)
  .addNode('cancelWrite', cancelWrite)
  .addEdge(START, 'loadMemory')
  .addEdge('loadMemory', 'analyzeIntent')
  .addConditionalEdges('analyzeIntent', routeIntent, {
    'retrieve': 'retrieve',
    'validateProposal': 'validateProposal'
  })
  .addEdge('retrieve', 'generateCypher')
  .addConditionalEdges('generateCypher', routeGenerateCypher, {
    'executeCypher': 'executeCypher',
    [END]: END
  })
  .addConditionalEdges('executeCypher', shouldRetryCypher, {
    'generateCypher': 'generateCypher',
    [END]: END,
  })
  .addEdge('validateProposal', 'proposeWrite')
  .addConditionalEdges('proposeWrite', routeProposal, {
    'executeWrite': 'executeWrite',
    'cancelWrite': 'cancelWrite',
    [END]: END
  })
  .addEdge('executeWrite', END)
  .addEdge('cancelWrite', END);

export const agenticNlQueryApp = workflow.compile({ checkpointer });

// Legacy entrypoint for non-chat requests (just generates a threadId)
export async function executeAgenticNlQuery(
  caseId: string, 
  userId: string, 
  question: string
): Promise<AgenticNlQueryResponse> {
  const { randomUUID } = await import('crypto');
  const threadId = randomUUID();
  const res = await submitChatQuery(caseId, userId, question, threadId);
  if ('pendingApproval' in res) {
    throw new Error('Graph suspended for approval, which is not supported in the legacy endpoint.');
  }
  return res as AgenticNlQueryResponse;
}

export async function submitChatQuery(
  caseId: string, 
  userId: string, 
  question: string,
  threadId: string,
  initialState: Partial<QueryGraphState> = {}
) {
  const config = { configurable: { thread_id: threadId } };
  
  const stateUpdate = {
    caseId, userId, question,
    ...initialState,
    cypherAttempts: 0,
    cypherError: null,
    cypher: null,
    ragContextUsed: false,
    ragGrade: null,
    ragContext: [],
    hypotheticalDocument: null,
    clarificationNeeded: null,
    cypherParams: null,
    intent: null,
    proposal: null,
    proposalStatus: null,
    results: []
  };

  await agenticNlQueryApp.invoke(stateUpdate, config);
  
  const snapshot = await agenticNlQueryApp.getState(config); console.log('GET_STATE returned:', snapshot);
  if (snapshot.next && snapshot.next.length > 0) {
    return { threadId, pendingApproval: snapshot.tasks[0]?.interrupts[0]?.value };
  }
  
  console.log('resumeChatQuery snapshot:', snapshot);
  const finalState = snapshot.values as QueryGraphState;
  
  if (finalState.cypherError) {
    throw new Error(`Failed to execute generated Cypher query. The question may be too complex or ambiguously worded. Previous error: ${finalState.cypherError}`);
  }

  await addMessage(caseId, userId, 'user', question);
  if (finalState.clarificationNeeded) {
    await addMessage(caseId, userId, 'assistant', finalState.clarificationNeeded);
  } else {
    await addMessage(caseId, userId, 'assistant', `Returned ${finalState.results.length} result(s).`);
  }

  return {
    threadId,
    cypher: finalState.cypher as string | undefined,
    results: finalState.results,
    ragContext: finalState.ragContext?.map(r => r.text) || [],
    ragGrade: finalState.ragGrade,
    ragContextUsed: finalState.ragContextUsed,
    cypherAttempts: finalState.cypherAttempts,
    hypotheticalDocument: finalState.hypotheticalDocument,
    clarificationNeeded: finalState.clarificationNeeded,
    mode: 'llm',
  } as AgenticNlQueryResponse;
}

export async function resumeChatQuery(threadId: string, decision: 'approve' | 'reject', user: { id: string, role: string, policeStationId?: string }) {
  const config = { configurable: { thread_id: threadId } };
  const snapshot = await agenticNlQueryApp.getState(config);
  
  const currentState = snapshot.values as QueryGraphState;
  if (user.role === 'INSPECTOR') {
    const prisma = (await import('../lib/db.js')).default;
    const caseRec = await prisma.case.findUnique({ where: { id: currentState.caseId } });
    if (!caseRec || caseRec.policeStationId !== user.policeStationId) {
      throw new Error('Forbidden: You can only approve proposals for cases in your own police station.');
    }
  }

  if (!snapshot.next || snapshot.next.length === 0) {
    throw new Error('Thread is not waiting for approval');
  }

  await agenticNlQueryApp.invoke(new Command({ resume: decision }), config);
  
  const newSnapshot = await agenticNlQueryApp.getState(config);
  const finalState = newSnapshot.values as QueryGraphState;
  
  return { results: finalState.results };
}
