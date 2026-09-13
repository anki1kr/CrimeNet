export interface ExtractedEntity {
  text: string;
  label: string;
}

export interface ExtractedRelation {
  source: string;
  relation: string;
  target: string;
}

export interface NERResponse {
  entities: ExtractedEntity[];
  relations: ExtractedRelation[];
}

/**
 * Thin REST client to the Python NER service.
 * Defaults to localhost:8000 (accessible via docker-compose).
 */
export async function extractEntitiesAndRelations(text: string): Promise<NERResponse> {
  const nerServiceUrl = process.env.NER_SERVICE_URL || 'http://localhost:8000';
  
  const response = await fetch(`${nerServiceUrl}/extract`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`NER service failed with status ${response.status}: ${errorText}`);
  }

  return response.json() as Promise<NERResponse>;
}
