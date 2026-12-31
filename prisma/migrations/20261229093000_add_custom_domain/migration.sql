-- AlterTable
ALTER TABLE "BusinessProfile"
ADD COLUMN "customDomain" TEXT,
ADD COLUMN "customDomainVerified" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE UNIQUE INDEX "BusinessProfile_customDomain_key" ON "BusinessProfile"("customDomain");
