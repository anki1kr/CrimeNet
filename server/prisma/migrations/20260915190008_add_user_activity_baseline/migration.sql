-- CreateTable
CREATE TABLE "user_activity_baseline" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "actionType" "AuditAction" NOT NULL,
    "rollingMean" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "rollingStdDev" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "m2" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "sampleCount" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_activity_baseline_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "user_activity_baseline_userId_idx" ON "user_activity_baseline"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "user_activity_baseline_userId_actionType_key" ON "user_activity_baseline"("userId", "actionType");

-- AddForeignKey
ALTER TABLE "user_activity_baseline" ADD CONSTRAINT "user_activity_baseline_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
