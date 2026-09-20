-- CreateEnum
CREATE TYPE "CaseAssignmentRole" AS ENUM ('OWNER', 'CO_INVESTIGATOR', 'VIEWER');

-- CreateEnum
CREATE TYPE "CaseClassification" AS ENUM ('ROUTINE', 'SENSITIVE', 'RESTRICTED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each adding one value to
-- the enum.


ALTER TYPE "AuditAction" ADD VALUE 'BREAK_GLASS';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each adding one value to
-- the enum.


ALTER TYPE "Role" ADD VALUE 'SUPERVISOR';
ALTER TYPE "Role" ADD VALUE 'ANALYST';
ALTER TYPE "Role" ADD VALUE 'FORENSIC_EXPERT';

-- AlterTable
ALTER TABLE "case" ADD COLUMN     "classification" "CaseClassification" NOT NULL DEFAULT 'ROUTINE',
ADD COLUMN     "legalHold" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "case_assignment" (
    "id" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "role" "CaseAssignmentRole" NOT NULL,
    "grantedById" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "case_assignment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "break_glass_grant" (
    "id" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "notifiedSupervisorId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "break_glass_grant_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "case_assignment_userId_idx" ON "case_assignment"("userId");

-- CreateIndex
CREATE INDEX "case_assignment_caseId_idx" ON "case_assignment"("caseId");

-- CreateIndex
CREATE UNIQUE INDEX "case_assignment_caseId_userId_key" ON "case_assignment"("caseId", "userId");

-- CreateIndex
CREATE INDEX "break_glass_grant_userId_idx" ON "break_glass_grant"("userId");

-- CreateIndex
CREATE INDEX "break_glass_grant_caseId_idx" ON "break_glass_grant"("caseId");

-- AddForeignKey
ALTER TABLE "case_assignment" ADD CONSTRAINT "case_assignment_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "case"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "case_assignment" ADD CONSTRAINT "case_assignment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "case_assignment" ADD CONSTRAINT "case_assignment_grantedById_fkey" FOREIGN KEY ("grantedById") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "break_glass_grant" ADD CONSTRAINT "break_glass_grant_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "case"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "break_glass_grant" ADD CONSTRAINT "break_glass_grant_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "break_glass_grant" ADD CONSTRAINT "break_glass_grant_notifiedSupervisorId_fkey" FOREIGN KEY ("notifiedSupervisorId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
