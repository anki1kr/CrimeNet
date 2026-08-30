/*
  Warnings:

  - You are about to drop the column `password` on the `User` table. All the data in the column will be lost.
  - Added the required column `name` to the `User` table without a default value. This is not possible if the table is not empty.
  - Added the required column `passwordHash` to the `User` table without a default value. This is not possible if the table is not empty.
  - Added the required column `role` to the `User` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "Role" AS ENUM ('INSPECTOR', 'ADMIN', 'AUDIT_LOGGER');

-- CreateEnum
CREATE TYPE "UserStatus" AS ENUM ('FORCE_PASSWORD_CHANGE', 'ACTIVE', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "CaseStatus" AS ENUM ('ACTIVE', 'PENDING', 'SOLVED', 'CLOSED');

-- CreateEnum
CREATE TYPE "FirStatus" AS ENUM ('REGISTERED', 'UNDER_INVESTIGATION', 'CHARGE_SHEET_FILED', 'QUASHED');

-- CreateEnum
CREATE TYPE "SuspectStatus" AS ENUM ('UNKNOWN', 'UNDER_INVESTIGATION', 'CLEARED', 'ARRESTED', 'ABSCONDING', 'CHARGED', 'UNDER_TRIAL', 'CONVICTED', 'ACQUITTED');

-- CreateEnum
CREATE TYPE "EvidenceType" AS ENUM ('PHYSICAL', 'DIGITAL', 'DOCUMENTARY', 'BIOLOGICAL', 'TESTIMONIAL');

-- CreateEnum
CREATE TYPE "EvidenceStatus" AS ENUM ('LOGGED', 'IN_LAB_ANALYSIS', 'IN_TRANSIT', 'SECURED_IN_LOCKER', 'COURT_RELEASED');

-- CreateEnum
CREATE TYPE "Gender" AS ENUM ('MALE', 'FEMALE', 'OTHER');

-- CreateEnum
CREATE TYPE "EvidenceFileType" AS ENUM ('AUDIO', 'IMAGE', 'DOCUMENT', 'VIDEO', 'CSV');

-- CreateEnum
CREATE TYPE "IdentitySource" AS ENUM ('MANUAL', 'FIR_INFERRED', 'FACE_MATCH_CONFIRMED');

-- CreateEnum
CREATE TYPE "ResolutionMatchType" AS ENUM ('FUZZY', 'PHONETIC', 'FACE', 'MANUAL');

-- CreateEnum
CREATE TYPE "ResolutionStatus" AS ENUM ('PENDING', 'CONFIRMED', 'REJECTED');

-- CreateEnum
CREATE TYPE "RiskBand" AS ENUM ('GREEN', 'AMBER', 'RED');

-- CreateEnum
CREATE TYPE "CaseEntityRole" AS ENUM ('SUSPECT', 'VICTIM', 'WITNESS', 'ASSOCIATE', 'VEHICLE_OWNER');

-- CreateEnum
CREATE TYPE "AuditAction" AS ENUM ('CREATE', 'UPDATE', 'DELETE', 'READ_SENSITIVE', 'EXPORT', 'FACE_MATCH_QUERY', 'ENTITY_RESOLUTION_CONFIRM', 'SUSPECT_STATUS_CHANGE', 'LOGIN');

-- AlterTable
ALTER TABLE "User" DROP COLUMN "password",
ADD COLUMN     "name" TEXT NOT NULL,
ADD COLUMN     "passwordHash" TEXT NOT NULL,
ADD COLUMN     "policeStationId" TEXT,
ADD COLUMN     "role" "Role" NOT NULL,
ADD COLUMN     "status" "UserStatus" NOT NULL DEFAULT 'FORCE_PASSWORD_CHANGE',
ALTER COLUMN "updatedAt" DROP NOT NULL;

-- CreateTable
CREATE TABLE "PoliceStation" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "district" TEXT,

    CONSTRAINT "PoliceStation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Case" (
    "id" TEXT NOT NULL,
    "policeStationId" TEXT NOT NULL,
    "locationId" TEXT,
    "caseStatus" "CaseStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3),

    CONSTRAINT "Case_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FIR" (
    "id" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "firNumber" TEXT NOT NULL,
    "firDocumentNumber" TEXT,
    "firDocumentR2Key" TEXT,
    "status" "FirStatus" NOT NULL DEFAULT 'REGISTERED',
    "description" TEXT,
    "filedById" TEXT NOT NULL,
    "registeredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FIR_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Suspect" (
    "id" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "personId" TEXT,
    "name" TEXT NOT NULL,
    "gender" "Gender",
    "dob" TIMESTAMP(3),
    "nationalIdNumber" TEXT,
    "status" "SuspectStatus" NOT NULL DEFAULT 'UNDER_INVESTIGATION',
    "arrestDate" TIMESTAMP(3),
    "contactInfo" TEXT,
    "photoR2Key" TEXT,
    "criminalRecordNumber" TEXT,
    "convictedById" TEXT,
    "convictedAt" TIMESTAMP(3),
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3),

    CONSTRAINT "Suspect_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Evidence" (
    "id" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "suspectId" TEXT,
    "type" "EvidenceType" NOT NULL,
    "status" "EvidenceStatus" NOT NULL DEFAULT 'LOGGED',
    "description" TEXT,
    "collectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "loggedById" TEXT NOT NULL,

    CONSTRAINT "Evidence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EvidenceFile" (
    "id" TEXT NOT NULL,
    "evidenceId" TEXT NOT NULL,
    "fileType" "EvidenceFileType" NOT NULL,
    "r2Key" TEXT NOT NULL,
    "mimeType" TEXT,
    "originalFileName" TEXT,
    "sizeBytes" BIGINT,
    "uploadedById" TEXT NOT NULL,
    "uploadedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EvidenceFile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OcrResult" (
    "id" TEXT NOT NULL,
    "evidenceFileId" TEXT NOT NULL,
    "extractedText" TEXT,
    "confidence" DOUBLE PRECISION,
    "language" TEXT,
    "processedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OcrResult_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AudioTranscript" (
    "id" TEXT NOT NULL,
    "evidenceFileId" TEXT NOT NULL,
    "transcriptText" TEXT,
    "language" TEXT,
    "durationSeconds" INTEGER,
    "confidence" DOUBLE PRECISION,
    "processedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AudioTranscript_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Person" (
    "id" TEXT NOT NULL,
    "canonicalName" TEXT NOT NULL,
    "gender" "Gender",
    "dob" TIMESTAMP(3),
    "nationalIdNumber" TEXT,
    "photoR2Key" TEXT,
    "identitySource" "IdentitySource" NOT NULL DEFAULT 'MANUAL',
    "nameConfidence" DOUBLE PRECISION,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Person_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PersonAlias" (
    "id" TEXT NOT NULL,
    "personId" TEXT NOT NULL,
    "alias" TEXT NOT NULL,
    "source" TEXT,

    CONSTRAINT "PersonAlias_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Phone" (
    "id" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "personId" TEXT,
    "carrier" TEXT,
    "verifiedAt" TIMESTAMP(3),

    CONSTRAINT "Phone_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Vehicle" (
    "id" TEXT NOT NULL,
    "plateNumber" TEXT NOT NULL,
    "personId" TEXT,
    "type" TEXT,
    "color" TEXT,

    CONSTRAINT "Vehicle_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Location" (
    "id" TEXT NOT NULL,
    "name" TEXT,
    "lat" DOUBLE PRECISION NOT NULL,
    "lng" DOUBLE PRECISION NOT NULL,
    "address" TEXT,
    "policeStationId" TEXT,

    CONSTRAINT "Location_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BankAccount" (
    "id" TEXT NOT NULL,
    "accountNumberEncrypted" TEXT NOT NULL,
    "bankName" TEXT NOT NULL,
    "ifsc" TEXT,
    "personId" TEXT,

    CONSTRAINT "BankAccount_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CaseEntityLink" (
    "id" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "personId" TEXT NOT NULL,
    "role" "CaseEntityRole" NOT NULL,
    "addedById" TEXT NOT NULL,
    "addedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CaseEntityLink_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FaceEmbedding" (
    "id" TEXT NOT NULL,
    "personId" TEXT,
    "suspectId" TEXT,
    "evidenceFileId" TEXT,
    "policeStationId" TEXT,
    "sourceImageR2Key" TEXT NOT NULL,
    "sourceType" TEXT,
    "detectorConfidence" DOUBLE PRECISION NOT NULL,
    "matchConfidence" DOUBLE PRECISION,
    "status" "ResolutionStatus" NOT NULL DEFAULT 'PENDING',
    "confirmedById" TEXT,
    "confirmedAt" TIMESTAMP(3),
    "pineconeSyncedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FaceEmbedding_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EntityResolutionCandidate" (
    "id" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "sourceSuspectId" TEXT,
    "sourceMentionText" TEXT NOT NULL,
    "candidatePersonId" TEXT NOT NULL,
    "matchType" "ResolutionMatchType" NOT NULL,
    "confidenceScore" DOUBLE PRECISION NOT NULL,
    "status" "ResolutionStatus" NOT NULL DEFAULT 'PENDING',
    "confirmedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EntityResolutionCandidate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CrimeZoneScore" (
    "id" TEXT NOT NULL,
    "h3Index" TEXT NOT NULL,
    "riskScore" DOUBLE PRECISION NOT NULL,
    "band" "RiskBand" NOT NULL,
    "offenseType" TEXT,
    "policeStationId" TEXT NOT NULL,
    "computedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CrimeZoneScore_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CaseNarrativeEmbedding" (
    "id" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "sourceText" TEXT NOT NULL,
    "pineconeSyncedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CaseNarrativeEmbedding_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "action" "AuditAction" NOT NULL,
    "resourceType" TEXT NOT NULL,
    "resourceId" TEXT NOT NULL,
    "metadata" JSONB,
    "ipAddress" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Case_policeStationId_idx" ON "Case"("policeStationId");

-- CreateIndex
CREATE INDEX "Case_locationId_idx" ON "Case"("locationId");

-- CreateIndex
CREATE UNIQUE INDEX "FIR_firNumber_key" ON "FIR"("firNumber");

-- CreateIndex
CREATE INDEX "FIR_caseId_idx" ON "FIR"("caseId");

-- CreateIndex
CREATE INDEX "FIR_filedById_idx" ON "FIR"("filedById");

-- CreateIndex
CREATE UNIQUE INDEX "Suspect_criminalRecordNumber_key" ON "Suspect"("criminalRecordNumber");

-- CreateIndex
CREATE INDEX "Suspect_caseId_idx" ON "Suspect"("caseId");

-- CreateIndex
CREATE INDEX "Suspect_personId_idx" ON "Suspect"("personId");

-- CreateIndex
CREATE INDEX "Suspect_convictedById_idx" ON "Suspect"("convictedById");

-- CreateIndex
CREATE INDEX "Evidence_caseId_idx" ON "Evidence"("caseId");

-- CreateIndex
CREATE INDEX "Evidence_suspectId_idx" ON "Evidence"("suspectId");

-- CreateIndex
CREATE INDEX "Evidence_loggedById_idx" ON "Evidence"("loggedById");

-- CreateIndex
CREATE INDEX "EvidenceFile_evidenceId_idx" ON "EvidenceFile"("evidenceId");

-- CreateIndex
CREATE INDEX "EvidenceFile_uploadedById_idx" ON "EvidenceFile"("uploadedById");

-- CreateIndex
CREATE UNIQUE INDEX "OcrResult_evidenceFileId_key" ON "OcrResult"("evidenceFileId");

-- CreateIndex
CREATE UNIQUE INDEX "AudioTranscript_evidenceFileId_key" ON "AudioTranscript"("evidenceFileId");

-- CreateIndex
CREATE INDEX "Person_createdById_idx" ON "Person"("createdById");

-- CreateIndex
CREATE INDEX "PersonAlias_personId_idx" ON "PersonAlias"("personId");

-- CreateIndex
CREATE INDEX "Phone_number_idx" ON "Phone"("number");

-- CreateIndex
CREATE INDEX "Phone_personId_idx" ON "Phone"("personId");

-- CreateIndex
CREATE INDEX "Vehicle_plateNumber_idx" ON "Vehicle"("plateNumber");

-- CreateIndex
CREATE INDEX "Vehicle_personId_idx" ON "Vehicle"("personId");

-- CreateIndex
CREATE INDEX "Location_policeStationId_idx" ON "Location"("policeStationId");

-- CreateIndex
CREATE INDEX "BankAccount_personId_idx" ON "BankAccount"("personId");

-- CreateIndex
CREATE INDEX "CaseEntityLink_caseId_idx" ON "CaseEntityLink"("caseId");

-- CreateIndex
CREATE INDEX "CaseEntityLink_personId_idx" ON "CaseEntityLink"("personId");

-- CreateIndex
CREATE INDEX "CaseEntityLink_addedById_idx" ON "CaseEntityLink"("addedById");

-- CreateIndex
CREATE INDEX "FaceEmbedding_personId_idx" ON "FaceEmbedding"("personId");

-- CreateIndex
CREATE INDEX "FaceEmbedding_suspectId_idx" ON "FaceEmbedding"("suspectId");

-- CreateIndex
CREATE INDEX "FaceEmbedding_evidenceFileId_idx" ON "FaceEmbedding"("evidenceFileId");

-- CreateIndex
CREATE INDEX "FaceEmbedding_policeStationId_idx" ON "FaceEmbedding"("policeStationId");

-- CreateIndex
CREATE INDEX "FaceEmbedding_confirmedById_idx" ON "FaceEmbedding"("confirmedById");

-- CreateIndex
CREATE INDEX "EntityResolutionCandidate_caseId_idx" ON "EntityResolutionCandidate"("caseId");

-- CreateIndex
CREATE INDEX "EntityResolutionCandidate_sourceSuspectId_idx" ON "EntityResolutionCandidate"("sourceSuspectId");

-- CreateIndex
CREATE INDEX "EntityResolutionCandidate_candidatePersonId_idx" ON "EntityResolutionCandidate"("candidatePersonId");

-- CreateIndex
CREATE INDEX "EntityResolutionCandidate_confirmedById_idx" ON "EntityResolutionCandidate"("confirmedById");

-- CreateIndex
CREATE INDEX "CrimeZoneScore_h3Index_idx" ON "CrimeZoneScore"("h3Index");

-- CreateIndex
CREATE INDEX "CrimeZoneScore_policeStationId_idx" ON "CrimeZoneScore"("policeStationId");

-- CreateIndex
CREATE INDEX "CaseNarrativeEmbedding_caseId_idx" ON "CaseNarrativeEmbedding"("caseId");

-- CreateIndex
CREATE INDEX "AuditLog_userId_createdAt_idx" ON "AuditLog"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "AuditLog_action_idx" ON "AuditLog"("action");

-- CreateIndex
CREATE INDEX "User_policeStationId_idx" ON "User"("policeStationId");

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_policeStationId_fkey" FOREIGN KEY ("policeStationId") REFERENCES "PoliceStation"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Case" ADD CONSTRAINT "Case_policeStationId_fkey" FOREIGN KEY ("policeStationId") REFERENCES "PoliceStation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Case" ADD CONSTRAINT "Case_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "Location"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FIR" ADD CONSTRAINT "FIR_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "Case"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FIR" ADD CONSTRAINT "FIR_filedById_fkey" FOREIGN KEY ("filedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Suspect" ADD CONSTRAINT "Suspect_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "Case"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Suspect" ADD CONSTRAINT "Suspect_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Suspect" ADD CONSTRAINT "Suspect_convictedById_fkey" FOREIGN KEY ("convictedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Evidence" ADD CONSTRAINT "Evidence_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "Case"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Evidence" ADD CONSTRAINT "Evidence_suspectId_fkey" FOREIGN KEY ("suspectId") REFERENCES "Suspect"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Evidence" ADD CONSTRAINT "Evidence_loggedById_fkey" FOREIGN KEY ("loggedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EvidenceFile" ADD CONSTRAINT "EvidenceFile_evidenceId_fkey" FOREIGN KEY ("evidenceId") REFERENCES "Evidence"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EvidenceFile" ADD CONSTRAINT "EvidenceFile_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OcrResult" ADD CONSTRAINT "OcrResult_evidenceFileId_fkey" FOREIGN KEY ("evidenceFileId") REFERENCES "EvidenceFile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AudioTranscript" ADD CONSTRAINT "AudioTranscript_evidenceFileId_fkey" FOREIGN KEY ("evidenceFileId") REFERENCES "EvidenceFile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Person" ADD CONSTRAINT "Person_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PersonAlias" ADD CONSTRAINT "PersonAlias_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Phone" ADD CONSTRAINT "Phone_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Vehicle" ADD CONSTRAINT "Vehicle_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Location" ADD CONSTRAINT "Location_policeStationId_fkey" FOREIGN KEY ("policeStationId") REFERENCES "PoliceStation"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BankAccount" ADD CONSTRAINT "BankAccount_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CaseEntityLink" ADD CONSTRAINT "CaseEntityLink_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "Case"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CaseEntityLink" ADD CONSTRAINT "CaseEntityLink_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CaseEntityLink" ADD CONSTRAINT "CaseEntityLink_addedById_fkey" FOREIGN KEY ("addedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FaceEmbedding" ADD CONSTRAINT "FaceEmbedding_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FaceEmbedding" ADD CONSTRAINT "FaceEmbedding_suspectId_fkey" FOREIGN KEY ("suspectId") REFERENCES "Suspect"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FaceEmbedding" ADD CONSTRAINT "FaceEmbedding_evidenceFileId_fkey" FOREIGN KEY ("evidenceFileId") REFERENCES "EvidenceFile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FaceEmbedding" ADD CONSTRAINT "FaceEmbedding_policeStationId_fkey" FOREIGN KEY ("policeStationId") REFERENCES "PoliceStation"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FaceEmbedding" ADD CONSTRAINT "FaceEmbedding_confirmedById_fkey" FOREIGN KEY ("confirmedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EntityResolutionCandidate" ADD CONSTRAINT "EntityResolutionCandidate_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "Case"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EntityResolutionCandidate" ADD CONSTRAINT "EntityResolutionCandidate_sourceSuspectId_fkey" FOREIGN KEY ("sourceSuspectId") REFERENCES "Suspect"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EntityResolutionCandidate" ADD CONSTRAINT "EntityResolutionCandidate_candidatePersonId_fkey" FOREIGN KEY ("candidatePersonId") REFERENCES "Person"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EntityResolutionCandidate" ADD CONSTRAINT "EntityResolutionCandidate_confirmedById_fkey" FOREIGN KEY ("confirmedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CrimeZoneScore" ADD CONSTRAINT "CrimeZoneScore_policeStationId_fkey" FOREIGN KEY ("policeStationId") REFERENCES "PoliceStation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CaseNarrativeEmbedding" ADD CONSTRAINT "CaseNarrativeEmbedding_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "Case"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
