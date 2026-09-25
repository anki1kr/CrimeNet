CREATE TABLE "person_evidence_mention" (
  "id" TEXT NOT NULL,
  "personId" TEXT NOT NULL,
  "evidenceFileId" TEXT NOT NULL,
  "confidence" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "person_evidence_mention_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "person_evidence_mention_personId_idx" ON "person_evidence_mention"("personId");
CREATE INDEX "person_evidence_mention_evidenceFileId_idx" ON "person_evidence_mention"("evidenceFileId");
CREATE UNIQUE INDEX "person_evidence_mention_personId_evidenceFileId_key" ON "person_evidence_mention"("personId", "evidenceFileId");
ALTER TABLE "person_evidence_mention" ADD CONSTRAINT "person_evidence_mention_personId_fkey" FOREIGN KEY ("personId") REFERENCES "person"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "person_evidence_mention" ADD CONSTRAINT "person_evidence_mention_evidenceFileId_fkey" FOREIGN KEY ("evidenceFileId") REFERENCES "evidence_file"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
