export interface WriteProposal {
  type: string;
  personId?: string;
  evidenceFileId?: string;
  personAId?: string;
  personBId?: string;
  assetId?: string;
  assetType?: string;
  relationshipType?: string;
  reasoning: string;
  format?: string;
}

/** A passage an answer cites. */
export interface AnswerSource {
  label: string;
  chunkId: string;
  evidenceFileId: string | null;
  fileName: string | null;
  page: number | null;
  text: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'agent';
  content: string;
  isError?: boolean;
  sources?: AnswerSource[];
  /** Share of the answer its sources support; null when that could not be checked. */
  groundednessScore?: number | null;
  attachment?: string;
  isPendingApproval?: boolean;
  proposal?: WriteProposal;
  proposalType?: string;
  resolvedNames?: Record<string, string>;
}
