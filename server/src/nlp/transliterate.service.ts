import { env } from '../env.js';
import { serviceHeaders } from '../utils/service-headers.js';

export async function transliterateIndicToLatin(text: string): Promise<string> {
  if (!text) return text;
  
  // Basic check to see if it even contains Devnagari (or other Indic scripts if extended)
  if (!/[\u0900-\u097F]/.test(text) || env.NODE_ENV === 'test') {
    return text.toLowerCase();
  }

  try {
    const response = await fetch(`${env.NER_SERVICE_URL}/transliterate`, {
      method: 'POST',
      headers: serviceHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ text }),
    });
    
    if (!response.ok) {
      return text.toLowerCase();
    }
    
    const data = (await response.json()) as { text: string };
    return data.text || text.toLowerCase();
  } catch (err) {
    return text.toLowerCase();
  }
}
