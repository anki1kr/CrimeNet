import { describe, it, expect, mock, beforeEach, afterEach } from 'bun:test';
mock.module('../../env.js', () => ({
  env: {
    DOCUMENT_ENHANCEMENT_SERVICE_URL: 'http://test-enhancement',
    INTERNAL_SERVICE_KEY: 'test-key',
    OPENAI_API_KEY: 'test-key'
  }
}));

mock.module('mem0ai', () => ({
  default: class MemoryClient { constructor() {} },
  MemoryClient: class MemoryClient { constructor() {} },
}));

mock.module('tesseract.js', () => ({
  createWorker: async () => ({
    recognize: async () => ({ data: { text: 'OCR text here' } }),
    terminate: async () => {}
  })
}));

mock.module('openai', () => {
  class MockOpenAI {
    chat = {
      completions: {
        create: async () => ({
          choices: [{ message: { content: '{"description":"A test image","containsFace":true,"faceCount":1}' } }]
        })
      }
    };
  }
  return { default: MockOpenAI, OpenAI: MockOpenAI };
});

import { extractImageText } from './extract-image-text.js';
import { env } from '../../env.js';

const originalFetch = global.fetch;

describe('extractImageText', () => {
  beforeEach(() => {
    env.DOCUMENT_ENHANCEMENT_SERVICE_URL = 'http://test-enhancement';
    env.INTERNAL_SERVICE_KEY = 'test-key';
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('calls enhancement service and uses enhanced buffer for OCR', async () => {
    let enhancementCalled = false;
    global.fetch = mock(async (url: string, opts?: any) => {
      if (url.includes('mem0.ai')) {
        return { ok: true, status: 200, json: async () => ({}) } as any;
      }
      if (url.includes('/enhance-image')) {
        enhancementCalled = true;
        return {
          ok: true, headers: new Headers(), arrayBuffer: async () => Buffer.from('enhanced-buffer-bytes')
        } as any;
      }
      if (url.includes('api.openai.com')) {
        return {
          ok: true,
          headers: new Headers({ 'content-type': 'application/json' }),
          text: async () => JSON.stringify({ choices: [{ message: { content: '{\"description\":\"A test image\",\"containsFace\":true,\"faceCount\":1}' } }] }),
          json: async () => ({
            choices: [{ message: { content: '{"description":"A test image","containsFace":true,"faceCount":1}' } }]
          })
        } as any;
      }
      return { ok: false } as any;
    }) as any;

    const res = await extractImageText(Buffer.from('raw-image'), 'image/jpeg');
    expect(enhancementCalled).toBe(true);
    expect(res.ocrText).toBe('OCR text here');
    expect(res.description).toBe('A test image');
  });

  it('falls back gracefully if enhancement service fails', async () => {
    let enhancementCalled = false;
    global.fetch = mock(async (url: string, opts?: any) => {
      if (url.includes('mem0.ai')) {
        return { ok: true, status: 200, json: async () => ({}) } as any;
      }
      if (url.includes('/enhance-image')) {
        enhancementCalled = true;
        return {
          ok: false,
          status: 500,
          statusText: 'Internal Server Error'
        } as any;
      }
      if (url.includes('api.openai.com')) {
        return {
          ok: true,
          headers: new Headers({ 'content-type': 'application/json' }),
          text: async () => JSON.stringify({ choices: [{ message: { content: '{\"description\":\"A test image\",\"containsFace\":true,\"faceCount\":1}' } }] }),
          json: async () => ({
            choices: [{ message: { content: '{"description":"A test image","containsFace":true,"faceCount":1}' } }]
          })
        } as any;
      }
      return { ok: false } as any;
    }) as any;

    const res = await extractImageText(Buffer.from('raw-image'), 'image/jpeg');
    expect(enhancementCalled).toBe(true);
    expect(res.ocrText).toBe('OCR text here'); // OCR still runs on raw buffer
  });
});


