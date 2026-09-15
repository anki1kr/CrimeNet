-- DropIndex
DROP INDEX "bank_account_accountNumber_key";

-- CreateIndex
CREATE UNIQUE INDEX "bank_account_accountNumber_ifsc_key" ON "bank_account"("accountNumber", "ifsc");

-- AlterTable
ALTER TABLE "bank_account" ALTER COLUMN "ifsc" SET NOT NULL;
