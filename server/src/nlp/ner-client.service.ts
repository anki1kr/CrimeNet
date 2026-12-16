import { z } from 'zod';
import { env } from '../env.js';
import { serviceHeaders } from '../utils/service-headers.js';

/** Mirrors `ExtractResponse` in ner-service/main.py. Absent values arrive as `null`. */
const optionalText = z.string().nullish().transform((value) => value ?? undefined);
const optionalScore = z.number().nullish().transform((value) => value ?? undefined);

const responseSchema = z.object({
  entities: z.array(
    z.object({
      start: z.number().int(),
      end: z.number().int(),
      text: z.string(),
      label: z.string(),
      normalized: optionalText,
      confidence: optionalScore,
      source: z.string(),
    }),
  ),
  relations: z.array(
    z.object({
      subject: z.string(),
      predicate: z.string(),
      object: z.string(),
      confidence: optionalScore,
      evidenceSpan: optionalText,
    }),
  ),
});

export type NERResponse = z.infer<typeof responseSchema>;
export type ExtractedEntity = NERResponse['entities'][number];
export type ExtractedRelation = NERResponse['relations'][number];

/** The service refused the request or answered with something else; asking again cannot help. */
class NerContractError extends Error {}

async function extractOne(text: string, maxRetries: number, timeoutMs: number): Promise<NERResponse> {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(`${env.NER_SERVICE_URL}/extract`, {
        method: 'POST',
        headers: serviceHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ text }),
        signal: AbortSignal.timeout(timeoutMs),
      });

      if (!response.ok) {
        const message = `NER service failed with status ${response.status}`;
        const retryable = response.status >= 500 || response.status === 429;
        throw retryable ? new Error(message) : new NerContractError(message);
      }

      const parsed = responseSchema.safeParse(await response.json());
      if (!parsed.success) throw new NerContractError('NER service sent an unexpected reply');
      return parsed.data;
    } catch (err) {
      if (err instanceof NerContractError || attempt >= maxRetries) throw err;
      await new Promise((resolve) => setTimeout(resolve, 2 ** attempt * 500));
    }
  }
}

/**
 * Runs the NER service over each text. The service takes one text per request; the calls are
 * made one at a time because its models run on the CPU. Result `i` belongs to `texts[i]`.
 */
export async function extractEntitiesAndRelations(
  texts: string[],
  maxRetries = 3,
  timeoutMs = 60_000,
): Promise<NERResponse[]> {
  const results: NERResponse[] = [];
  for (const text of texts) {
    results.push(await extractOne(text, maxRetries, timeoutMs));
  }
  return results;
}
