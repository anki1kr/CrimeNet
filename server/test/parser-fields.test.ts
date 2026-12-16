/** The FIR fields read from a file reach its chunks, whatever the file type. */
import { describe, expect, it, mock } from 'bun:test';

const FIR = 'District: Pune\nAccused Particulars: Imran Sheikh\n';
mock.module('../src/env.js', () => ({
  env: { DOCUMENT_ANALYSIS_SERVICE_URL: 'http://localhost:9', INTERNAL_SERVICE_KEY: 'k' },
}));
mock.module('../src/lib/db.js', () => ({ default: {} }));
mock.module('../src/utils/artifact.js', () => ({ createAndAnchorArtifact: async () => ({}) }));
mock.module('../src/parsers/doc/extract-doc.ts', () => ({ extractDocText: async () => ({ text: FIR }) }));

const { chunkPages } = await import('../src/parsers/pdf/chunk-pages.js');
const { extractStructuredFields } = await import('../src/parsers/doc/extract-structured-fields.js');
await import('../src/parsers/doc/chunk-doc.js');
await import('../src/parsers/image/chunk-image.js');
const { rawChunk } = await import('../src/parsers/registry.js');

const accused = { accusedParticulars: { value: 'Imran Sheikh' } };

describe('structured FIR fields on chunks', () => {
  it('keeps them for a PDF', async () => {
    const chunks = await chunkPages([{ pageNumber: 1, totalPages: 1, text: FIR }], {}, extractStructuredFields(FIR));
    expect(chunks[0]!.metadata.recognizedFields).toMatchObject(accused);
  });

  it('reads them from a Word file', async () => {
    const chunks = await rawChunk({ buffer: Buffer.from('x'), fileName: 'fir.docx', mimeType: 'application/msword' });
    expect(chunks[0]!.metadata.recognizedFields).toMatchObject(accused);
  });

  it('reads them from a photographed page', async () => {
    const original = globalThis.fetch;
    globalThis.fetch = (async () => new Response(JSON.stringify({ pages: [{ text: FIR }] }))) as unknown as typeof fetch;
    try {
      const chunks = await rawChunk({ buffer: Buffer.from('x'), fileName: 'fir.png', mimeType: 'image/png' });
      expect(chunks[0]!.metadata.recognizedFields).toMatchObject(accused);
    } finally {
      globalThis.fetch = original;
    }
  });
});
