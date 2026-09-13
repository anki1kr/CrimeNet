-- AlterTable
ALTER TABLE "case_narrative_embedding" ADD COLUMN     "extractedEntities" JSONB;

-- AlterTable
ALTER TABLE "entity_resolution_candidate" ADD COLUMN     "sourcePersonId" TEXT;

-- CreateIndex
CREATE INDEX "entity_resolution_candidate_sourcePersonId_idx" ON "entity_resolution_candidate"("sourcePersonId");

-- AddForeignKey
ALTER TABLE "entity_resolution_candidate" ADD CONSTRAINT "entity_resolution_candidate_sourcePersonId_fkey" FOREIGN KEY ("sourcePersonId") REFERENCES "person"("id") ON DELETE SET NULL ON UPDATE CASCADE;
