/*
  Warnings:

  - Added the required column `previousHash` to the `ledger_anchor` table without a default value. This is not possible if the table is not empty.
  - Added the required column `previousHash` to the `warrant_access` table without a default value. This is not possible if the table is not empty.

*/
-- AlterEnum
ALTER TYPE "AuditAction" ADD VALUE 'GRAPH_WRITE';

-- AlterTable
ALTER TABLE "ledger_anchor" ADD COLUMN     "previousHash" TEXT NOT NULL;

-- AlterTable
ALTER TABLE "warrant_access" ADD COLUMN     "previousHash" TEXT NOT NULL;
