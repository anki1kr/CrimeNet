/** The passages an answer cites, with what an officer needs to open and check each one. */
import prisma from '../lib/db.js';

export interface AnswerSource {
  label: string;
  chunkId: string;
  evidenceFileId: string | null;
  fileName: string | null;
  page: number | null;
  text: string;
}

/** Keeps the labels the answer really uses. A passage that was offered but not cited is no source. */
export function citedLabels(answer: string, offered: Record<string, string>): Record<string, string> {
  const used = new Set<string>();
  for (const group of answer.matchAll(/\[\s*C\d+(?:\s*,\s*C\d+)*\s*\]/g)) {
    for (const label of group[0].match(/C\d+/g) ?? []) used.add(label);
  }
  return Object.fromEntries(Object.entries(offered).filter(([label]) => used.has(label)));
}

/** Scoped to the case asked about, so a citation can never name a passage from another file. */
export async function describeSources(caseId: string, citations: Record<string, string>): Promise<AnswerSource[]> {
  const ids = Object.values(citations);
  if (ids.length === 0) return [];

  const chunks = await prisma.caseNarrativeEmbedding.findMany({
    where: { caseId, id: { in: ids } },
    select: { id: true, textSnippet: true, page: true, evidenceFileId: true },
  });
  const fileIds = chunks.flatMap((c) => (c.evidenceFileId ? [c.evidenceFileId] : []));
  const files = await prisma.evidenceFile.findMany({
    where: { caseId, id: { in: fileIds } },
    select: { id: true, originalFileName: true },
  });
  const names = new Map(files.map((f) => [f.id, f.originalFileName]));
  const byId = new Map(chunks.map((c) => [c.id, c]));

  return Object.entries(citations).flatMap(([label, chunkId]) => {
    const chunk = byId.get(chunkId);
    if (!chunk) return [];
    return [{
      label,
      chunkId,
      evidenceFileId: chunk.evidenceFileId,
      fileName: chunk.evidenceFileId ? (names.get(chunk.evidenceFileId) ?? null) : null,
      page: chunk.page,
      text: chunk.textSnippet,
    }];
  });
}
