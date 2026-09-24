-- CreateEnum
CREATE TYPE "AccessLevel" AS ENUM ('VIEW', 'DOWNLOAD');

-- CreateEnum
CREATE TYPE "AccessRequestStatus" AS ENUM ('PENDING', 'IN_REVIEW', 'APPROVED', 'PARTIALLY_APPROVED', 'DENIED', 'WITHDRAWN', 'EXPIRED');

-- CreateEnum
CREATE TYPE "AccessItemStatus" AS ENUM ('PENDING', 'APPROVED', 'APPROVED_AS_VIEW', 'DENIED', 'INFO_REQUESTED');

-- CreateEnum
CREATE TYPE "Urgency" AS ENUM ('ROUTINE', 'URGENT');

-- CreateEnum
CREATE TYPE "PurposeCode" AS ENUM ('ACTIVE_INVESTIGATION', 'INTELLIGENCE_GATHERING', 'COURT_PROCEEDINGS', 'INTER_AGENCY_SHARING', 'SUPERVISORY_REVIEW', 'AUDIT');

-- CreateEnum
CREATE TYPE "BudgetPeriod" AS ENUM ('DAY', 'WEEK');

-- CreateEnum
CREATE TYPE "TripwireResourceType" AS ENUM ('CASE', 'PERSON', 'PHONE', 'BANK_ACCOUNT', 'VEHICLE', 'EVIDENCE_FILE');

-- CreateEnum
CREATE TYPE "ActivityWindowType" AS ENUM ('HOUR', 'DAY');

-- CreateEnum
CREATE TYPE "ConflictKind" AS ENUM ('RELATIVE', 'ASSOCIATE', 'FORMER_COLLEAGUE', 'OTHER');

-- CreateEnum
CREATE TYPE "RandomReviewVerdict" AS ENUM ('LEGITIMATE', 'QUESTIONABLE', 'ESCALATE');

-- CreateEnum
CREATE TYPE "InsiderCaseStatus" AS ENUM ('OPEN', 'CLOSED');

-- CreateEnum
CREATE TYPE "InsiderRestrictionType" AS ENUM ('EXPORT_FREEZE', 'VIEWER_ONLY', 'ACCOUNT_SUSPENSION');

-- CreateEnum
CREATE TYPE "InsiderRestrictionStatus" AS ENUM ('PENDING', 'ACTIVE', 'EXPIRED', 'REVOKED');

-- CreateEnum
CREATE TYPE "RetentionAction" AS ENUM ('SOFT_DELETE', 'ERASE', 'ARCHIVE');

-- CreateEnum
CREATE TYPE "ErasureStatus" AS ENUM ('PENDING', 'APPROVED_PARTIAL', 'APPROVED_FULL', 'REJECTED', 'COMPLETED', 'FAILED');

