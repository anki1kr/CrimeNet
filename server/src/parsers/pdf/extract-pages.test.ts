// @ts-nocheck
import { describe, it, expect, mock, beforeEach, afterEach } from 'bun:test';
mock.module('../../env.js', () => ({
  env: {
    DOCUMENT_ANALYSIS_SERVICE_URL: 'http://test-analysis',
    INTERNAL_SERVICE_KEY: 'test-key',
    MEM0_API_KEY: 'test-key'
  }
}));

mock.module('mem0ai', () => ({
  default: class MemoryClient { constructor() {} },
  MemoryClient: class MemoryClient { constructor() {} },
}));

import { extractPages } from './extract-pages.js';
import { env } from '../../env.js';

const originalFetch = global.fetch;
global.fetch = mock(async (url: string, opts?: any) => {
  if (url.includes('mem0.ai')) {
    return { ok: true, status: 200, json: async () => ({}) } as any;
  }
  return originalFetch(url as any, opts);
});

describe('extractPages', () => {
  beforeEach(() => {
    env.DOCUMENT_ANALYSIS_SERVICE_URL = 'http://test-analysis';
    env.INTERNAL_SERVICE_KEY = 'test-key';
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('calls analysis service correctly', async () => {
    global.fetch = mock(async (url: string) => {
      if (url.includes('/analyze')) {
        return {
          ok: true,
          json: async () => ({
            totalPages: 2,
            pages: [
              { pageNumber: 1, text: 'Page 1 text', tables: [], pageClass: 'text' },
              { pageNumber: 2, text: 'OCR text for page 2', tables: [], pageClass: 'scan' }
            ]
          })
        } as any;
      }
      return { ok: false } as any;
    }) as any;

    const pages = await extractPages(Buffer.from('pdf-buffer'));
    
    expect(pages.length).toBe(2);
    expect(pages[0].text).toBe('Page 1 text');
    expect(pages[1].text).toBe('OCR text for page 2');
  });

  it('throws error if analysis service fails', async () => {
    global.fetch = mock(async (url: string) => {
      if (url.includes('/analyze')) {
        return {
          ok: false,
          status: 500,
          text: async () => 'Internal Server Error'
        } as any;
      }
      return { ok: false } as any;
    }) as any;

    let err: any;
    try {
      await extractPages(Buffer.from('pdf-buffer'));
    } catch(e) {
      err = e;
    }
    
    expect(err).toBeDefined();
    expect(err.message).toContain('Document analysis failed');
  });
});
