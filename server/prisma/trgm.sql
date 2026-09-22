CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX IF NOT EXISTS person_name_normalized_trgm_idx ON "person" USING GIN ("nameNormalized" gin_trgm_ops);
