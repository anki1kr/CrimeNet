-- P22: Money-trail, BSA Export Package, Sensitive Subject Protection, Offence Catalogue
-- Manual migration for schema additions only (not full-schema diff)

-- ============================================================
-- Feature D: Offence Catalogue
-- ============================================================
CREATE TYPE "OffenceAct" AS ENUM ('BNS', 'BNSS', 'IPC', 'SPECIAL');

CREATE TABLE "offence_section" (
    "id"              TEXT NOT NULL,
    "code"            TEXT NOT NULL,
    "act"             "OffenceAct" NOT NULL,
    "title"           TEXT NOT NULL,
    "ipcEquivalent"   TEXT,
    "category"        TEXT,
    "isSexualOffence" BOOLEAN NOT NULL DEFAULT false,
    "isHeinous"       BOOLEAN NOT NULL DEFAULT false,
    "severityWeight"  DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    "isActive"        BOOLEAN NOT NULL DEFAULT true,
    "createdAt"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt"       TIMESTAMP(3) NOT NULL,

    CONSTRAINT "offence_section_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "offence_section_code_key" ON "offence_section"("code");
CREATE INDEX "offence_section_act_idx"              ON "offence_section"("act");
CREATE INDEX "offence_section_isSexualOffence_idx"  ON "offence_section"("isSexualOffence");

CREATE TABLE "offence_section_on_case" (
    "caseId"           TEXT NOT NULL,
    "offenceSectionId" TEXT NOT NULL,
    "addedAt"          TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "addedById"        TEXT,

    CONSTRAINT "offence_section_on_case_pkey" PRIMARY KEY ("caseId", "offenceSectionId")
);

-- Add optional FK on Case for primary section
ALTER TABLE "case" ADD COLUMN "offenceSectionId" TEXT;

ALTER TABLE "offence_section_on_case"
    ADD CONSTRAINT "offence_section_on_case_caseId_fkey"
    FOREIGN KEY ("caseId") REFERENCES "case"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "offence_section_on_case"
    ADD CONSTRAINT "offence_section_on_case_offenceSectionId_fkey"
    FOREIGN KEY ("offenceSectionId") REFERENCES "offence_section"("id") ON UPDATE CASCADE;

ALTER TABLE "case"
    ADD CONSTRAINT "case_offenceSectionId_fkey"
    FOREIGN KEY ("offenceSectionId") REFERENCES "offence_section"("id") ON UPDATE CASCADE ON DELETE SET NULL;

-- ============================================================
-- Feature C: Sensitive Subject Protection
-- ============================================================
CREATE TYPE "PersonSensitivity" AS ENUM ('NONE', 'VICTIM_SEXUAL_OFFENCE', 'CHILD_IN_CONFLICT', 'CHILD_VICTIM_WITNESS');

-- Add isMinor to person
ALTER TABLE "person" ADD COLUMN "isMinor" BOOLEAN NOT NULL DEFAULT false;

-- Add sensitivity to person_case
ALTER TABLE "person_case" ADD COLUMN "sensitivity" "PersonSensitivity" NOT NULL DEFAULT 'NONE';
CREATE INDEX "person_case_sensitivity_idx" ON "person_case"("sensitivity");

-- PersonUnmaskLog
CREATE TABLE "person_unmask_log" (
    "id"             TEXT NOT NULL,
    "personCaseId"   TEXT NOT NULL,
    "unmaskedById"   TEXT NOT NULL,
    "unmaskReason"   TEXT NOT NULL,
    "authorisation"  TEXT,
    "createdAt"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "person_unmask_log_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "person_unmask_log_personCaseId_idx" ON "person_unmask_log"("personCaseId");

ALTER TABLE "person_unmask_log"
    ADD CONSTRAINT "person_unmask_log_personCaseId_fkey"
    FOREIGN KEY ("personCaseId") REFERENCES "person_case"("id") ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE "person_unmask_log"
    ADD CONSTRAINT "person_unmask_log_unmaskedById_fkey"
    FOREIGN KEY ("unmaskedById") REFERENCES "user"("id") ON UPDATE CASCADE;

-- ============================================================
-- Feature B: BSA Export Package — extend case_export
-- ============================================================
ALTER TABLE "case_export"
    ADD COLUMN "status"                TEXT NOT NULL DEFAULT 'PENDING',
    ADD COLUMN "storageKey"            TEXT,
    ADD COLUMN "manifestHash"          TEXT,
    ADD COLUMN "ed25519Signature"      TEXT,
    ADD COLUMN "signingKeyFingerprint" TEXT,
    ADD COLUMN "ledgerAnchorId"        TEXT,
    ADD COLUMN "errorMessage"          TEXT,
    ADD COLUMN "completedAt"           TIMESTAMP(3);

-- ============================================================
-- Audit Action additions
-- ============================================================
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'UNMASK_PERSON';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'MONEY_TRAIL_QUERY';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'OFFENCE_LINK';
