import { z } from 'zod';
import { runStructuredLlm } from '../lib/llm-harness.js';
import type { RetrievedChunk } from './retriever.js';

export const GroundingEvaluationSchema = z.object({
  score: z.number().min(0).max(1),
  unsupportedSentences: z.array(z.string()),
  reasoning: z.string(),
  correctedAnswer: z.string()
});

const GROUNDING_PROMPT = `
You are an expert fact-checker. Review the provided answer and the source context.
Determine if every factual claim in the answer is directly supported by the context.

If a sentence in the answer is NOT supported by the context, add it to 'unsupportedSentences'.
Calculate a 'score' from 0.0 to 1.0 representing the proportion of supported claims.
Provide a 'correctedAnswer' which removes or flags the unsupported sentences. If the answer is already fully supported, 'correctedAnswer' should match the original answer.

Answer to evaluate:
{answer}

Source Context:
{context}
`;

export async function checkGroundedness(
  answer: string,
  chunks: RetrievedChunk[],
  graphFacts: string[] = []
): Promise<z.infer<typeof GroundingEvaluationSchema>> {
  const contextStr = chunks.map(c => `[Chunk ${c.chunkId}]\n${c.text}`).join('\n\n') +
                     '\n\n' + graphFacts.map((f, idx) => `[GraphFact ${idx}]\n${f}`).join('\n');

  try {
    const result = await runStructuredLlm({
      prompt: GROUNDING_PROMPT,
      schema: GroundingEvaluationSchema,
      input: { answer, context: contextStr },
      context: 'rag-grounding'
    });
    return result;
  } catch {
    // If validation fails, fail open but score 0
    return {
      score: 0,
      unsupportedSentences: [],
      reasoning: 'Groundedness check failed.',
      correctedAnswer: answer
    };
  }
}
