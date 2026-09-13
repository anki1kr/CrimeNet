import type { ExtractedRelation } from './ner-client.service.js';

/**
 * Wraps and standardizes relation triples extracted from the NER service.
 * In the future, this can map raw textual relations (e.g., 'called') into
 * the fixed edge types defined in the schema (e.g., 'Call', 'Communication').
 */
export function processExtractedRelations(rawRelations: ExtractedRelation[]) {
  // For now, we simply pass through the raw triples as structured metadata.
  return rawRelations.map((rel) => ({
    subject: rel.source.trim(),
    predicate: rel.relation.trim().toLowerCase(),
    object: rel.target.trim(),
  }));
}
