-- AlterTable
ALTER TABLE "BusinessProfile"
ADD COLUMN IF NOT EXISTS "showOpenStatus" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS "dispatchNote" TEXT;