-- CreateEnum
CREATE TYPE "RecertificationStatus" AS ENUM ('PENDING', 'COMPLETED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "AuditAction" ADD VALUE 'ERASE';
ALTER TYPE "AuditAction" ADD VALUE 'ACCESS_REQUESTED';
ALTER TYPE "AuditAction" ADD VALUE 'ACCESS_DECIDED';
ALTER TYPE "AuditAction" ADD VALUE 'ACCESS_GRANT_USED';
ALTER TYPE "AuditAction" ADD VALUE 'ACCESS_GRANT_REVOKED';
ALTER TYPE "AuditAction" ADD VALUE 'CROSS_SCOPE_SEARCH';
ALTER TYPE "AuditAction" ADD VALUE 'PRELIMINARY_INQUIRY';
ALTER TYPE "AuditAction" ADD VALUE 'ACCESS_BREAK_GLASS';
ALTER TYPE "AuditAction" ADD VALUE 'VIEWER_TOKEN_ISSUED';
ALTER TYPE "AuditAction" ADD VALUE 'EVIDENCE_VIEW_TILE';
ALTER TYPE "AuditAction" ADD VALUE 'WATERMARK_EMBED';
ALTER TYPE "AuditAction" ADD VALUE 'DOWNLOAD_RECEIPT';
ALTER TYPE "AuditAction" ADD VALUE 'DOWNLOAD_BUDGET_EXCEEDED';
ALTER TYPE "AuditAction" ADD VALUE 'TRIPWIRE_HIT';
ALTER TYPE "AuditAction" ADD VALUE 'NETWORK_FENCE_DENIED';
ALTER TYPE "AuditAction" ADD VALUE 'VOLUME_ALERT';
ALTER TYPE "AuditAction" ADD VALUE 'TRIPWIRE_CREATE';
ALTER TYPE "AuditAction" ADD VALUE 'TRIPWIRE_ROTATE';

-- AlterEnum
BEGIN;
CREATE TYPE "WarrantResource_new" AS ENUM ('FACE_SEARCH_CROSS_STATION', 'BULK_FINANCIAL_ACCESS', 'CROSS_STATION_ENTITY_RESOLUTION', 'CROSS_CASE_ER', 'TOWER_DUMP', 'SENSITIVE_PERSON_PROFILE', 'EXPORT_CASE_DATA');
ALTER TABLE "warrant_request" ALTER COLUMN "resource" TYPE "WarrantResource_new" USING ("resource"::text::"WarrantResource_new");
ALTER TABLE "warrant_access" ALTER COLUMN "resource" TYPE "WarrantResource_new" USING ("resource"::text::"WarrantResource_new");
ALTER TYPE "WarrantResource" RENAME TO "WarrantResource_old";
ALTER TYPE "WarrantResource_new" RENAME TO "WarrantResource";
DROP TYPE "public"."WarrantResource_old";
COMMIT;

-- DropForeignKey
ALTER TABLE "offence_section_on_case" DROP CONSTRAINT "offence_section_on_case_offenceSectionId_fkey";

-- DropForeignKey
ALTER TABLE "person_unmask_log" DROP CONSTRAINT "person_unmask_log_personCaseId_fkey";

-- DropForeignKey
ALTER TABLE "person_unmask_log" DROP CONSTRAINT "person_unmask_log_unmaskedById_fkey";

-- DropForeignKey
ALTER TABLE "transaction" DROP CONSTRAINT "transaction_fromAccountId_fkey";

-- DropForeignKey
ALTER TABLE "transaction" DROP CONSTRAINT "transaction_toAccountId_fkey";

-- DropIndex
DROP INDEX "call_record_occurredAt_brin_idx";

-- DropIndex
DROP INDEX "call_record_occurred_at_brin_idx";

-- DropIndex
DROP INDEX "evidence_file_r2ObjectKey_key";

-- DropIndex
DROP INDEX "pg_vector_record_values_idx";

-- AlterTable
ALTER TABLE "bank_account" ADD COLUMN     "holderName" TEXT;

-- AlterTable
ALTER TABLE "call_record" DROP COLUMN "callType",
ADD COLUMN     "callType" "CallType" NOT NULL DEFAULT 'OTHER',
ALTER COLUMN "rawRowHash" DROP DEFAULT;

-- AlterTable
ALTER TABLE "case" ADD COLUMN     "graphVersion" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "case_narrative_embedding" DROP COLUMN "extractedEntities",
ADD COLUMN     "parentChunkId" TEXT;

-- AlterTable
ALTER TABLE "entity_resolution_candidate" ADD COLUMN     "caseId" TEXT,
ADD COLUMN     "decisionReason" TEXT,
ADD COLUMN     "explanation" JSONB,
ADD COLUMN     "tier" "ResolutionTier";

-- AlterTable
ALTER TABLE "evidence_file" DROP COLUMN "createdAt",
DROP COLUMN "r2ObjectKey",
ADD COLUMN     "classification" TEXT,
ADD COLUMN     "declaredMimeType" TEXT NOT NULL,
ADD COLUMN     "detectedMimeType" TEXT NOT NULL,
ADD COLUMN     "importProfileId" TEXT,
ADD COLUMN     "importSummary" JSONB,
ADD COLUMN     "isTripwire" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "origin" "EvidenceOrigin" NOT NULL DEFAULT 'UPLOAD',
ADD COLUMN     "originalFileName" TEXT NOT NULL,
ADD COLUMN     "processingError" TEXT,
ADD COLUMN     "processingStatus" "ProcessingStatus" NOT NULL DEFAULT 'UPLOADED',
ADD COLUMN     "scanEngine" TEXT,
ADD COLUMN     "scanStatus" TEXT,
ADD COLUMN     "scanVersion" TEXT,
ADD COLUMN     "sha512Hash" TEXT NOT NULL,
ADD COLUMN     "sizeBytes" BIGINT NOT NULL,
ADD COLUMN     "storageKey" TEXT NOT NULL,
ADD COLUMN     "suggestedSourceType" "EvidenceSourceType",
ADD COLUMN     "uploadedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ALTER COLUMN "sourceType" DROP NOT NULL;

-- AlterTable
ALTER TABLE "face_embedding" ADD COLUMN     "clusterId" TEXT,
ADD COLUMN     "decisionReason" "FaceDecisionReason",
ADD COLUMN     "dim" INTEGER,
ADD COLUMN     "engine" TEXT,
ADD COLUMN     "modelVersion" TEXT,
ADD COLUMN     "quality" JSONB,
ADD COLUMN     "qualityScore" DOUBLE PRECISION,
ADD COLUMN     "restored" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "reviewedAt" TIMESTAMP(3),
ADD COLUMN     "reviewedById" TEXT,
ADD COLUMN     "sourceKind" "FaceSourceKind" NOT NULL DEFAULT 'PHOTO';

-- AlterTable
ALTER TABLE "ledger_anchor" DROP COLUMN "hash",
DROP COLUMN "previousHash",
DROP COLUMN "txId",
ADD COLUMN     "ledgerEntryId" TEXT,
ADD COLUMN     "ledgerSeq" BIGINT,
DROP COLUMN "anchorType",
ADD COLUMN     "anchorType" TEXT NOT NULL;

-- AlterTable
ALTER TABLE "person" ADD COLUMN     "mergedIntoId" TEXT,
ADD COLUMN     "nameNormalized" TEXT,
ADD COLUMN     "phoneticKeyIndic" TEXT,
ADD COLUMN     "phoneticKeyLat" TEXT;

-- AlterTable
ALTER TABLE "phone" DROP COLUMN "imei",
DROP COLUMN "imsi";

-- AlterTable
ALTER TABLE "transaction" ADD COLUMN     "balanceAfter" DECIMAL(14,2),
ADD COLUMN     "counterpartyRaw" TEXT,
ADD COLUMN     "currency" TEXT NOT NULL DEFAULT 'INR',
ADD COLUMN     "direction" "TransactionDirection" NOT NULL DEFAULT 'DEBIT',
ADD COLUMN     "mode" "TransactionMode" NOT NULL DEFAULT 'OTHER',
ADD COLUMN     "narration" TEXT,
ADD COLUMN     "rawRowHash" TEXT NOT NULL,
ADD COLUMN     "referenceNo" TEXT,
ALTER COLUMN "fromAccountId" DROP NOT NULL,
ALTER COLUMN "toAccountId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "user" ADD COLUMN     "monitoringNoticeAckAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "warrant_access" DROP COLUMN "previousHash",
DROP COLUMN "txId",
DROP COLUMN "warrantHash",
ADD COLUMN     "revokedAt" TIMESTAMP(3),
ADD COLUMN     "status" "WarrantStatus" NOT NULL DEFAULT 'APPROVED',
ADD COLUMN     "warrantReqId" TEXT;

-- DropEnum
DROP TYPE "LedgerAnchorType";

-- CreateTable
CREATE TABLE "preliminary_inquiry" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "supervisorId" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "searchBudgetUsed" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "preliminary_inquiry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "access_request" (
    "id" TEXT NOT NULL,
    "requesterId" TEXT NOT NULL,
    "linkedCaseId" TEXT NOT NULL,
    "purposeCode" "PurposeCode" NOT NULL,
    "justification" TEXT NOT NULL,
    "urgency" "Urgency" NOT NULL DEFAULT 'ROUTINE',
    "status" "AccessRequestStatus" NOT NULL DEFAULT 'PENDING',
    "requestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "slaDueAt" TIMESTAMP(3) NOT NULL,
    "decidedAt" TIMESTAMP(3),
    "ledgerAnchorId" TEXT,

    CONSTRAINT "access_request_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "access_request_item" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "evidenceFileId" TEXT NOT NULL,
    "requestedLevel" "AccessLevel" NOT NULL,
    "status" "AccessItemStatus" NOT NULL DEFAULT 'PENDING',
    "decidedById" TEXT,
    "decisionReason" TEXT,
    "decidedAt" TIMESTAMP(3),

    CONSTRAINT "access_request_item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "approval_step" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "approverId" TEXT NOT NULL,
    "decision" TEXT,
    "at" TIMESTAMP(3),
    "mfaVerifiedAt" TIMESTAMP(3),
    "note" TEXT,

    CONSTRAINT "approval_step_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "access_grant" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "evidenceFileId" TEXT,
    "caseId" TEXT,
    "level" "AccessLevel" NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "revokedById" TEXT,
    "maxViews" INTEGER NOT NULL DEFAULT 100,
    "maxDownloads" INTEGER NOT NULL DEFAULT 5,
    "viewCount" INTEGER NOT NULL DEFAULT 0,
    "downloadCount" INTEGER NOT NULL DEFAULT 0,
    "watermarkProfile" TEXT,
    "requestItemId" TEXT,

    CONSTRAINT "access_grant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "analytics_snapshot" (
    "id" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "graphVersion" INTEGER NOT NULL,
    "payload" JSONB NOT NULL,
    "computedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "analytics_snapshot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "viewer_token" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "evidenceFileId" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "ipHash" TEXT NOT NULL,
    "userAgent" TEXT NOT NULL,
    "totalPages" INTEGER NOT NULL DEFAULT 1,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "viewer_token_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "download_receipt" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "evidenceFileId" TEXT NOT NULL,
    "grantId" TEXT,
    "deliveredSha256" TEXT NOT NULL,
    "watermarkId" TEXT NOT NULL,
    "sizeBytes" BIGINT NOT NULL,
    "ledgerAnchorId" TEXT,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "download_receipt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "download_budget" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "period" "BudgetPeriod" NOT NULL,
    "windowStart" TIMESTAMP(3) NOT NULL,
    "filesCount" INTEGER NOT NULL DEFAULT 0,
    "bytesCount" BIGINT NOT NULL DEFAULT 0,
    "alertRaised" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "download_budget_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tripwire_record" (
    "id" TEXT NOT NULL,
    "resourceType" "TripwireResourceType" NOT NULL,
    "resourceId" TEXT NOT NULL,
    "templateName" TEXT NOT NULL,
    "stationId" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "rotateAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tripwire_record_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tripwire_hit" (
    "id" TEXT NOT NULL,
    "tripwireId" TEXT NOT NULL,
    "hitByUserId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "alertId" TEXT,
    "hitAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tripwire_hit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "activity_counter" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "windowType" "ActivityWindowType" NOT NULL,
    "windowStart" TIMESTAMP(3) NOT NULL,
    "searches" INTEGER NOT NULL DEFAULT 0,
    "views" INTEGER NOT NULL DEFAULT 0,
    "downloads" INTEGER NOT NULL DEFAULT 0,
    "distinctEntities" INTEGER NOT NULL DEFAULT 0,
    "sequentialHits" INTEGER NOT NULL DEFAULT 0,
    "outsideCaseHits" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "activity_counter_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "registered_device" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "credentialId" TEXT NOT NULL,
    "deviceName" TEXT NOT NULL,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "registeredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "registered_device_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "phone_device_history" (
    "id" TEXT NOT NULL,
    "phoneId" TEXT NOT NULL,
    "imei" TEXT NOT NULL,
    "imsi" TEXT,
    "firstSeen" TIMESTAMP(3) NOT NULL,
    "lastSeen" TIMESTAMP(3) NOT NULL,
    "source" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "phone_device_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment_handle" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "vpa" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payment_handle_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "person_merge" (
    "id" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "targetId" TEXT NOT NULL,
    "mergedById" TEXT NOT NULL,
    "reason" TEXT,
    "sourceSnapshot" JSONB NOT NULL,
    "mergedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "undoneAt" TIMESTAMP(3),

    CONSTRAINT "person_merge_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "evidence_stage_log" (
    "id" TEXT NOT NULL,
    "evidenceFileId" TEXT NOT NULL,
    "stage" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL,
    "finishedAt" TIMESTAMP(3),
    "error" TEXT,
    "metrics" JSONB,

    CONSTRAINT "evidence_stage_log_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "evidence_artifact" (
    "id" TEXT NOT NULL,
    "evidenceFileId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "storageKey" TEXT NOT NULL,
    "sha256" TEXT NOT NULL,
    "tool" TEXT NOT NULL,
    "toolVersion" TEXT NOT NULL,
    "params" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "evidence_artifact_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "extracted_entity" (
    "id" TEXT NOT NULL,
    "evidenceFileId" TEXT NOT NULL,
    "chunkId" TEXT,
    "label" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "normalized" TEXT,
    "start" INTEGER NOT NULL,
    "end" INTEGER NOT NULL,
    "confidence" DOUBLE PRECISION,
    "source" TEXT NOT NULL,

    CONSTRAINT "extracted_entity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "extracted_relation" (
    "id" TEXT NOT NULL,
    "evidenceFileId" TEXT NOT NULL,
    "chunkId" TEXT,
    "subject" TEXT NOT NULL,
    "predicate" TEXT NOT NULL,
    "object" TEXT NOT NULL,
    "confidence" DOUBLE PRECISION,
    "evidenceSpan" TEXT,

    CONSTRAINT "extracted_relation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "import_profile" (
    "id" TEXT NOT NULL,
    "stationId" TEXT,
    "name" TEXT NOT NULL,
    "fileType" "ImportFileType" NOT NULL,
    "headerMap" JSONB NOT NULL,
    "dateFormat" TEXT NOT NULL,
    "delimiter" TEXT,
    "encoding" TEXT,
    "fingerprint" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "import_profile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_risk_score" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "score" DOUBLE PRECISION NOT NULL,
    "band" TEXT NOT NULL,
    "factors" JSONB NOT NULL,
    "computedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_risk_score_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "conflict_declaration" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" "ConflictKind" NOT NULL,
    "identifierHash" TEXT NOT NULL,
    "declaredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "verifiedById" TEXT,
    "verifiedAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3),

    CONSTRAINT "conflict_declaration_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "random_review" (
    "id" TEXT NOT NULL,
    "targetActionId" TEXT NOT NULL,
    "subjectId" TEXT NOT NULL,
    "reviewerId" TEXT NOT NULL,
    "verdict" "RandomReviewVerdict",
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedAt" TIMESTAMP(3),

    CONSTRAINT "random_review_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "insider_case" (
    "id" TEXT NOT NULL,
    "subjectId" TEXT NOT NULL,
    "openedById" TEXT NOT NULL,
    "status" "InsiderCaseStatus" NOT NULL DEFAULT 'OPEN',
    "silentWatch" BOOLEAN NOT NULL DEFAULT false,
    "timeline" JSONB,
    "findings" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "insider_case_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "insider_restriction" (
    "id" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "type" "InsiderRestrictionType" NOT NULL,
    "status" "InsiderRestrictionStatus" NOT NULL DEFAULT 'PENDING',
    "startTime" TIMESTAMP(3),
    "endTime" TIMESTAMP(3),
    "approval1Id" TEXT,
    "approval2Id" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "insider_restriction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "warrant_request" (
    "id" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "resource" "WarrantResource" NOT NULL,
    "requestedById" TEXT NOT NULL,
    "legalBasis" TEXT NOT NULL,
    "orderReference" TEXT,
    "orderEvidenceFileId" TEXT,
    "status" "WarrantStatus" NOT NULL DEFAULT 'PENDING',
    "approvedById" TEXT,
    "approvedAt" TIMESTAMP(3),
    "approvedBy2Id" TEXT,
    "approvedBy2At" TIMESTAMP(3),
    "revokedById" TEXT,
    "revokedAt" TIMESTAMP(3),
    "revokedReason" TEXT,
    "expiresAt" TIMESTAMP(3),
    "ledgerAnchorId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "warrant_request_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "chat_thread" (
    "id" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "title" TEXT,
    "checkpointData" JSONB,
    "metadata" JSONB NOT NULL DEFAULT '{}',
    "status" "ChatThreadStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3),
    "archivedAt" TIMESTAMP(3),

    CONSTRAINT "chat_thread_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "chat_message" (
    "id" TEXT NOT NULL,
    "threadId" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "citations" JSONB,
    "toolCalls" JSONB,
    "tokenCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "redactedAt" TIMESTAMP(3),

    CONSTRAINT "chat_message_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "thread_summary" (
    "threadId" TEXT NOT NULL,
    "upToMessageId" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "tokenCount" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "thread_summary_pkey" PRIMARY KEY ("threadId")
);

-- CreateTable
CREATE TABLE "case_journal_entry" (
    "id" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" "JournalEntryKind" NOT NULL,
    "summary" TEXT NOT NULL,
    "refs" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "case_journal_entry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "case_fact" (
    "id" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "kind" "FactKind" NOT NULL,
    "content" TEXT NOT NULL,
    "sourceType" "FactSourceType" NOT NULL,
    "sourceRef" JSONB NOT NULL,
    "confidence" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    "status" "FactStatus" NOT NULL DEFAULT 'PROPOSED',
    "validFrom" TIMESTAMP(3),
    "validTo" TIMESTAMP(3),
    "supersededById" TEXT,
    "expiresAt" TIMESTAMP(3),
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "entryHash" TEXT NOT NULL,
    "prevHash" TEXT,

    CONSTRAINT "case_fact_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_preference" (
    "userId" TEXT NOT NULL,
    "outputFormat" TEXT NOT NULL DEFAULT 'TEXT',
    "language" TEXT NOT NULL DEFAULT 'en',
    "defaultCaseScope" TEXT,

    CONSTRAINT "user_preference_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "saved_playbook" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "steps" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "saved_playbook_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "retention_policy" (
    "id" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "days" INTEGER NOT NULL,
    "action" "RetentionAction" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "retention_policy_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "erasure_request" (
    "id" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "requesterId" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "supervisorId" TEXT,
    "adminId" TEXT,
    "status" "ErasureStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "erasure_request_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recertification_campaign" (
    "id" TEXT NOT NULL,
    "stationId" TEXT,
    "name" TEXT NOT NULL,
    "status" "RecertificationStatus" NOT NULL DEFAULT 'PENDING',
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "recertification_campaign_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "outbox_event" (
    "id" TEXT NOT NULL,
    "topic" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "availableAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sentAt" TIMESTAMP(3),

    CONSTRAINT "outbox_event_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "face_cluster" (
    "id" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "face_cluster_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rejected_face_pair" (
    "id" TEXT NOT NULL,
    "faceId" TEXT NOT NULL,
    "personId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "rejected_face_pair_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "preliminary_inquiry_userId_idx" ON "preliminary_inquiry"("userId");

-- CreateIndex
CREATE INDEX "access_request_requesterId_idx" ON "access_request"("requesterId");

-- CreateIndex
CREATE INDEX "access_request_status_idx" ON "access_request"("status");

-- CreateIndex
CREATE INDEX "access_request_item_requestId_idx" ON "access_request_item"("requestId");

-- CreateIndex
CREATE UNIQUE INDEX "access_request_item_requestId_evidenceFileId_key" ON "access_request_item"("requestId", "evidenceFileId");

-- CreateIndex
CREATE INDEX "approval_step_requestId_idx" ON "approval_step"("requestId");

-- CreateIndex
CREATE UNIQUE INDEX "access_grant_requestItemId_key" ON "access_grant"("requestItemId");

-- CreateIndex
CREATE INDEX "access_grant_userId_idx" ON "access_grant"("userId");

-- CreateIndex
CREATE INDEX "access_grant_evidenceFileId_idx" ON "access_grant"("evidenceFileId");

-- CreateIndex
CREATE INDEX "access_grant_expiresAt_idx" ON "access_grant"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "analytics_snapshot_caseId_kind_key" ON "analytics_snapshot"("caseId", "kind");

-- CreateIndex
CREATE INDEX "viewer_token_userId_idx" ON "viewer_token"("userId");

-- CreateIndex
CREATE INDEX "viewer_token_evidenceFileId_idx" ON "viewer_token"("evidenceFileId");

-- CreateIndex
CREATE INDEX "viewer_token_expiresAt_idx" ON "viewer_token"("expiresAt");

-- CreateIndex
CREATE INDEX "download_receipt_userId_idx" ON "download_receipt"("userId");

-- CreateIndex
CREATE INDEX "download_receipt_evidenceFileId_idx" ON "download_receipt"("evidenceFileId");

-- CreateIndex
CREATE INDEX "download_receipt_at_idx" ON "download_receipt"("at");

-- CreateIndex
CREATE INDEX "download_budget_userId_idx" ON "download_budget"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "download_budget_userId_period_key" ON "download_budget"("userId", "period");

-- CreateIndex
CREATE INDEX "tripwire_record_stationId_idx" ON "tripwire_record"("stationId");

-- CreateIndex
CREATE INDEX "tripwire_record_active_idx" ON "tripwire_record"("active");

-- CreateIndex
CREATE UNIQUE INDEX "tripwire_record_resourceType_resourceId_key" ON "tripwire_record"("resourceType", "resourceId");

-- CreateIndex
CREATE INDEX "tripwire_hit_tripwireId_idx" ON "tripwire_hit"("tripwireId");

-- CreateIndex
CREATE INDEX "tripwire_hit_hitByUserId_idx" ON "tripwire_hit"("hitByUserId");

-- CreateIndex
CREATE INDEX "activity_counter_userId_windowType_idx" ON "activity_counter"("userId", "windowType");

-- CreateIndex
CREATE UNIQUE INDEX "activity_counter_userId_windowType_windowStart_key" ON "activity_counter"("userId", "windowType", "windowStart");

-- CreateIndex
CREATE UNIQUE INDEX "registered_device_credentialId_key" ON "registered_device"("credentialId");

-- CreateIndex
CREATE INDEX "registered_device_userId_idx" ON "registered_device"("userId");

-- CreateIndex
CREATE INDEX "phone_device_history_phoneId_idx" ON "phone_device_history"("phoneId");

-- CreateIndex
CREATE UNIQUE INDEX "phone_device_history_phoneId_imei_key" ON "phone_device_history"("phoneId", "imei");

-- CreateIndex
CREATE UNIQUE INDEX "payment_handle_vpa_key" ON "payment_handle"("vpa");

-- CreateIndex
CREATE INDEX "person_merge_targetId_idx" ON "person_merge"("targetId");

-- CreateIndex
CREATE INDEX "person_merge_sourceId_idx" ON "person_merge"("sourceId");

-- CreateIndex
CREATE INDEX "evidence_stage_log_evidenceFileId_stage_idx" ON "evidence_stage_log"("evidenceFileId", "stage");

-- CreateIndex
CREATE UNIQUE INDEX "evidence_artifact_storageKey_key" ON "evidence_artifact"("storageKey");

-- CreateIndex
CREATE INDEX "evidence_artifact_evidenceFileId_idx" ON "evidence_artifact"("evidenceFileId");

-- CreateIndex
CREATE INDEX "extracted_entity_evidenceFileId_idx" ON "extracted_entity"("evidenceFileId");

-- CreateIndex
CREATE INDEX "extracted_entity_chunkId_idx" ON "extracted_entity"("chunkId");

-- CreateIndex
CREATE INDEX "extracted_relation_evidenceFileId_idx" ON "extracted_relation"("evidenceFileId");

-- CreateIndex
CREATE INDEX "extracted_relation_chunkId_idx" ON "extracted_relation"("chunkId");

-- CreateIndex
CREATE UNIQUE INDEX "import_profile_stationId_name_fileType_key" ON "import_profile"("stationId", "name", "fileType");

-- CreateIndex
CREATE INDEX "user_risk_score_userId_idx" ON "user_risk_score"("userId");

-- CreateIndex
CREATE INDEX "user_risk_score_computedAt_idx" ON "user_risk_score"("computedAt");

-- CreateIndex
CREATE INDEX "conflict_declaration_userId_idx" ON "conflict_declaration"("userId");

-- CreateIndex
CREATE INDEX "conflict_declaration_identifierHash_idx" ON "conflict_declaration"("identifierHash");

-- CreateIndex
CREATE INDEX "random_review_subjectId_idx" ON "random_review"("subjectId");

-- CreateIndex
CREATE INDEX "random_review_reviewerId_idx" ON "random_review"("reviewerId");

-- CreateIndex
CREATE INDEX "insider_case_subjectId_idx" ON "insider_case"("subjectId");

-- CreateIndex
CREATE INDEX "insider_restriction_caseId_idx" ON "insider_restriction"("caseId");

-- CreateIndex
CREATE INDEX "warrant_request_caseId_idx" ON "warrant_request"("caseId");

-- CreateIndex
CREATE INDEX "warrant_request_requestedById_idx" ON "warrant_request"("requestedById");

-- CreateIndex
CREATE INDEX "warrant_request_status_idx" ON "warrant_request"("status");

-- CreateIndex
CREATE INDEX "chat_thread_caseId_idx" ON "chat_thread"("caseId");

-- CreateIndex
CREATE INDEX "chat_thread_userId_idx" ON "chat_thread"("userId");

-- CreateIndex
CREATE INDEX "chat_thread_status_expiresAt_idx" ON "chat_thread"("status", "expiresAt");

-- CreateIndex
CREATE INDEX "chat_message_threadId_createdAt_idx" ON "chat_message"("threadId", "createdAt");

-- CreateIndex
CREATE INDEX "case_journal_entry_caseId_createdAt_idx" ON "case_journal_entry"("caseId", "createdAt");

-- CreateIndex
CREATE INDEX "case_fact_caseId_status_idx" ON "case_fact"("caseId", "status");

-- CreateIndex
CREATE INDEX "saved_playbook_ownerId_idx" ON "saved_playbook"("ownerId");

-- CreateIndex
CREATE UNIQUE INDEX "retention_policy_category_key" ON "retention_policy"("category");

-- CreateIndex
CREATE INDEX "outbox_event_status_availableAt_idx" ON "outbox_event"("status", "availableAt");

-- CreateIndex
CREATE INDEX "face_cluster_caseId_idx" ON "face_cluster"("caseId");

-- CreateIndex
CREATE UNIQUE INDEX "rejected_face_pair_faceId_personId_key" ON "rejected_face_pair"("faceId", "personId");

-- CreateIndex
CREATE UNIQUE INDEX "evidence_file_storageKey_key" ON "evidence_file"("storageKey");

-- CreateIndex
CREATE INDEX "evidence_file_isTripwire_idx" ON "evidence_file"("isTripwire");

-- CreateIndex
CREATE UNIQUE INDEX "evidence_file_caseId_sha256Hash_key" ON "evidence_file"("caseId", "sha256Hash");

-- CreateIndex
CREATE INDEX "face_embedding_clusterId_idx" ON "face_embedding"("clusterId");

-- CreateIndex
CREATE UNIQUE INDEX "ownership_personId_assetType_phoneId_vehicleId_bankAccountI_key" ON "ownership"("personId", "assetType", "phoneId", "vehicleId", "bankAccountId");

-- CreateIndex
CREATE UNIQUE INDEX "transaction_caseId_rawRowHash_key" ON "transaction"("caseId", "rawRowHash");

-- CreateIndex
CREATE UNIQUE INDEX "warrant_access_warrantReqId_key" ON "warrant_access"("warrantReqId");

-- AddForeignKey
ALTER TABLE "preliminary_inquiry" ADD CONSTRAINT "preliminary_inquiry_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "preliminary_inquiry" ADD CONSTRAINT "preliminary_inquiry_supervisorId_fkey" FOREIGN KEY ("supervisorId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "access_request" ADD CONSTRAINT "access_request_requesterId_fkey" FOREIGN KEY ("requesterId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "access_request" ADD CONSTRAINT "access_request_linkedCaseId_fkey" FOREIGN KEY ("linkedCaseId") REFERENCES "case"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "access_request_item" ADD CONSTRAINT "access_request_item_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "access_request"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "access_request_item" ADD CONSTRAINT "access_request_item_evidenceFileId_fkey" FOREIGN KEY ("evidenceFileId") REFERENCES "evidence_file"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "access_request_item" ADD CONSTRAINT "access_request_item_decidedById_fkey" FOREIGN KEY ("decidedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "approval_step" ADD CONSTRAINT "approval_step_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "access_request"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "approval_step" ADD CONSTRAINT "approval_step_approverId_fkey" FOREIGN KEY ("approverId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "access_grant" ADD CONSTRAINT "access_grant_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "access_grant" ADD CONSTRAINT "access_grant_evidenceFileId_fkey" FOREIGN KEY ("evidenceFileId") REFERENCES "evidence_file"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "access_grant" ADD CONSTRAINT "access_grant_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "case"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "access_grant" ADD CONSTRAINT "access_grant_revokedById_fkey" FOREIGN KEY ("revokedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "access_grant" ADD CONSTRAINT "access_grant_requestItemId_fkey" FOREIGN KEY ("requestItemId") REFERENCES "access_request_item"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "analytics_snapshot" ADD CONSTRAINT "analytics_snapshot_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "case"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "person_unmask_log" ADD CONSTRAINT "person_unmask_log_personCaseId_fkey" FOREIGN KEY ("personCaseId") REFERENCES "person_case"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "person_unmask_log" ADD CONSTRAINT "person_unmask_log_unmaskedById_fkey" FOREIGN KEY ("unmaskedById") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "viewer_token" ADD CONSTRAINT "viewer_token_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "viewer_token" ADD CONSTRAINT "viewer_token_evidenceFileId_fkey" FOREIGN KEY ("evidenceFileId") REFERENCES "evidence_file"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "download_receipt" ADD CONSTRAINT "download_receipt_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "download_receipt" ADD CONSTRAINT "download_receipt_evidenceFileId_fkey" FOREIGN KEY ("evidenceFileId") REFERENCES "evidence_file"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "download_budget" ADD CONSTRAINT "download_budget_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tripwire_record" ADD CONSTRAINT "tripwire_record_stationId_fkey" FOREIGN KEY ("stationId") REFERENCES "police_station"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tripwire_record" ADD CONSTRAINT "tripwire_record_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tripwire_hit" ADD CONSTRAINT "tripwire_hit_tripwireId_fkey" FOREIGN KEY ("tripwireId") REFERENCES "tripwire_record"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tripwire_hit" ADD CONSTRAINT "tripwire_hit_hitByUserId_fkey" FOREIGN KEY ("hitByUserId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activity_counter" ADD CONSTRAINT "activity_counter_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "registered_device" ADD CONSTRAINT "registered_device_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transaction" ADD CONSTRAINT "transaction_fromAccountId_fkey" FOREIGN KEY ("fromAccountId") REFERENCES "bank_account"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transaction" ADD CONSTRAINT "transaction_toAccountId_fkey" FOREIGN KEY ("toAccountId") REFERENCES "bank_account"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "person" ADD CONSTRAINT "person_mergedIntoId_fkey" FOREIGN KEY ("mergedIntoId") REFERENCES "person"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "phone_device_history" ADD CONSTRAINT "phone_device_history_phoneId_fkey" FOREIGN KEY ("phoneId") REFERENCES "phone"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_handle" ADD CONSTRAINT "payment_handle_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "bank_account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "person_merge" ADD CONSTRAINT "person_merge_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "person"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "person_merge" ADD CONSTRAINT "person_merge_targetId_fkey" FOREIGN KEY ("targetId") REFERENCES "person"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "person_merge" ADD CONSTRAINT "person_merge_mergedById_fkey" FOREIGN KEY ("mergedById") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evidence_stage_log" ADD CONSTRAINT "evidence_stage_log_evidenceFileId_fkey" FOREIGN KEY ("evidenceFileId") REFERENCES "evidence_file"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evidence_artifact" ADD CONSTRAINT "evidence_artifact_evidenceFileId_fkey" FOREIGN KEY ("evidenceFileId") REFERENCES "evidence_file"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "extracted_entity" ADD CONSTRAINT "extracted_entity_evidenceFileId_fkey" FOREIGN KEY ("evidenceFileId") REFERENCES "evidence_file"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "extracted_relation" ADD CONSTRAINT "extracted_relation_evidenceFileId_fkey" FOREIGN KEY ("evidenceFileId") REFERENCES "evidence_file"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "import_profile" ADD CONSTRAINT "import_profile_stationId_fkey" FOREIGN KEY ("stationId") REFERENCES "police_station"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_risk_score" ADD CONSTRAINT "user_risk_score_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conflict_declaration" ADD CONSTRAINT "conflict_declaration_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conflict_declaration" ADD CONSTRAINT "conflict_declaration_verifiedById_fkey" FOREIGN KEY ("verifiedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "random_review" ADD CONSTRAINT "random_review_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "random_review" ADD CONSTRAINT "random_review_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "insider_case" ADD CONSTRAINT "insider_case_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "insider_case" ADD CONSTRAINT "insider_case_openedById_fkey" FOREIGN KEY ("openedById") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "insider_restriction" ADD CONSTRAINT "insider_restriction_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "insider_case"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "insider_restriction" ADD CONSTRAINT "insider_restriction_approval1Id_fkey" FOREIGN KEY ("approval1Id") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "insider_restriction" ADD CONSTRAINT "insider_restriction_approval2Id_fkey" FOREIGN KEY ("approval2Id") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "warrant_request" ADD CONSTRAINT "warrant_request_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "case"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "warrant_request" ADD CONSTRAINT "warrant_request_requestedById_fkey" FOREIGN KEY ("requestedById") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "warrant_request" ADD CONSTRAINT "warrant_request_orderEvidenceFileId_fkey" FOREIGN KEY ("orderEvidenceFileId") REFERENCES "evidence_file"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "warrant_request" ADD CONSTRAINT "warrant_request_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "warrant_request" ADD CONSTRAINT "warrant_request_approvedBy2Id_fkey" FOREIGN KEY ("approvedBy2Id") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "warrant_request" ADD CONSTRAINT "warrant_request_revokedById_fkey" FOREIGN KEY ("revokedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "warrant_request" ADD CONSTRAINT "warrant_request_ledgerAnchorId_fkey" FOREIGN KEY ("ledgerAnchorId") REFERENCES "ledger_anchor"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "warrant_access" ADD CONSTRAINT "warrant_access_warrantReqId_fkey" FOREIGN KEY ("warrantReqId") REFERENCES "warrant_request"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chat_message" ADD CONSTRAINT "chat_message_threadId_fkey" FOREIGN KEY ("threadId") REFERENCES "chat_thread"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "thread_summary" ADD CONSTRAINT "thread_summary_threadId_fkey" FOREIGN KEY ("threadId") REFERENCES "chat_thread"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "case_fact" ADD CONSTRAINT "case_fact_supersededById_fkey" FOREIGN KEY ("supersededById") REFERENCES "case_fact"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "offence_section_on_case" ADD CONSTRAINT "offence_section_on_case_offenceSectionId_fkey" FOREIGN KEY ("offenceSectionId") REFERENCES "offence_section"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "entity_resolution_candidate" ADD CONSTRAINT "entity_resolution_candidate_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "case"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "face_embedding" ADD CONSTRAINT "face_embedding_clusterId_fkey" FOREIGN KEY ("clusterId") REFERENCES "face_cluster"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "face_cluster" ADD CONSTRAINT "face_cluster_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "case"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rejected_face_pair" ADD CONSTRAINT "rejected_face_pair_faceId_fkey" FOREIGN KEY ("faceId") REFERENCES "face_embedding"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rejected_face_pair" ADD CONSTRAINT "rejected_face_pair_personId_fkey" FOREIGN KEY ("personId") REFERENCES "person"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

