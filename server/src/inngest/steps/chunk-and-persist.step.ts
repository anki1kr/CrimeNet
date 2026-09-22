import prisma from '../../lib/db.js';
import { randomUUID } from 'crypto';
import { downloadAsBuffer } from '../../storage/object-store.js';
import { rawChunk } from '../../parsers/index.js';
import { batchCreateNarrativeEmbeddings } from '../../repositories/narrative-embedding.repository.js';
import { computeContentHash } from '../../vector/embedding.provider.js';
import { env } from '../../env.js';

export async function chunkAndPersistStep(input: {
  evidenceFileId: string;
  caseId: string;
  storageKey: string;
  fileName: string;
  mimeType: string;
}) {
  const buffer = await downloadAsBuffer(input.storageKey);

  const chunks = await rawChunk({
    buffer,
    fileName: input.fileName,
    mimeType: input.mimeType,
    sourceId: input.evidenceFileId,
  });

  if (!chunks || chunks.length === 0) return 0;

  // Persist directly to CaseNarrativeEmbedding without extracting entities yet.
  const rows = chunks.map((chunk, i) => ({
    id: randomUUID(), // PG PK = Pinecone vector ID
    caseId: input.caseId,
    evidenceFileId: input.evidenceFileId,
    textSnippet: chunk.text,
    extractedEntities: [], // Default empty until extraction
    recognizedFields: chunk.metadata.recognizedFields || {},
    unrecognizedFields: chunk.metadata.unrecognizedFields || {},
    chunkIndex: i,
    page: chunk.metadata.page,
    contentHash: computeContentHash(chunk.text),
    embeddingModel: env.EMBEDDING_MODEL || 'text-embedding-3-small',
    embeddingDim: env.EMBEDDING_DIM || 1536,
    startOffset: chunk.metadata.startOffset,
    endOffset: chunk.metadata.endOffset,
    sectionPath: chunk.metadata.sectionPath,
  }));

  await batchCreateNarrativeEmbeddings(rows);
  return rows.length;
}
