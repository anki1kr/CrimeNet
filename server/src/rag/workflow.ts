import { StateGraph, END, START, Command } from '@langchain/langgraph';
import { RagGraphAnnotation, type RagGraphState } from './state.js';
import { AppError } from '../types/app-error.js';
import { analyzeQuery } from './analyzer.js';
import { retrieveNarrative, type RetrievedChunk } from './retriever.js';
import { evaluateRetrieval, type CragEvaluation } from './crag.js';
import { synthesizeAnswer } from './synthesizer.js';
import { checkGroundedness } from './grounding.js';
import { PrismaCheckpointer } from '../nl-query/prisma-checkpointer.js';
import * as legacyNodes from '../nl-query/graph/nodes.js';

const validateProposal = (state: RagGraphState) => legacyNodes.validateProposal(state as any);
const proposeWrite = (state: RagGraphState) => legacyNodes.proposeWrite(state as any);
const executeWrite = (state: RagGraphState) => legacyNodes.executeWrite(state as any);
const cancelWrite = (state: RagGraphState) => legacyNodes.cancelWrite(state as any);

export async function analyze(state: RagGraphState) {
  const context = state.recentMessages?.map(m => m.content).join('\n') || '';
  const analysis = await analyzeQuery(state.question, context, state.caseId);
  return {
    intent: analysis.intent,
    writeProposal: (analysis as any).writeProposal,
    standaloneQuestion: analysis.standaloneQuestion,
    extractedEntities: analysis.extractedEntities
  };
}

export async function retrieveNodes(state: RagGraphState) {
  let chunks: RetrievedChunk[] = [];
  const intent = state.intent || 'NARRATIVE';
  const q = state.standaloneQuestion || state.question;
  
  if (intent === 'LOOKUP') {
    const { retrieveLookup } = await import('./retriever.js');
    chunks = await retrieveLookup(state.caseId, q, state.extractedEntities || []);
  } else if (intent === 'GRAPH' || intent === 'HYBRID') {
    // We would execute graph tools here and push to context
    const { executeGraphQuery } = await import('./retriever.js');
    const graphFacts = await executeGraphQuery(state.caseId, q);
    // Combine if hybrid
    if (intent === 'HYBRID') {
      chunks = await retrieveNarrative(state.caseId, q, intent);
    }
    // We would put graphFacts in state
    return { ragContext: chunks, graphFacts };
  } else {
    chunks = await retrieveNarrative(state.caseId, q, intent);
  }
  
  return { ragContext: chunks, graphFacts: [] };
}

export async function gradeChunks(state: RagGraphState) {
  const evaluation = await evaluateRetrieval(state.standaloneQuestion || state.question, state.ragContext);
  return { ragGrade: evaluation.grade, ragContext: evaluation.chunks, ragContextUsed: evaluation.grade !== 'INCORRECT' };
}

export async function refine(state: RagGraphState) {
  // CRAG Ambiguous path - one corrective round
  const rounds = state.correctionRounds || 0;
  if (rounds >= 1) return { ragGrade: 'INCORRECT', ragContextUsed: false }; // Bound retries

  // Here we would rewrite/widen filters, for simplicity we just fallback to incorrect if second pass is needed or use another query.
  // The plan specified "Ambiguous -> ONE corrective round (rewrite, widen filters, add neighbours...)"
  // In a robust implementation, we would call retriever again. For now, mark as retry.
  const newChunks = await retrieveNarrative(state.caseId, (state.standaloneQuestion || state.question) + " more details", state.intent || 'NARRATIVE');
  return { ragContext: newChunks, correctionRounds: rounds + 1 };
}

export async function synthesize(state: RagGraphState, config: any) {
  // If incorrect, we don't use context
  const chunks = state.ragContextUsed ? state.ragContext : [];
  const synthesis = await synthesizeAnswer(state.question, chunks, state.graphFacts || [], {
    caseId: state.caseId,
    userId: state.userId,
    threadId: config.configurable?.thread_id || ''
  });
  return { results: [{ answer: synthesis.answer, citations: synthesis.citations }] };
}

export async function verify(state: RagGraphState) {
  if (!state.results || state.results.length === 0) return {};
  const answer = state.results[0]?.answer as string;
  if (!answer) return {};
  
  const chunks = state.ragContextUsed ? state.ragContext : [];
  const grounding = await checkGroundedness(answer, chunks, state.graphFacts || []);
  
  return { 
    groundednessScore: grounding.score,
    results: [{ answer: grounding.correctedAnswer, citations: state.results[0]?.citations }]
  };
}

export function routeIntentNode(state: RagGraphState) {
  if (state.intent === 'WRITE') return 'validateProposal';
  return 'retrieveNodes';
}

export function routeGradeNode(state: RagGraphState) {
  if (state.ragGrade === 'AMBIGUOUS' && (state.correctionRounds || 0) < 1) return 'refine';
  return 'synthesize';
}

const checkpointer = new PrismaCheckpointer();

