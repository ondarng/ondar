-- AlterTable
ALTER TABLE "BusinessProfile"
ADD COLUMN IF NOT EXISTS "bannerOverlayEnabled" BOOLEAN NOT NULL DEFAULT true;
