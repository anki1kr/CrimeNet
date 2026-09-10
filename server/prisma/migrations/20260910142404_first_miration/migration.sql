-- CreateEnum
CREATE TYPE "Role" AS ENUM ('INSPECTOR', 'ADMIN', 'AUDIT_LOGGER');

-- CreateEnum
CREATE TYPE "InviteStatus" AS ENUM ('PENDING', 'ACTIVE', 'REVOKED');

-- CreateEnum
CREATE TYPE "CaseStatus" AS ENUM ('OPEN', 'UNDER_INVESTIGATION', 'CLOSED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "PersonStatus" AS ENUM ('IDENTIFIED', 'UNIDENTIFIED');

-- CreateEnum
CREATE TYPE "IdentitySource" AS ENUM ('CONFIRMED', 'FIR_INFERRED', 'MANUAL');

-- CreateEnum
CREATE TYPE "PersonRoleInCase" AS ENUM ('SUSPECT', 'VICTIM', 'WITNESS', 'ASSOCIATE');

-- CreateEnum
CREATE TYPE "SourceReliabilityTier" AS ENUM ('UNVERIFIED', 'LOW', 'MEDIUM', 'HIGH', 'CORROBORATED');

-- CreateEnum
CREATE TYPE "AssociationType" AS ENUM ('FAMILY', 'ASSOCIATE', 'KNOWN_CRIMINAL_LINK');

-- CreateEnum
CREATE TYPE "OwnedAssetType" AS ENUM ('PHONE', 'VEHICLE', 'BANK_ACCOUNT');

-- CreateEnum
CREATE TYPE "EvidenceSourceType" AS ENUM ('FIR', 'CDR', 'BANK_STATEMENT', 'SURVEILLANCE', 'SOCIAL_MEDIA', 'CRIMINAL_DB', 'PHOTO');

-- CreateEnum
CREATE TYPE "ResolutionEntityType" AS ENUM ('PERSON');

-- CreateEnum
CREATE TYPE "ResolutionMatchMethod" AS ENUM ('FUZZY', 'PHONETIC', 'SECONDARY_SIGNAL', 'FACE_EMBEDDING');

-- CreateEnum
CREATE TYPE "ResolutionStatus" AS ENUM ('PENDING', 'CONFIRMED', 'REJECTED');

-- CreateEnum
CREATE TYPE "FaceMatchStatus" AS ENUM ('PENDING', 'CONFIRMED', 'REJECTED');

-- CreateEnum
CREATE TYPE "RiskBand" AS ENUM ('GREEN', 'AMBER', 'RED');

-- CreateEnum
CREATE TYPE "LedgerAnchorType" AS ENUM ('EVIDENCE_HASH', 'AUDIT_BATCH', 'GRAPH_SNAPSHOT');

-- CreateEnum
CREATE TYPE "WarrantResource" AS ENUM ('FACE_MATCH_ESCALATION', 'BULK_FINANCIAL_ACCESS', 'CROSS_STATION_ENTITY_RESOLUTION');

-- CreateEnum
CREATE TYPE "AuditAction" AS ENUM ('READ', 'WRITE', 'FACE_MATCH_QUERY', 'FACE_MATCH_CONFIRM', 'FACE_MATCH_REJECT', 'CASE_EXPORT', 'GRAPH_QUERY', 'NL_QUERY', 'LOGIN', 'WARRANT_ESCALATION');

-- CreateTable
CREATE TABLE "user" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "emailVerified" BOOLEAN NOT NULL DEFAULT false,
    "image" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "role" "Role",
    "policeStationId" TEXT,
    "banned" BOOLEAN NOT NULL DEFAULT false,
    "banReason" TEXT,
    "banExpires" TIMESTAMP(3),

    CONSTRAINT "user_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "session" (
    "id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "account" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "accessToken" TEXT,
    "refreshToken" TEXT,
    "idToken" TEXT,
    "accessTokenExpiresAt" TIMESTAMP(3),
    "refreshTokenExpiresAt" TIMESTAMP(3),
    "scope" TEXT,
    "password" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "account_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "verification" (
    "id" TEXT NOT NULL,
    "identifier" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "verification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "invited_user" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "policeStationId" TEXT,
    "status" "InviteStatus" NOT NULL DEFAULT 'PENDING',
    "invitedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "activatedAt" TIMESTAMP(3),

    CONSTRAINT "invited_user_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "police_station" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "district" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "police_station_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "case" (
    "id" TEXT NOT NULL,
    "firNumber" TEXT NOT NULL,
    "policeStationId" TEXT NOT NULL,
    "offenseType" TEXT NOT NULL,
    "narrative" TEXT NOT NULL,
    "status" "CaseStatus" NOT NULL DEFAULT 'OPEN',
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "case_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "person" (
    "id" TEXT NOT NULL,
    "fullName" TEXT,
    "aliases" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "dateOfBirth" TIMESTAMP(3),
    "gender" TEXT,
    "status" "PersonStatus" NOT NULL DEFAULT 'UNIDENTIFIED',
    "identitySource" "IdentitySource",
    "photoR2Key" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "person_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "person_case" (
    "id" TEXT NOT NULL,
    "personId" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "role" "PersonRoleInCase" NOT NULL,
    "addedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "person_case_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "phone" (
    "id" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "carrier" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "phone_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vehicle" (
    "id" TEXT NOT NULL,
    "plateNumber" TEXT NOT NULL,
    "vehicleType" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "vehicle_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bank_account" (
    "id" TEXT NOT NULL,
    "accountNumber" TEXT NOT NULL,
    "bankName" TEXT NOT NULL,
    "ifsc" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bank_account_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "location" (
    "id" TEXT NOT NULL,
    "name" TEXT,
    "latitude" DOUBLE PRECISION NOT NULL,
    "longitude" DOUBLE PRECISION NOT NULL,
    "h3Index" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "location_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "call_record" (
    "id" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "callerPhoneId" TEXT NOT NULL,
    "calleePhoneId" TEXT NOT NULL,
    "occurredAt" TIMESTAMP(3) NOT NULL,
    "durationSeconds" INTEGER,
    "sourceEvidenceId" TEXT,
    "reliability" "SourceReliabilityTier" NOT NULL DEFAULT 'UNVERIFIED',
    "confidenceScore" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "call_record_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "transaction" (
    "id" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "fromAccountId" TEXT NOT NULL,
    "toAccountId" TEXT NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "occurredAt" TIMESTAMP(3) NOT NULL,
    "sourceEvidenceId" TEXT,
    "reliability" "SourceReliabilityTier" NOT NULL DEFAULT 'UNVERIFIED',
    "confidenceScore" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "transaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "co_occurrence" (
    "id" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "personAId" TEXT NOT NULL,
    "personBId" TEXT NOT NULL,
    "locationId" TEXT,
    "occurredAt" TIMESTAMP(3) NOT NULL,
    "sourceEvidenceId" TEXT,
    "reliability" "SourceReliabilityTier" NOT NULL DEFAULT 'UNVERIFIED',
    "confidenceScore" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "co_occurrence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "family_or_associate" (
    "id" TEXT NOT NULL,
    "personAId" TEXT NOT NULL,
    "personBId" TEXT NOT NULL,
    "associationType" "AssociationType" NOT NULL,
    "sourceEvidenceId" TEXT,
    "reliability" "SourceReliabilityTier" NOT NULL DEFAULT 'UNVERIFIED',
    "confidenceScore" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "family_or_associate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ownership" (
    "id" TEXT NOT NULL,
    "personId" TEXT NOT NULL,
    "assetType" "OwnedAssetType" NOT NULL,
    "phoneId" TEXT,
    "vehicleId" TEXT,
    "bankAccountId" TEXT,
    "sourceEvidenceId" TEXT,
    "reliability" "SourceReliabilityTier" NOT NULL DEFAULT 'UNVERIFIED',
    "confidenceScore" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    "confirmed" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ownership_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "physical_proximity" (
    "id" TEXT NOT NULL,
    "personId" TEXT NOT NULL,
    "locationId" TEXT NOT NULL,
    "observedAt" TIMESTAMP(3) NOT NULL,
    "sourceEvidenceId" TEXT,
    "reliability" "SourceReliabilityTier" NOT NULL DEFAULT 'UNVERIFIED',
    "confidenceScore" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "physical_proximity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "evidence_file" (
    "id" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "sourceType" "EvidenceSourceType" NOT NULL,
    "r2ObjectKey" TEXT NOT NULL,
    "sha256Hash" TEXT NOT NULL,
    "uploadedById" TEXT,
    "ledgerTxId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "evidence_file_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "entity_resolution_candidate" (
    "id" TEXT NOT NULL,
    "entityType" "ResolutionEntityType" NOT NULL DEFAULT 'PERSON',
    "candidatePersonId" TEXT NOT NULL,
    "matchMethod" "ResolutionMatchMethod" NOT NULL,
    "confidenceScore" DOUBLE PRECISION NOT NULL,
    "status" "ResolutionStatus" NOT NULL DEFAULT 'PENDING',
    "reviewedById" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "entity_resolution_candidate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "face_embedding" (
    "id" TEXT NOT NULL,
    "evidenceFileId" TEXT NOT NULL,
    "personId" TEXT,
    "policeStationId" TEXT NOT NULL,
    "boundingBox" JSONB NOT NULL,
    "detectorConfidence" DOUBLE PRECISION NOT NULL,
    "status" "FaceMatchStatus" NOT NULL DEFAULT 'PENDING',
    "identitySource" "IdentitySource",
    "pineconeSyncedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "face_embedding_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "case_narrative_embedding" (
    "id" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "evidenceFileId" TEXT,
    "textSnippet" TEXT NOT NULL,
    "pineconeSyncedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "case_narrative_embedding_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "crime_zone_score" (
    "id" TEXT NOT NULL,
    "h3Index" TEXT NOT NULL,
    "offenseType" TEXT,
    "riskScore" DOUBLE PRECISION NOT NULL,
    "band" "RiskBand" NOT NULL,
    "computedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "crime_zone_score_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ledger_anchor" (
    "id" TEXT NOT NULL,
    "anchorType" "LedgerAnchorType" NOT NULL,
    "resourceType" TEXT NOT NULL,
    "resourceId" TEXT,
    "hash" TEXT NOT NULL,
    "txId" TEXT NOT NULL,
    "anchoredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ledger_anchor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "warrant_access" (
    "id" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "resource" "WarrantResource" NOT NULL,
    "grantedToId" TEXT NOT NULL,
    "warrantHash" TEXT NOT NULL,
    "txId" TEXT NOT NULL,
    "grantedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3),

    CONSTRAINT "warrant_access_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_log" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "action" "AuditAction" NOT NULL,
    "resourceType" TEXT NOT NULL,
    "resourceId" TEXT,
    "metadata" JSONB,
    "ipAddress" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_log_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "case_export" (
    "id" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "exportedById" TEXT NOT NULL,
    "filters" JSONB,
    "ledgerTxId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "case_export_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "user_email_key" ON "user"("email");

-- CreateIndex
CREATE UNIQUE INDEX "session_token_key" ON "session"("token");

-- CreateIndex
CREATE INDEX "session_userId_idx" ON "session"("userId");

-- CreateIndex
CREATE INDEX "account_userId_idx" ON "account"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "account_providerId_accountId_key" ON "account"("providerId", "accountId");

-- CreateIndex
CREATE INDEX "verification_identifier_idx" ON "verification"("identifier");

-- CreateIndex
CREATE UNIQUE INDEX "invited_user_email_key" ON "invited_user"("email");

-- CreateIndex
CREATE INDEX "invited_user_status_idx" ON "invited_user"("status");

-- CreateIndex
CREATE UNIQUE INDEX "police_station_code_key" ON "police_station"("code");

-- CreateIndex
CREATE UNIQUE INDEX "case_firNumber_key" ON "case"("firNumber");

-- CreateIndex
CREATE INDEX "case_policeStationId_idx" ON "case"("policeStationId");

-- CreateIndex
CREATE INDEX "case_status_idx" ON "case"("status");

-- CreateIndex
CREATE INDEX "person_status_idx" ON "person"("status");

-- CreateIndex
CREATE INDEX "person_case_caseId_idx" ON "person_case"("caseId");

-- CreateIndex
CREATE UNIQUE INDEX "person_case_personId_caseId_role_key" ON "person_case"("personId", "caseId", "role");

-- CreateIndex
CREATE UNIQUE INDEX "phone_number_key" ON "phone"("number");

-- CreateIndex
CREATE UNIQUE INDEX "vehicle_plateNumber_key" ON "vehicle"("plateNumber");

-- CreateIndex
CREATE UNIQUE INDEX "bank_account_accountNumber_key" ON "bank_account"("accountNumber");

-- CreateIndex
CREATE INDEX "location_h3Index_idx" ON "location"("h3Index");

-- CreateIndex
CREATE INDEX "call_record_caseId_idx" ON "call_record"("caseId");

-- CreateIndex
CREATE INDEX "call_record_callerPhoneId_idx" ON "call_record"("callerPhoneId");

-- CreateIndex
CREATE INDEX "call_record_calleePhoneId_idx" ON "call_record"("calleePhoneId");

-- CreateIndex
CREATE INDEX "transaction_caseId_idx" ON "transaction"("caseId");

-- CreateIndex
CREATE INDEX "transaction_fromAccountId_idx" ON "transaction"("fromAccountId");

-- CreateIndex
CREATE INDEX "transaction_toAccountId_idx" ON "transaction"("toAccountId");

-- CreateIndex
CREATE INDEX "co_occurrence_caseId_idx" ON "co_occurrence"("caseId");

-- CreateIndex
CREATE INDEX "co_occurrence_personAId_idx" ON "co_occurrence"("personAId");

-- CreateIndex
CREATE INDEX "co_occurrence_personBId_idx" ON "co_occurrence"("personBId");

-- CreateIndex
CREATE INDEX "family_or_associate_personAId_idx" ON "family_or_associate"("personAId");

-- CreateIndex
CREATE INDEX "family_or_associate_personBId_idx" ON "family_or_associate"("personBId");

-- CreateIndex
CREATE UNIQUE INDEX "family_or_associate_personAId_personBId_associationType_key" ON "family_or_associate"("personAId", "personBId", "associationType");

-- CreateIndex
CREATE INDEX "ownership_personId_idx" ON "ownership"("personId");

-- CreateIndex
CREATE INDEX "ownership_phoneId_idx" ON "ownership"("phoneId");

-- CreateIndex
CREATE INDEX "ownership_vehicleId_idx" ON "ownership"("vehicleId");

-- CreateIndex
CREATE INDEX "ownership_bankAccountId_idx" ON "ownership"("bankAccountId");

-- CreateIndex
CREATE INDEX "physical_proximity_personId_idx" ON "physical_proximity"("personId");

-- CreateIndex
CREATE INDEX "physical_proximity_locationId_idx" ON "physical_proximity"("locationId");

-- CreateIndex
CREATE UNIQUE INDEX "evidence_file_r2ObjectKey_key" ON "evidence_file"("r2ObjectKey");

-- CreateIndex
CREATE INDEX "evidence_file_caseId_idx" ON "evidence_file"("caseId");

-- CreateIndex
CREATE INDEX "entity_resolution_candidate_status_idx" ON "entity_resolution_candidate"("status");

-- CreateIndex
CREATE INDEX "entity_resolution_candidate_candidatePersonId_idx" ON "entity_resolution_candidate"("candidatePersonId");

-- CreateIndex
CREATE INDEX "face_embedding_personId_idx" ON "face_embedding"("personId");

-- CreateIndex
CREATE INDEX "face_embedding_policeStationId_idx" ON "face_embedding"("policeStationId");

-- CreateIndex
CREATE INDEX "face_embedding_status_idx" ON "face_embedding"("status");

-- CreateIndex
CREATE INDEX "case_narrative_embedding_caseId_idx" ON "case_narrative_embedding"("caseId");

-- CreateIndex
CREATE INDEX "crime_zone_score_band_idx" ON "crime_zone_score"("band");

-- CreateIndex
CREATE UNIQUE INDEX "crime_zone_score_h3Index_offenseType_key" ON "crime_zone_score"("h3Index", "offenseType");

-- CreateIndex
CREATE INDEX "ledger_anchor_resourceType_resourceId_idx" ON "ledger_anchor"("resourceType", "resourceId");

-- CreateIndex
CREATE INDEX "warrant_access_caseId_idx" ON "warrant_access"("caseId");

-- CreateIndex
CREATE INDEX "warrant_access_grantedToId_idx" ON "warrant_access"("grantedToId");

-- CreateIndex
CREATE INDEX "audit_log_userId_idx" ON "audit_log"("userId");

-- CreateIndex
CREATE INDEX "audit_log_action_idx" ON "audit_log"("action");

-- CreateIndex
CREATE INDEX "audit_log_createdAt_idx" ON "audit_log"("createdAt");

-- CreateIndex
CREATE INDEX "case_export_caseId_idx" ON "case_export"("caseId");

-- AddForeignKey
ALTER TABLE "user" ADD CONSTRAINT "user_policeStationId_fkey" FOREIGN KEY ("policeStationId") REFERENCES "police_station"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session" ADD CONSTRAINT "session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "account" ADD CONSTRAINT "account_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invited_user" ADD CONSTRAINT "invited_user_policeStationId_fkey" FOREIGN KEY ("policeStationId") REFERENCES "police_station"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invited_user" ADD CONSTRAINT "invited_user_invitedById_fkey" FOREIGN KEY ("invitedById") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "case" ADD CONSTRAINT "case_policeStationId_fkey" FOREIGN KEY ("policeStationId") REFERENCES "police_station"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "person_case" ADD CONSTRAINT "person_case_personId_fkey" FOREIGN KEY ("personId") REFERENCES "person"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "person_case" ADD CONSTRAINT "person_case_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "case"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "call_record" ADD CONSTRAINT "call_record_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "case"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "call_record" ADD CONSTRAINT "call_record_callerPhoneId_fkey" FOREIGN KEY ("callerPhoneId") REFERENCES "phone"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "call_record" ADD CONSTRAINT "call_record_calleePhoneId_fkey" FOREIGN KEY ("calleePhoneId") REFERENCES "phone"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "call_record" ADD CONSTRAINT "call_record_sourceEvidenceId_fkey" FOREIGN KEY ("sourceEvidenceId") REFERENCES "evidence_file"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transaction" ADD CONSTRAINT "transaction_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "case"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transaction" ADD CONSTRAINT "transaction_fromAccountId_fkey" FOREIGN KEY ("fromAccountId") REFERENCES "bank_account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transaction" ADD CONSTRAINT "transaction_toAccountId_fkey" FOREIGN KEY ("toAccountId") REFERENCES "bank_account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transaction" ADD CONSTRAINT "transaction_sourceEvidenceId_fkey" FOREIGN KEY ("sourceEvidenceId") REFERENCES "evidence_file"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "co_occurrence" ADD CONSTRAINT "co_occurrence_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "case"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "co_occurrence" ADD CONSTRAINT "co_occurrence_personAId_fkey" FOREIGN KEY ("personAId") REFERENCES "person"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "co_occurrence" ADD CONSTRAINT "co_occurrence_personBId_fkey" FOREIGN KEY ("personBId") REFERENCES "person"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "co_occurrence" ADD CONSTRAINT "co_occurrence_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "location"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "co_occurrence" ADD CONSTRAINT "co_occurrence_sourceEvidenceId_fkey" FOREIGN KEY ("sourceEvidenceId") REFERENCES "evidence_file"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "family_or_associate" ADD CONSTRAINT "family_or_associate_personAId_fkey" FOREIGN KEY ("personAId") REFERENCES "person"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "family_or_associate" ADD CONSTRAINT "family_or_associate_personBId_fkey" FOREIGN KEY ("personBId") REFERENCES "person"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "family_or_associate" ADD CONSTRAINT "family_or_associate_sourceEvidenceId_fkey" FOREIGN KEY ("sourceEvidenceId") REFERENCES "evidence_file"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ownership" ADD CONSTRAINT "ownership_personId_fkey" FOREIGN KEY ("personId") REFERENCES "person"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ownership" ADD CONSTRAINT "ownership_phoneId_fkey" FOREIGN KEY ("phoneId") REFERENCES "phone"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ownership" ADD CONSTRAINT "ownership_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "vehicle"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ownership" ADD CONSTRAINT "ownership_bankAccountId_fkey" FOREIGN KEY ("bankAccountId") REFERENCES "bank_account"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ownership" ADD CONSTRAINT "ownership_sourceEvidenceId_fkey" FOREIGN KEY ("sourceEvidenceId") REFERENCES "evidence_file"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "physical_proximity" ADD CONSTRAINT "physical_proximity_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "location"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "physical_proximity" ADD CONSTRAINT "physical_proximity_sourceEvidenceId_fkey" FOREIGN KEY ("sourceEvidenceId") REFERENCES "evidence_file"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evidence_file" ADD CONSTRAINT "evidence_file_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "case"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "entity_resolution_candidate" ADD CONSTRAINT "entity_resolution_candidate_candidatePersonId_fkey" FOREIGN KEY ("candidatePersonId") REFERENCES "person"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "entity_resolution_candidate" ADD CONSTRAINT "entity_resolution_candidate_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "face_embedding" ADD CONSTRAINT "face_embedding_evidenceFileId_fkey" FOREIGN KEY ("evidenceFileId") REFERENCES "evidence_file"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "face_embedding" ADD CONSTRAINT "face_embedding_personId_fkey" FOREIGN KEY ("personId") REFERENCES "person"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "case_narrative_embedding" ADD CONSTRAINT "case_narrative_embedding_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "case"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "case_narrative_embedding" ADD CONSTRAINT "case_narrative_embedding_evidenceFileId_fkey" FOREIGN KEY ("evidenceFileId") REFERENCES "evidence_file"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "warrant_access" ADD CONSTRAINT "warrant_access_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "case"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "warrant_access" ADD CONSTRAINT "warrant_access_grantedToId_fkey" FOREIGN KEY ("grantedToId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "case_export" ADD CONSTRAINT "case_export_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "case"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "case_export" ADD CONSTRAINT "case_export_exportedById_fkey" FOREIGN KEY ("exportedById") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
