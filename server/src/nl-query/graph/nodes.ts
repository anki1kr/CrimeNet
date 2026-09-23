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

import { GRAPH_SCHEMA, executeNeo4jCypher, resolveMentionsInCase, CYPHER_PROMPT } from '../cypher-generator.service.js';
import { runTextLlm, runStructuredLlm } from '../../lib/llm-harness.js';
import { executeGraphWriteProposal } from '../graph-write-executor.service.js';
import { WriteProposalSchema, type RagGraphState as QueryGraphState } from '../../rag/state.js';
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

export async function validateProposal(state: QueryGraphState) {
  const proposal = state.writeProposal;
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
  const proposal = state.writeProposal!;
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
  const proposal = state.writeProposal;
  if (!proposal) throw new Error('No proposal to execute');
  try {
    const result = await executeGraphWriteProposal(proposal, state.userId, state.caseId);
    return { results: [{ message: 'Write proposal executed successfully.', details: result }] };
  } catch (error: any) {
    return { results: [{ message: 'Write proposal execution failed.', error: error.message }] };
  }
}

export async function cancelWrite(state: QueryGraphState) {
  logger.info(state.writeProposal, '[query-graph] Write proposal REJECTED:');
  return { results: [{ message: 'Write proposal rejected. No changes were made.' }] };
}

// ── Router functions ─────────────────────────────────────────────────────────

