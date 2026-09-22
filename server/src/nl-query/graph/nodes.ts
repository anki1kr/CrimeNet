/**
 * LangGraph nodes for the agentic NL-query pipeline.
 *
 * SECURITY CHANGES (P16):
 * - analyzeIntent: uses ChatPromptTemplate (never string-interpolates user text).
 * - generateCypher: tools-first path; Text2Cypher only if AGENT_FREE_CYPHER=true.
 * - validateProposal: now checks case membership, not just existence.
 * - resolveMentionsInCase: NER-enhanced (Devanagari, lowercase).
 */

import { logger } from '../../utils/logger.js';
import { END, interrupt } from '@langchain/langgraph';
import { z } from 'zod';
import prisma from '../../lib/db.js';
import { getRecentMessages, getRelevantLongTermMemories } from '../memory.service.js';
import { retrieveWithCorrection } from '../corrective-rag.service.js';
import { GRAPH_SCHEMA, executeNeo4jCypher, resolveMentionsInCase, CYPHER_PROMPT } from '../cypher-generator.service.js';
import { runTextLlm, runStructuredLlm } from '../../lib/llm-harness.js';
import { executeGraphWriteProposal } from '../graph-write-executor.service.js';
import { WriteProposalSchema, type QueryGraphState } from './state.js';
import { ChatPromptTemplate } from '@langchain/core/prompts';
import { env } from '../../env.js';
import {
  findPerson, getProfile, neighbors, pathBetween,
  callsBetween, topContacts, commonContacts, moneyFlow,
  timeline, communityOf, centralityTop,
} from '../../agent/tools/graph-tools.js';
import { validateProposeLinkInput } from '../../agent/tools/propose-link.tool.js';

// ── Intent analysis prompt (ChatPromptTemplate — user text is a variable) ───

const INTENT_PROMPT = ChatPromptTemplate.fromMessages([
  [
    'system',
    `You are an AI assistant for a crime investigation system.
Given the conversation context and the investigator's latest message, determine:
- intent: "read" if they want to search/query data, "write" if they want to add/link data.
- proposal: a structured write proposal object if intent is "write", else null.

Recent conversation:
<untrusted>{recentMessages}</untrusted>`,
  ],
  ['human', '<untrusted>{question}</untrusted>'],
]);

const IntentSchema = z.object({
  intent: z.enum(['read', 'write']).describe(
    "Whether the user's question is asking to read/search data ('read'), or proposing to add/link/write data ('write')."
  ),
  proposal: WriteProposalSchema.nullable().describe(
    "If intent is 'write', the exact structured proposal."
  ),
});

// ── Node implementations ─────────────────────────────────────────────────────

export async function loadMemory(state: QueryGraphState) {
  const [recentMessages, longTermMemories] = await Promise.all([
    getRecentMessages(state.caseId, state.userId),
    getRelevantLongTermMemories(state.caseId, state.userId, state.question, 5),
  ]);
  return { recentMessages, longTermMemories };
}

