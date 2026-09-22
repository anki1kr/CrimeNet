/*
  Warnings:

  - Added the required column `chunkIndex` to the `case_narrative_embedding` table without a default value. This is not possible if the table is not empty.
  - Added the required column `contentHash` to the `case_narrative_embedding` table without a default value. This is not possible if the table is not empty.
  - Added the required column `embeddingDim` to the `case_narrative_embedding` table without a default value. This is not possible if the table is not empty.
  - Added the required column `embeddingModel` to the `case_narrative_embedding` table without a default value. This is not possible if the table is not empty.
  - Added the required column `updatedAt` to the `case_narrative_embedding` table without a default value. This is not possible if the table is not empty.
  - Added the required column `updatedAt` to the `face_embedding` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "case_narrative_embedding" ADD COLUMN     "chunkIndex" INTEGER NOT NULL,
ADD COLUMN     "contentHash" TEXT NOT NULL,
ADD COLUMN     "embeddingDim" INTEGER NOT NULL,
ADD COLUMN     "embeddingModel" TEXT NOT NULL,
ADD COLUMN     "endOffset" INTEGER,
ADD COLUMN     "page" INTEGER,
ADD COLUMN     "sectionPath" TEXT,
ADD COLUMN     "startOffset" INTEGER,
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL;

-- AlterTable
ALTER TABLE "face_embedding" ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL;

-- CreateIndex
CREATE INDEX "case_narrative_embedding_evidenceFileId_idx" ON "case_narrative_embedding"("evidenceFileId");

-- CreateIndex
CREATE INDEX "case_narrative_embedding_pineconeSyncedAt_updatedAt_idx" ON "case_narrative_embedding"("pineconeSyncedAt", "updatedAt");

-- CreateIndex
CREATE INDEX "face_embedding_pineconeSyncedAt_updatedAt_idx" ON "face_embedding"("pineconeSyncedAt", "updatedAt");
