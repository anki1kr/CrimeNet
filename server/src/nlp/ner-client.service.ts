import { env } from '../env.js';
import { serviceHeaders } from '../utils/service-headers.js';

export interface ExtractedEntity {
  start: number;
  end: number;
  text: string;
  label: string;
  normalized?: string;
  confidence?: number;
  source: string;
}

export interface ExtractedRelation {
  subject: string;
  predicate: string;
  object: string;
  confidence?: number;
  evidenceSpan?: string;
}

export interface NERResponse {
  entities: ExtractedEntity[];
  relations: ExtractedRelation[];
}

/**
 * Batch REST client to the Python NER service with retries and timeout.
 */
export async function extractEntitiesAndRelations(
  texts: string[],
  maxRetries = 3,
  timeoutMs = 15000
): Promise<NERResponse[]> {
  const nerServiceUrl = env.NER_SERVICE_URL;
  
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(`${nerServiceUrl}/extract`, {
        method: 'POST',
        headers: serviceHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ texts }),
        signal: controller.signal,
      });
      clearTimeout(id);

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`NER service failed with status ${response.status}: ${errorText}`);
      }

      return response.json() as Promise<NERResponse[]>;
    } catch (err: any) {
      clearTimeout(id);
      if (attempt === maxRetries) {
        throw err;
      }
      // Wait before retrying (exponential backoff)
      await new Promise(resolve => setTimeout(resolve, Math.pow(2, attempt) * 500));
    }
  }
  return [];
}
