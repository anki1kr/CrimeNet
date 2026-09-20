/*
  Warnings:

  - You are about to drop the column `twoFactorEnabled` on the `user` table. All the data in the column will be lost.
  - You are about to drop the `user_activity_baseline` table. If the table is not empty, all the data it contains will be lost.
  - Added the required column `actorType` to the `audit_log` table without a default value. This is not possible if the table is not empty.
  - Added the required column `outcome` to the `audit_log` table without a default value. This is not possible if the table is not empty.
  - Added the required column `requestId` to the `audit_log` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "ActorType" AS ENUM ('USER', 'SYSTEM', 'SERVICE');

-- CreateEnum
CREATE TYPE "Outcome" AS ENUM ('SUCCESS', 'DENIED', 'ERROR');

-- CreateEnum
CREATE TYPE "AlertStatus" AS ENUM ('OPEN', 'ACK', 'CLOSED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "AuditAction" ADD VALUE 'MFA_VERIFY';
ALTER TYPE "AuditAction" ADD VALUE 'MFA_FAILED';
ALTER TYPE "AuditAction" ADD VALUE 'CASE_CREATE';
ALTER TYPE "AuditAction" ADD VALUE 'CASE_UPDATE';
ALTER TYPE "AuditAction" ADD VALUE 'CASE_DELETE';
ALTER TYPE "AuditAction" ADD VALUE 'EVIDENCE_UPLOAD';
ALTER TYPE "AuditAction" ADD VALUE 'EVIDENCE_DELETE';
ALTER TYPE "AuditAction" ADD VALUE 'FACE_SEARCH';
ALTER TYPE "AuditAction" ADD VALUE 'ER_MERGE';
ALTER TYPE "AuditAction" ADD VALUE 'ER_SPLIT';
ALTER TYPE "AuditAction" ADD VALUE 'RAG_QUERY';
ALTER TYPE "AuditAction" ADD VALUE 'SEARCH';
ALTER TYPE "AuditAction" ADD VALUE 'EXPORT';
ALTER TYPE "AuditAction" ADD VALUE 'WARRANT_APPROVE';
ALTER TYPE "AuditAction" ADD VALUE 'WARRANT_REJECT';
ALTER TYPE "AuditAction" ADD VALUE 'USER_CREATE';
ALTER TYPE "AuditAction" ADD VALUE 'USER_UPDATE';
ALTER TYPE "AuditAction" ADD VALUE 'USER_BAN';
ALTER TYPE "AuditAction" ADD VALUE 'PERMISSION_DENIED';
ALTER TYPE "AuditAction" ADD VALUE 'SYSTEM_TASK';

-- DropForeignKey
ALTER TABLE "audit_log" DROP CONSTRAINT "audit_log_userId_fkey";

-- DropForeignKey
ALTER TABLE "user_activity_baseline" DROP CONSTRAINT "user_activity_baseline_userId_fkey";

-- AlterTable
ALTER TABLE "audit_log" ADD COLUMN     "actorType" "ActorType" NOT NULL,
ADD COLUMN     "after" JSONB,
ADD COLUMN     "before" JSONB,
ADD COLUMN     "caseId" TEXT,
ADD COLUMN     "entryHash" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "outcome" "Outcome" NOT NULL,
ADD COLUMN     "prevHash" TEXT,
ADD COLUMN     "purpose" TEXT,
ADD COLUMN     "requestId" TEXT NOT NULL,
ADD COLUMN     "seq" BIGSERIAL NOT NULL,
ADD COLUMN     "sessionId" TEXT,
ADD COLUMN     "userAgent" TEXT,
ALTER COLUMN "userId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "invited_user" ALTER COLUMN "expiresAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "user" DROP COLUMN "twoFactorEnabled";

-- DropTable
DROP TABLE "user_activity_baseline";

-- CreateTable
CREATE TABLE "security_alert" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "severity" TEXT NOT NULL,
    "evidence" JSONB NOT NULL,
    "status" "AlertStatus" NOT NULL DEFAULT 'OPEN',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ackById" TEXT,

    CONSTRAINT "security_alert_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "security_alert_userId_idx" ON "security_alert"("userId");

-- CreateIndex
CREATE INDEX "security_alert_status_idx" ON "security_alert"("status");

-- AddForeignKey
ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "security_alert" ADD CONSTRAINT "security_alert_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "security_alert" ADD CONSTRAINT "security_alert_ackById_fkey" FOREIGN KEY ("ackById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
-- Create the trigger function to automatically hash and sequence audit logs
CREATE OR REPLACE FUNCTION process_audit_append()
RETURNS TRIGGER AS $$
DECLARE
    last_hash TEXT;
    payload_json TEXT;
BEGIN
    -- Acquire an exclusive advisory lock to serialize inserts to the audit log
    -- The lock ID 1984 is arbitrary but must be consistent
    PERFORM pg_advisory_xact_lock(1984);

    -- Get the entryHash of the most recent audit log (by seq)
    SELECT "entryHash" INTO last_hash
    FROM "audit_log"
    ORDER BY "seq" DESC
    LIMIT 1;

    -- If this is the very first entry, use a genesis hash
    IF last_hash IS NULL THEN
        last_hash := 'GENESIS';
    END IF;

    -- Assign the previous hash to the new row
    NEW."prevHash" := last_hash;

    -- Canonicalize the row payload for hashing (we exclude seq since it's generated, 
    -- but we include all other fields)
    payload_json := json_build_object(
        'actorType', NEW."actorType",
        'userId', NEW."userId",
        'action', NEW."action",
        'outcome', NEW."outcome",
        'requestId', NEW."requestId",
        'sessionId', NEW."sessionId",
        'userAgent', NEW."userAgent",
        'caseId', NEW."caseId",
        'purpose', NEW."purpose",
        'resourceType', NEW."resourceType",
        'resourceId', NEW."resourceId",
        'ipAddress', NEW."ipAddress",
        'createdAt', extract(epoch from NEW."createdAt")
    )::text;

    -- Compute the SHA-256 hash of the payload + prevHash
    NEW."entryHash" := encode(digest(payload_json || last_hash, 'sha256'), 'hex');

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Make sure the pgcrypto extension exists
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Create the BEFORE INSERT trigger
CREATE TRIGGER audit_log_append_trigger
BEFORE INSERT ON "audit_log"
FOR EACH ROW
EXECUTE FUNCTION process_audit_append();

-- Create the trigger function to block updates, deletes, and truncates
CREATE OR REPLACE FUNCTION block_audit_modification()
RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'The audit_log table is append-only. Modifications are strictly forbidden.';
END;
$$ LANGUAGE plpgsql;

-- Create the BEFORE UPDATE OR DELETE trigger
CREATE TRIGGER audit_log_block_mod_trigger
BEFORE UPDATE OR DELETE ON "audit_log"
FOR EACH ROW
EXECUTE FUNCTION block_audit_modification();

-- Create the BEFORE TRUNCATE trigger
CREATE TRIGGER audit_log_block_trunc_trigger
BEFORE TRUNCATE ON "audit_log"
FOR EACH STATEMENT
EXECUTE FUNCTION block_audit_modification();

