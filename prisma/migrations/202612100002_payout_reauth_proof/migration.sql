-- Add single-use payout re-authentication proof fields on Merchant
ALTER TABLE "Merchant" ADD COLUMN "payoutReauthProofHash" TEXT;
ALTER TABLE "Merchant" ADD COLUMN "payoutReauthExpiresAt" TIMESTAMP(3);