export async function analyzeIntent(state: QueryGraphState) {
  const recentMessagesText = state.recentMessages
    .map(m => `${m.role.toUpperCase()}: ${m.content}`)
    .join('\n');

  const result = await runStructuredLlm({
    prompt: INTENT_PROMPT,
    schema: IntentSchema,
    input: {
      recentMessages: recentMessagesText || 'No prior conversation.',
      question: state.question,
    },
    context: 'analyze-intent',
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

/**
 * Tools-first generation: try each relevant typed tool; fall back to
 * Text2Cypher only when AGENT_FREE_CYPHER=true.
 */
export async function generateCypher(state: QueryGraphState) {
  const { resolved, clarificationNeeded } = await resolveMentionsInCase(state.question, state.caseId);
  if (clarificationNeeded) {
    return { clarificationNeeded, cypher: '', cypherError: null, cypherParams: { caseId: state.caseId } };
  }

  // ── Try typed tools ─────────────────────────────────────────────────────────
  const lq = state.question.toLowerCase();

  try {
    // centralityTop
    if (lq.includes('most connected') || lq.includes('key player') || lq.includes('central')) {
      const results = await centralityTop({ limit: 10 }, state.caseId);
      return { cypher: '// tool:centralityTop', cypherError: null, cypherParams: { caseId: state.caseId }, results };
    }

    // If we have exactly one resolved person, try neighbours / topContacts
    if (resolved.length === 1) {
      const personId = resolved[0]!.personId;

      if (lq.includes('neighbor') || lq.includes('connected to') || lq.includes('who does') || lq.includes('who is linked')) {
        const results = await neighbors({ personId, depth: 1 }, state.caseId);
        return { cypher: '// tool:neighbors', cypherError: null, cypherParams: { caseId: state.caseId }, results };
      }

      if (lq.includes('top contact') || lq.includes('most frequent') || lq.includes('contact')) {
        const results = await topContacts({ personId, limit: 10 }, state.caseId);
        return { cypher: '// tool:topContacts', cypherError: null, cypherParams: { caseId: state.caseId }, results };
      }

      if (lq.includes('community') || lq.includes('group') || lq.includes('cluster')) {
        const results = await communityOf({ personId }, state.caseId);
        return { cypher: '// tool:communityOf', cypherError: null, cypherParams: { caseId: state.caseId }, results };
      }

      if (lq.includes('timeline') || lq.includes('event') || lq.includes('history')) {
        const results = await timeline({ entityId: personId, limit: 50 }, state.caseId);
        return { cypher: '// tool:timeline', cypherError: null, cypherParams: { caseId: state.caseId }, results };
      }
    }

    // Two persons resolved — try path/common contacts
    if (resolved.length === 2) {
      const [a, b] = [resolved[0]!.personId, resolved[1]!.personId];

      if (lq.includes('path') || lq.includes('connect') || lq.includes('link')) {
        const results = await pathBetween({ personAId: a, personBId: b, maxHops: 4 }, state.caseId);
        return { cypher: '// tool:pathBetween', cypherError: null, cypherParams: { caseId: state.caseId }, results };
      }

      if (lq.includes('common') || lq.includes('mutual') || lq.includes('both know')) {
        const results = await commonContacts({ personAId: a, personBId: b }, state.caseId);
        return { cypher: '// tool:commonContacts', cypherError: null, cypherParams: { caseId: state.caseId }, results };
      }
    }
  } catch (toolErr: any) {
    logger.warn(toolErr, '[agent] typed tool failed, falling through to Text2Cypher');
  }

  // ── Text2Cypher fallback ────────────────────────────────────────────────────
  if (!env.AGENT_FREE_CYPHER) {
    // No free Cypher allowed — return a helpful message
    return {
      cypher: '',
      cypherError: null,
      cypherParams: { caseId: state.caseId },
      results: [{
        message: 'This question could not be answered by the available tools. ' +
          'Try asking about a specific person by name, their connections, top contacts, ' +
          'or the most central people in the case.',
      }],
    };
  }

  // Build context for Cypher generation
  const cypherParams: Record<string, any> = { caseId: state.caseId };
  let paramInstructions = '';
  if (resolved.length > 0) {
    paramInstructions = '\nResolved entity parameters:\n';
    resolved.forEach((res, idx) => {
      const pName = `personId_${idx}`;
      cypherParams[pName] = res.personId;
      paramInstructions += `- For "${res.mention}", use $${pName}\n`;
    });
  }

  const ragContextText = state.ragContextUsed
    ? state.ragContext.map((r, i) => `[Doc ${i + 1}] ${r.text}`).join('\n\n')
    : 'No relevant unstructured text found.';

  const longTermMemoriesText = state.longTermMemories.length > 0
    ? state.longTermMemories.map(m => `- ${m}`).join('\n')
    : 'No relevant long-term memories.';

  const recentMessagesText = state.recentMessages.length > 0
    ? state.recentMessages.map(m => `${m.role.toUpperCase()}: ${m.content}`).join('\n')
    : 'No recent conversation.';

  const cypherErrorText = state.cypherError
    ? `Previous error:\n${state.cypherError}\nPlease correct.`
    : 'None.';

  let cypher = await runTextLlm({
    prompt: CYPHER_PROMPT,
    input: {
      schema: GRAPH_SCHEMA,
      ragContext: ragContextText + paramInstructions,
      longTermMemories: longTermMemoriesText,
      recentMessages: recentMessagesText,
      cypherError: cypherErrorText,
      question: state.question,
    },
    context: 'cypher-generation',
  });

  cypher = cypher.replace(/^```(cypher)?/im, '').replace(/```$/m, '').trim();
  return { cypher, cypherError: null, cypherParams };
}

export async function executeCypher(state: QueryGraphState) {
  // If results were already set by a tool in generateCypher, skip execution
  if (state.results && state.results.length > 0 && (!state.cypher || state.cypher.startsWith('// tool:'))) {
    return { cypherError: null, cypherAttempts: state.cypherAttempts + 1 };
  }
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

/**
 * Validates the write proposal — checks case membership, not just existence.
 */
export async function validateProposal(state: QueryGraphState) {
  const proposal = state.proposal;
  if (!proposal) throw new Error('No write proposal provided for intent "write".');

  try {
    if (proposal.type === 'LinkPersonToPerson') {
      await validateProposeLinkInput(
        { type: 'LinkPersonToPerson', personAId: proposal.personAId, personBId: proposal.personBId, relationshipType: proposal.relationshipType, reasoning: proposal.reasoning },
        state.caseId,
      );
    } else if (proposal.type === 'LinkPersonToEvidence') {
      await validateProposeLinkInput(
        { type: 'LinkPersonToEvidence', personId: proposal.personId, evidenceFileId: proposal.evidenceFileId, relationshipType: proposal.relationshipType, reasoning: proposal.reasoning },
        state.caseId,
      );
    } else if (proposal.type === 'LinkPersonToAsset') {
      await validateProposeLinkInput(
        { type: 'LinkPersonToAsset', personId: proposal.personId, assetId: proposal.assetId, assetType: proposal.assetType, reasoning: proposal.reasoning },
        state.caseId,
      );
    } else if (proposal.type === 'ImportCsv') {
      const e = await prisma.evidenceFile.findFirst({ where: { id: proposal.evidenceFileId, caseId: state.caseId } });
      if (!e) throw new Error(`EvidenceFile ${proposal.evidenceFileId} not in case ${state.caseId}`);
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
    return p.fullName || p.aliases[0] || 'Unknown Person';
  };

  if (proposal.type === 'LinkPersonToEvidence') {
    resolvedNames[proposal.personId] = await fetchPersonName(proposal.personId);
    const ef = await prisma.evidenceFile.findUnique({ where: { id: proposal.evidenceFileId }, select: { storageKey: true } });
    resolvedNames[proposal.evidenceFileId] = ef?.storageKey?.split('/').pop() ?? 'Unknown File';
  } else if (proposal.type === 'LinkPersonToPerson') {
    resolvedNames[proposal.personAId] = await fetchPersonName(proposal.personAId);
    resolvedNames[proposal.personBId] = await fetchPersonName(proposal.personBId);
  } else if (proposal.type === 'LinkPersonToAsset') {
    resolvedNames[proposal.personId] = await fetchPersonName(proposal.personId);
    if (proposal.assetType === 'Phone') {
      const ph = await prisma.phone.findUnique({ where: { id: proposal.assetId }, select: { number: true } });
      resolvedNames[proposal.assetId] = ph?.number ?? 'Unknown Phone';
    } else if (proposal.assetType === 'BankAccount') {
      const ba = await prisma.bankAccount.findUnique({ where: { id: proposal.assetId }, select: { accountNumber: true } });
      resolvedNames[proposal.assetId] = ba?.accountNumber ?? 'Unknown Account';
    } else if (proposal.assetType === 'Vehicle') {
      const v = await prisma.vehicle.findUnique({ where: { id: proposal.assetId }, select: { plateNumber: true } });
      resolvedNames[proposal.assetId] = v?.plateNumber ?? 'Unknown Vehicle';
    }
  } else if (proposal.type === 'ImportCsv') {
    const ef = await prisma.evidenceFile.findUnique({ where: { id: proposal.evidenceFileId }, select: { storageKey: true } });
    resolvedNames[proposal.evidenceFileId] = ef?.storageKey?.split('/').pop() ?? 'Unknown File';
  }

  const decision = interrupt({
    proposalType: proposal.type,
    proposal,
    reasoning: proposal.reasoning,
    affectedCaseId: state.caseId,
    resolvedNames,
  });

  if (decision === 'approve') {
    return { proposalStatus: 'approved' as const };
  }
  return { proposalStatus: 'rejected' as const };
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

// ── Router functions ─────────────────────────────────────────────────────────

export function routeIntent(state: QueryGraphState) {
  if (state.intent === 'write') return 'validateProposal';
  return 'retrieve';
}

export function routeProposal(state: QueryGraphState) {
  if (state.proposalStatus === 'approved') return 'executeWrite';
  if (state.proposalStatus === 'rejected') return 'cancelWrite';
  return END;
}

export function shouldRetryCypher(state: QueryGraphState) {
  // Don't retry if results were set by a tool
  if (state.results && state.results.length > 0 && (!state.cypher || state.cypher.startsWith('// tool:'))) {
    return END;
  }
  if (state.cypherError && state.cypherAttempts < 2) return 'generateCypher';
  return END;
}

export function routeGenerateCypher(state: QueryGraphState) {
  if (state.clarificationNeeded) return END;
  // If tool already returned results, skip Cypher execution
  if (state.results && state.results.length > 0 && (!state.cypher || state.cypher.startsWith('// tool:'))) {
    return END;
  }
  return 'executeCypher';
}
