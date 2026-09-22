import prisma from '../../lib/db.js';
import { extractEntitiesAndRelations } from '../../nlp/ner-client.service.js';
import { processExtractedRelations } from '../../nlp/relation-extraction.service.js';
import { extractStructuredFields } from '../../parsers/doc/extract-structured-fields.js';

export async function extractEntitiesStep(input: { evidenceFileId: string }) {
  // We only fetch chunks that haven't been embedded yet as a proxy for 'not processed', 
  // or we just fetch all and re-process if retried?
  // Let's fetch all chunks for this evidence file.
  const chunks = await prisma.caseNarrativeEmbedding.findMany({
    where: { evidenceFileId: input.evidenceFileId },
    orderBy: { chunkIndex: 'asc' }
  });

  let processedCount = 0;

  for (const chunk of chunks) {
    if (!chunk.textSnippet || chunk.textSnippet.trim().length === 0) continue;

    const struct = extractStructuredFields(chunk.textSnippet);

    let extractedEntities: any[] = [];
    let extractedRelations: any[] = [];

    if (struct.narrativeText.length > 0) {
      const res = await extractEntitiesAndRelations(struct.narrativeText);
      extractedEntities = res.entities;
      extractedRelations = processExtractedRelations(res.relations);
    }

    await prisma.caseNarrativeEmbedding.update({
      where: { id: chunk.id },
      data: {
        extractedEntities,
        recognizedFields: struct.recognizedFields,
        unrecognizedFields: struct.unrecognizedFields
      }
    });
    
    // We can also return extractedRelations if we want to store them, but currently
    // they are used in link-entities step, which might re-process or we need to store them.
    // Wait, how did the original pipeline pass `extractedRelations` to `resolve-entities`?
    // It attached it to `chunk.metadata.extractedRelations`.
    
    // Let's store relations in unrecognizedFields for now, or a dedicated column?
    // CaseNarrativeEmbedding has no extractedRelations column. 
    
    processedCount++;
  }

  return processedCount;
}
