-- Add manual billing fields on Merchant (14-day default trial)
ALTER TABLE "Merchant" ADD COLUMN "plan" TEXT NOT NULL DEFAULT 'TRIAL';
ALTER TABLE "Merchant" ADD COLUMN "trialEndsAt" TIMESTAMP(3) NOT NULL DEFAULT (NOW() + interval '14 days');
ALTER TABLE "Merchant" ADD COLUMN "paidUntil" TIMESTAMP(3);
