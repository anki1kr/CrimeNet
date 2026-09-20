// @ts-nocheck
import { describe, it, expect, mock, beforeEach, afterEach } from 'bun:test';
mock.module('../../env.js', () => ({
  env: {
    DOCUMENT_ENHANCEMENT_SERVICE_URL: 'http://test-enhancement',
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

let parseCallCount = 0;

mock.module('pdf-parse', () => {
  return {
    PDFParse: class MockPDFParse {
      constructor(opts: any) {
        parseCallCount++;
      }
      async getText() {
        if (parseCallCount === 1) {
          return {
            total: 2,
            pages: [
              { num: 1, text: 'Page 1 text' },
              { num: 2, text: '   ' } // Blank page triggers fallback
            ]
          };
        } else {
          return {
            total: 2,
            pages: [
              { num: 1, text: 'Page 1 text' },
              { num: 2, text: 'OCR text for page 2' }
            ]
          };
        }
      }
    }
  };
});

describe('extractPages', () => {
  beforeEach(() => {
    env.DOCUMENT_ENHANCEMENT_SERVICE_URL = 'http://test-enhancement';
    env.INTERNAL_SERVICE_KEY = 'test-key';
    parseCallCount = 0;
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('calls OCR fallback when blank pages are detected', async () => {
    let fallbackCalled = false;
    global.fetch = mock(async (url: string) => {
      if (url.includes('/ocr-pdf')) {
        fallbackCalled = true;
        return {
          ok: true,
          arrayBuffer: async () => Buffer.from('ocr-pdf-buffer')
        } as any;
      }
      return { ok: false } as any;
    }) as any;

    const pages = await extractPages(Buffer.from('pdf-buffer'));
    
    expect(fallbackCalled).toBe(true);
    expect(pages.length).toBe(2);
    expect(pages[0].text).toBe('Page 1 text');
    expect(pages[1].text).toBe('OCR text for page 2');
  });

  it('falls back gracefully if OCR service fails', async () => {
    let fallbackCalled = false;
    global.fetch = mock(async (url: string) => {
      if (url.includes('/ocr-pdf')) {
        fallbackCalled = true;
        return {
          ok: false,
          status: 500,
          statusText: 'Internal Server Error'
        } as any;
      }
      return { ok: false } as any;
    }) as any;

    const pages = await extractPages(Buffer.from('pdf-buffer'));
    
    expect(fallbackCalled).toBe(true);
    // Because fallback failed, the second page remains blank and is skipped.
    expect(pages.length).toBe(1);
    expect(pages[0].text).toBe('Page 1 text');
  });
});

