import { logger } from '../../utils/logger.js';
import { END, interrupt } from '@langchain/langgraph';
import { z } from 'zod';
import prisma from '../../lib/db.js';
import { getRecentMessages, getRelevantLongTermMemories } from '../memory.service.js';
import { retrieveWithCorrection } from '../corrective-rag.service.js';
import { GRAPH_SCHEMA, executeNeo4jCypher, resolveMentionsInCase } from '../cypher-generator.service.js';
import { runTextLlm, runStructuredLlm } from '../../lib/llm-harness.js';
import { executeGraphWriteProposal } from '../graph-write-executor.service.js';
import { WriteProposalSchema, type QueryGraphState } from './state.js';
import { AGENTIC_CYPHER_PROMPT } from './prompts.js';

const IntentSchema = z.object({
  intent: z.enum(['read', 'write']).describe("Whether the user's question is asking to read/search data ('read'), or proposing to add/link/write data ('write')."),
  proposal: WriteProposalSchema.nullable().describe("If intent is 'write', the exact structured proposal.")
});

export async function loadMemory(state: QueryGraphState) {
  const [recentMessages, longTermMemories] = await Promise.all([
    getRecentMessages(state.caseId, state.userId),
    getRelevantLongTermMemories(state.caseId, state.userId, state.question, 5)
  ]);
  return { recentMessages, longTermMemories };
}

export async function analyzeIntent(state: QueryGraphState) {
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

export async function retrieve(state: QueryGraphState) {
  const result = await retrieveWithCorrection(state.caseId, state.question);
  return {
    ragContext: result.finalResults,
    ragGrade: result.grade,
    ragContextUsed: result.ragContextUsed,
    hypotheticalDocument: result.hypotheticalDocument,
  };
}

export async function generateCypher(state: QueryGraphState) {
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

export async function executeCypher(state: QueryGraphState) {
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

export async function validateProposal(state: QueryGraphState) {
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

export async function proposeWrite(state: QueryGraphState) {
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

export async function executeWrite(state: QueryGraphState) {
  const proposal = state.proposal;
  if (!proposal) throw new Error('No proposal to execute');
  
  try {
    const result = await executeGraphWriteProposal(proposal, state.userId, state.caseId);
    return { results: [{ message: 'Write proposal executed successfully.', details: result }] };
  } catch (error: any) {
    return { results: [{ message: 'Write proposal execution failed.', error: error.message }] };
  }
}

export async function cancelWrite(state: QueryGraphState) {
  logger.info(state.proposal, '[query-graph] Write proposal REJECTED:');
  return { results: [{ message: 'Write proposal rejected. No changes were made.' }] };
}

export function routeIntent(state: QueryGraphState) {
  if (state.intent === 'write') {
    return 'validateProposal';
  }
  return 'retrieve';
}

export function routeProposal(state: QueryGraphState) {
  if (state.proposalStatus === 'approved') return 'executeWrite';
  if (state.proposalStatus === 'rejected') return 'cancelWrite';
  return END;
}

export function shouldRetryCypher(state: QueryGraphState) {
  if (state.cypherError && state.cypherAttempts < 2) {
    return 'generateCypher';
  }
  return END;
}

export function routeGenerateCypher(state: QueryGraphState) {
  if (state.clarificationNeeded) return END;
  return 'executeCypher';
}
