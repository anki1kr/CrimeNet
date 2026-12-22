import { z } from 'zod';
import { runStructuredLlm } from '../lib/llm-harness.js';
import { resolveMentionsInCase, type PersonChoice, type ResolvedMention } from '../nl-query/cypher-generator.service.js';
import type { ChangeRequest } from '../nl-query/resolve-change.js';

export const IntentSchema = z.object({
  intent: z.enum(['LOOKUP', 'NARRATIVE', 'GRAPH', 'HYBRID', 'WRITE', 'SMALLTALK']),
  timeRange: z.object({
    start: z.string().optional(),
    end: z.string().optional()
  }).optional(),
  language: z.string().optional(),
  standaloneQuestion: z.string(),
  reasoning: z.string(),
  // Names as the officer wrote them. Record ids are never asked of the model.
  change: z
    .object({ kind: z.enum(['associate', 'family', 'mentioned_in', 'owns']), person: z.string(), other: z.string() })
    .nullish(),
});

export type AnalyzedQuery = Omit<z.infer<typeof IntentSchema>, 'change'> & {
  change: ChangeRequest | null;
  extractedEntities: ResolvedMention[];
  /** Set when a name in the question fits several people of the case. */
  clarificationNeeded: string | null;
  choices: PersonChoice[];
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

For WRITE only, fill 'change': kind 'associate' (two people know or work with each other), 'family' (they are
related by blood or marriage), 'mentioned_in' (a person
appears in a file) or 'owns' (a person holds or uses a phone, account or vehicle); 'person' is the person's name and
'other' is the second name, the file name or the number, copied exactly as written.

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
  caseId: string,
  chosenPersonIds: string[] = [],
): Promise<AnalyzedQuery> {
  // 1. Rules first: Extract entities. If specific exact identifiers are found (and resolved), we lean towards LOOKUP/GRAPH.
  const { resolved, clarificationNeeded, choices } = await resolveMentionsInCase(question, caseId, chosenPersonIds);
  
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
    change: llmResult.change ?? null,
    extractedEntities: resolved,
    clarificationNeeded: clarificationNeeded ?? null,
    choices: choices ?? [],
  };
}
