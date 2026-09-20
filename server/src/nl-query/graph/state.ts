import { Annotation } from '@langchain/langgraph';
import { z } from 'zod';
import type { SemanticSearchResult } from '../../vector-search/narrative-vector.service.js';
import type { NlQueryResponse } from '../cypher-generator.service.js';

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
