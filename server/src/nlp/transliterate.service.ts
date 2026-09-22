import { env } from '../env.js';
import { serviceHeaders } from '../utils/service-headers.js';

export async function transliterateIndicToLatin(text: string): Promise<string> {
  if (!text) return text;
  
  // Basic check to see if it even contains Devnagari (or other Indic scripts if extended)
  if (!/[\u0900-\u097F]/.test(text) || env.NODE_ENV === 'test') {
    return text.toLowerCase();
  }

  try {
    const baseUrl = (env as any).NER_SERVICE_URL || 'http://localhost:8000';
    if (baseUrl === 'undefined' || !baseUrl) return text.toLowerCase();
    
    const response = await fetch(`${baseUrl}/transliterate`, {
      method: 'POST',
      headers: serviceHeaders(),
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
