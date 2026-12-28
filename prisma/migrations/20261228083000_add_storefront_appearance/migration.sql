-- AlterTable
ALTER TABLE "BusinessProfile"
ADD COLUMN IF NOT EXISTS "brandColor" TEXT,
ADD COLUMN IF NOT EXISTS "bannerImageUrl" TEXT;
