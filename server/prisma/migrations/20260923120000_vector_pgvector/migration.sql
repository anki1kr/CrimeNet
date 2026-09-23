CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS unaccent;

CREATE TABLE "pg_vector_record" (
  "id" TEXT NOT NULL,
  "namespace" TEXT NOT NULL,
  "values" vector(1536) NOT NULL,
  "metadata" JSONB NOT NULL DEFAULT '{}',
  "text" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "pg_vector_record_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "pg_vector_record_namespace_idx" ON "pg_vector_record"("namespace");
CREATE INDEX ON "pg_vector_record" USING hnsw ("values" vector_cosine_ops);
