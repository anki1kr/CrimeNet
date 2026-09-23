import { z } from 'zod';
import { runStructuredLlm } from '../lib/llm-harness.js';
import { resolveMentionsInCase, type ResolvedMention } from '../nl-query/cypher-generator.service.js';
import { WriteProposalSchema, type WriteProposal } from './state.js';

export const IntentSchema = z.object({
  intent: z.enum(['LOOKUP', 'NARRATIVE', 'GRAPH', 'HYBRID', 'WRITE', 'SMALLTALK']),
  timeRange: z.object({
    start: z.string().optional(),
    end: z.string().optional()
  }).optional(),
  language: z.string().optional(),
  standaloneQuestion: z.string(),
  reasoning: z.string(),
  proposal: WriteProposalSchema.optional(),
});

export type AnalyzedQuery = Omit<z.infer<typeof IntentSchema>, 'proposal'> & {
  writeProposal: WriteProposal | null;
  extractedEntities: ResolvedMention[];
};

const ANALYZER_PROMPT = `
You are a routing agent for a police intelligence system.
Analyze the user's latest question in the context of the chat thread.

Determine the intent:
- LOOKUP: Query asks for a specific fact about a specific person/phone/vehicle (e.g. "What is John's phone number?").
- NARRATIVE: Query asks about events, summaries, or context (e.g. "What happened at the bank?", "Summarize the FIR").
- GRAPH: Query asks about connections, networks, or paths (e.g. "How is X connected to Y?", "Who are the top contacts?").
- HYBRID: Combines NARRATIVE and GRAPH (e.g. "Who did he call before the robbery?").
- WRITE: Query proposes adding/editing data (e.g. "Link John to Jane").
- SMALLTALK: General greeting or out-of-domain chat.

Provide a 'standaloneQuestion' which rewrites the latest question so it makes sense on its own, resolving any pronouns (he, she, it) using the thread context.

Thread context:
{threadContext}

Latest question:
{question}
`;

/**
 * Analyzes the query to determine intent, rewrite for context, and extract grounded entities.
 */
export async function analyzeQuery(
  question: string,
  threadContext: string,
  caseId: string
): Promise<AnalyzedQuery> {
  // 1. Rules first: Extract entities. If specific exact identifiers are found (and resolved), we lean towards LOOKUP/GRAPH.
  const { resolved } = await resolveMentionsInCase(question, caseId);
  
  // 2. LLM Fallback for intent classification and standalone question generation.
  const llmResult = await runStructuredLlm({
    prompt: ANALYZER_PROMPT,
    schema: IntentSchema,
    input: {
      question,
      threadContext: threadContext || 'No prior context.',
    },
    context: 'rag-analyze-query',
    // We can use a fast model if supported, runStructuredLlm uses the default configured model.
  });

  return {
    ...llmResult,
    writeProposal: (llmResult as any).proposal || null,
    extractedEntities: resolved || [],
  };
}
