import type { VectorStore, VectorRecord, VectorQuery } from './vector.store.js';
import prisma from '../lib/db.js';
import { env } from '../env.js';

export class PgVectorStore implements VectorStore {
  async upsert(namespace: string, records: VectorRecord[]): Promise<void> {
    if (records.length === 0) return;
    
    // We do bulk raw insert because Prisma doesn't support vector types natively well
    for (const record of records) {
      const vectorStr = `[${record.values.join(',')}]`;
      const metadata = record.metadata || {};
      const text = metadata.text || ''; // assuming 'text' might be in metadata for hybrid search
      
      await prisma.$executeRawUnsafe(`
        INSERT INTO "pg_vector_record" ("id", "namespace", "values", "metadata", "text", "updatedAt")
        VALUES ($1, $2, $3::vector, $4::jsonb, $5, NOW())
        ON CONFLICT ("id") DO UPDATE SET
          "values" = EXCLUDED."values",
          "metadata" = EXCLUDED."metadata",
          "text" = EXCLUDED."text",
          "updatedAt" = NOW();
      `, record.id, namespace, vectorStr, JSON.stringify(metadata), text);
    }
  }

  async query(namespace: string, req: VectorQuery): Promise<VectorRecord[]> {
    const vectorStr = `[${req.vector.join(',')}]`;
    const limit = req.topK;

    // Build metadata filter if provided
    let filterClause = '';
    const params: any[] = [namespace, vectorStr, limit];
    let paramIdx = 4;
    
    if (req.filter) {
      for (const [k, v] of Object.entries(req.filter)) {
        if (typeof v === 'string') {
          filterClause += ` AND "metadata"->>'${k}' = $${paramIdx}`;
          params.push(v);
          paramIdx++;
        }
        // Simplified filter logic for brevity. A full implementation would handle $eq, $in, etc.
      }
    }

    // Hybrid search: using tsvector + RRF (Reciprocal Rank Fusion) if text query is present
    const isHybrid = env.RAG_HYBRID_SEARCH_ENABLED && req.filter?.textQuery;
    let querySql = '';

    if (isHybrid) {
      const textQuery = req.filter!.textQuery;
      params.push(textQuery);
      const textQueryIdx = paramIdx;
      
      querySql = `
        WITH vector_search AS (
          SELECT id, values, metadata, text,
                 1 - (values <=> $2::vector) AS vector_score,
                 ROW_NUMBER() OVER (ORDER BY values <=> $2::vector) AS vector_rank
          FROM "pg_vector_record"
          WHERE namespace = $1 ${filterClause}
        ),
        text_search AS (
          SELECT id,
                 ts_rank_cd(to_tsvector('english', text), plainto_tsquery('english', $${textQueryIdx})) AS text_score,
                 ROW_NUMBER() OVER (ORDER BY ts_rank_cd(to_tsvector('english', text), plainto_tsquery('english', $${textQueryIdx})) DESC) AS text_rank
          FROM "pg_vector_record"
          WHERE namespace = $1 ${filterClause} AND text IS NOT NULL AND text != ''
        )
        SELECT v.id, v.values, v.metadata,
               COALESCE(1.0 / (60 + v.vector_rank), 0) + COALESCE(1.0 / (60 + t.text_rank), 0) AS score
        FROM vector_search v
        LEFT JOIN text_search t ON v.id = t.id
        ORDER BY score DESC
        LIMIT $3
      `;
    } else {
      querySql = `
        SELECT id, values, metadata, 1 - (values <=> $2::vector) AS score
        FROM "pg_vector_record"
        WHERE namespace = $1 ${filterClause}
        ORDER BY values <=> $2::vector
        LIMIT $3
      `;
    }

    const rows = await prisma.$queryRawUnsafe<any[]>(querySql, ...params);
    
    return rows.map(r => ({
      id: r.id,
      values: [], // Skip returning values to save bandwidth unless needed
      score: r.score,
      metadata: r.metadata
    }));
  }

  async fetch(namespace: string, ids: string[]): Promise<VectorRecord[]> {
    if (ids.length === 0) return [];
    
    const placeholders = ids.map((_, i) => `$${i + 2}`).join(',');
    const rows = await prisma.$queryRawUnsafe<any[]>(`
      SELECT id, values, metadata
      FROM "pg_vector_record"
      WHERE namespace = $1 AND id IN (${placeholders})
    `, namespace, ...ids);

    return rows.map(r => ({
      id: r.id,
      values: [],
      metadata: r.metadata
    }));
  }

  async delete(namespace: string, ids: string[]): Promise<void> {
    if (ids.length === 0) return;
    const placeholders = ids.map((_, i) => `$${i + 2}`).join(',');
    await prisma.$executeRawUnsafe(`
      DELETE FROM "pg_vector_record"
      WHERE namespace = $1 AND id IN (${placeholders})
    `, namespace, ...ids);
  }

  async stats(namespace: string): Promise<any> {
    const rows = await prisma.$queryRawUnsafe<any[]>(`
      SELECT COUNT(*) as count FROM "pg_vector_record" WHERE namespace = $1
    `, namespace);
    
    return {
      totalRecordCount: Number(rows[0]?.count || 0)
    };
  }
}
