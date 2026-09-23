-- P21: CDR enrichment columns + CDR indexes + AuditAction enum values

-- 1. Add CDR-enrichment columns that are in the Prisma schema but not yet in the DB
ALTER TABLE "call_record"
  ADD COLUMN IF NOT EXISTS "callType"      TEXT NOT NULL DEFAULT 'OTHER',
  ADD COLUMN IF NOT EXISTS "direction"     TEXT,
  ADD COLUMN IF NOT EXISTS "targetMsisdn"  TEXT,
  ADD COLUMN IF NOT EXISTS "imei"          TEXT,
  ADD COLUMN IF NOT EXISTS "imsi"          TEXT,
  ADD COLUMN IF NOT EXISTS "firstCellId"   TEXT,
  ADD COLUMN IF NOT EXISTS "lastCellId"    TEXT,
  ADD COLUMN IF NOT EXISTS "lac"           TEXT,
  ADD COLUMN IF NOT EXISTS "roamingCircle" TEXT,
  ADD COLUMN IF NOT EXISTS "rawRowHash"    TEXT NOT NULL DEFAULT '';

-- 2. Unique constraint on (caseId, rawRowHash) — needed for idempotent CDR import
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'call_record_caseId_rawRowHash_key'
  ) THEN
    ALTER TABLE "call_record"
      ADD CONSTRAINT "call_record_caseId_rawRowHash_key"
      UNIQUE ("caseId", "rawRowHash");
  END IF;
END $$;

-- 3. Composite index for CDR analyses (targetMsisdn scoped queries)
CREATE INDEX IF NOT EXISTS "call_record_caseId_targetMsisdn_occurredAt_idx"
  ON "call_record" ("caseId", "targetMsisdn", "occurredAt");

-- 4. BRIN index for time-range scans (very cheap on append-only CDR data)
CREATE INDEX IF NOT EXISTS "call_record_occurredAt_brin_idx"
  ON "call_record" USING BRIN ("occurredAt");

-- 5. CallType enum (Prisma uses it as TEXT in practice since it generates as enum only in PG)
-- No action needed — stored as TEXT with CHECK is fine for now.

-- 6. Add new AuditAction enum values for CDR
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'CDR_QUERY';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'TOWER_DUMP';
