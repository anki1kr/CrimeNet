import prisma from '../../lib/db.js';
import { randomUUID } from 'crypto';
import { downloadAsBuffer } from '../../storage/object-store.js';
import { rawChunk } from '../../parsers/index.js';
import { batchCreateNarrativeEmbeddings } from '../../repositories/narrative-embedding.repository.js';
import { computeContentHash } from '../../providers/embedding.provider.js';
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

  // Reading a file again must not add its text twice. Unchanged text keeps its ids, which
  // answers already given point to.
  const where = { evidenceFileId: input.evidenceFileId };
  const before = await prisma.caseNarrativeEmbedding.findMany({
    where,
    select: { contentHash: true },
    orderBy: { chunkIndex: 'asc' },
  });
  if (before.length === rows.length && before.every((row, i) => row.contentHash === rows[i]!.contentHash)) {
    return rows.length;
  }
  if (before.length > 0) await prisma.caseNarrativeEmbedding.deleteMany({ where });

  await batchCreateNarrativeEmbeddings(rows);
  return rows.length;
}
