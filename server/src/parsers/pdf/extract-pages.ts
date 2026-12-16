import { logger } from '../../utils/logger.js';
import type { PageText } from '../types.js';
import { env } from '../../env.js';

export async function extractPages(buffer: Buffer, password?: string): Promise<PageText[]> {
  if (!env.DOCUMENT_ANALYSIS_SERVICE_URL) {
    throw new Error('DOCUMENT_ANALYSIS_SERVICE_URL is required for parsing PDFs');
  }

  const formData = new FormData();
  formData.append('file', new Blob([buffer as any], { type: 'application/pdf' }), 'doc.pdf');
  if (password) {
    formData.append('password', password);
  }

  const res = await fetch(`${env.DOCUMENT_ANALYSIS_SERVICE_URL}/analyze`, {
    method: 'POST',
    headers: { 'x-internal-service-key': env.INTERNAL_SERVICE_KEY },
    body: formData
  });

  if (!res.ok) {
    throw new Error(`Document analysis failed: ${res.status} ${await res.text()}`);
  }

  const result = await res.json() as { pages: any[], totalPages: number };
  const pages: PageText[] = [];

  for (const page of result.pages) {
    const text = page.text?.trim() || '';
    if (text.length === 0) continue;

    pages.push({
      pageNumber: page.pageNumber,
      totalPages: result.totalPages,
      text,
      tables: page.tables,
      pageClass: page.pageClass,
      confidence: page.confidence ?? undefined
    });
  }

  return pages;
}