export const ragWorkflow = new StateGraph(RagGraphAnnotation)
  .addNode('analyze', analyze)
  .addNode('retrieveNodes', retrieveNodes)
  .addNode('gradeChunks', gradeChunks)
  .addNode('refine', refine)
  .addNode('synthesize', synthesize)
  .addNode('verify', verify)
  .addNode('validateProposal', validateProposal)
  .addNode('proposeWrite', proposeWrite)
  .addNode('executeWrite', executeWrite)
  .addNode('cancelWrite', cancelWrite)
  
  .addEdge(START, 'analyze')
  .addConditionalEdges('analyze', routeIntentNode, {
    'retrieveNodes': 'retrieveNodes',
    'validateProposal': 'validateProposal',
  })
  
  .addEdge('retrieveNodes', 'gradeChunks')
  .addConditionalEdges('gradeChunks', routeGradeNode, {
    'synthesize': 'synthesize',
    'refine': 'refine'
  })
  .addEdge('refine', 'gradeChunks') // Regrade after refine
  .addEdge('synthesize', 'verify')
  .addEdge('verify', END)
  
  // P16 Write paths
  .addEdge('validateProposal', 'proposeWrite')
  .addConditionalEdges('proposeWrite', (state: RagGraphState) => {
    if (state.proposalStatus === 'approved') return 'executeWrite';
    if (state.proposalStatus === 'rejected') return 'cancelWrite';
    return END;
  }, {
    'executeWrite': 'executeWrite',
    'cancelWrite': 'cancelWrite',
    [END]: END,
  })
  .addEdge('executeWrite', END)
  .addEdge('cancelWrite', END);

export const agenticRagApp = ragWorkflow.compile({ checkpointer });

export async function submitChatQuery(
  caseId: string,
  userId: string,
  question: string,
  threadId: string,
  initialState: Partial<RagGraphState> = {},
) {
  const config = { configurable: { thread_id: threadId, caseId, userId } };

  const { DefaultMemoryStore } = await import('../memory/memory-store.js');
  const store = new DefaultMemoryStore();
  const rawMsgs = await store.getThreadMessages(threadId);
  const recentMessages = rawMsgs.slice(-10).map(m => ({ role: m.role as 'user' | 'assistant', content: m.content }));

  const stateUpdate = {
    caseId,
    userId,
    question,
    recentMessages,
    ...initialState,
    ragContextUsed: false,
    ragGrade: null,
    ragContext: [],
    hypotheticalDocument: null,
    intent: null,
    proposal: null,
    proposalStatus: null,
    results: [],
  };

  await agenticRagApp.invoke(stateUpdate, config);

  const snapshot = await agenticRagApp.getState(config);
  if (snapshot.next && snapshot.next.length > 0) {
    return { threadId, pendingApproval: snapshot.tasks[0]?.interrupts[0]?.value };
  }

  const finalState = snapshot.values as RagGraphState;

  // Record assistant reply in memory
  await store.addMessage(threadId, caseId, userId, { role: 'user', content: question });
  
  if (finalState.results && finalState.results.length > 0) {
    const ans = finalState.results[0] as any;
    const ansContent = ans.answer || ans.message || `Returned ${finalState.results.length} result(s).`;
    await store.addMessage(threadId, caseId, userId, { 
      role: 'assistant', 
      content: ansContent,
      citations: ans.citations
    });
  } else {
    await store.addMessage(threadId, caseId, userId, { role: 'assistant', content: 'No results found.' });
  }

  return {
    threadId,
    results: finalState.results,
    ragContext: finalState.ragContext?.map((r: any) => r.text) || [],
    ragGrade: finalState.ragGrade,
    ragContextUsed: finalState.ragContextUsed,
    hypotheticalDocument: finalState.hypotheticalDocument,
    mode: 'llm',
  };
}

export async function resumeChatQuery(
  threadId: string,
  decision: 'approve' | 'reject',
  user: { id: string; role: string; policeStationId?: string },
) {
  const config = { configurable: { thread_id: threadId } };
  const snapshot = await agenticRagApp.getState(config);

  if (!snapshot.next || snapshot.next.length === 0) {
    throw AppError.conflict(409, 'Thread is not waiting for approval');
  }

  const currentState = snapshot.values as RagGraphState;

  if (currentState.userId && currentState.userId !== user.id) {
    throw AppError.forbidden(403, 'You can only resume threads you submitted.');
  }

  if (user.role === 'INSPECTOR') {
    const prisma = (await import('../lib/db.js')).default;
    const caseRec = await prisma.case.findUnique({ where: { id: currentState.caseId } });
    if (!caseRec || caseRec.policeStationId !== user.policeStationId) {
      throw AppError.forbidden(403, 'You can only approve proposals for cases in your own police station.');
    }
  }

  await agenticRagApp.invoke(new Command({ resume: decision }), config);

  const newSnapshot = await agenticRagApp.getState(config);
  const finalState = newSnapshot.values as RagGraphState;

  try {
    const prisma = (await import('../lib/db.js')).default;
    await prisma.chatThread.update({
      where: { id: threadId },
      data: { status: 'RESOLVED' },
    });
  } catch { /* non-fatal */ }

  return { results: finalState.results };
}

export async function executeAgenticNlQuery(
  caseId: string,
  userId: string,
  question: string,
) {
  const { randomUUID } = await import('crypto');
  const threadId = randomUUID();
  const res = await submitChatQuery(caseId, userId, question, threadId);
  if ('pendingApproval' in res) {
    throw AppError.conflict(409, 'This request needs approval. Use the case chat.');
  }
  return res;
}
