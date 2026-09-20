import { StateGraph, END, START, MemorySaver, Command } from '@langchain/langgraph';
import { QueryGraphAnnotation, type QueryGraphState, type AgenticNlQueryResponse } from './state.js';
import {
  loadMemory,
  analyzeIntent,
  retrieve,
  generateCypher,
  executeCypher,
  validateProposal,
  proposeWrite,
  executeWrite,
  cancelWrite,
  routeIntent,
  routeProposal,
  shouldRetryCypher,
  routeGenerateCypher,
} from './nodes.js';
import { addMessage } from '../memory.service.js';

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
    const prisma = (await import('../../lib/db.js')).default;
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
