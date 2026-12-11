-- AlterTable
ALTER TABLE "CustomCheckoutLink" ADD COLUMN "idempotencyKey" TEXT;

-- AlterTable
ALTER TABLE "DebtRecord" ADD COLUMN "idempotencyKey" TEXT;

-- AlterTable
ALTER TABLE "DebtPayment" ADD COLUMN "idempotencyKey" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "CustomCheckoutLink_merchantId_idempotencyKey_key" ON "CustomCheckoutLink"("merchantId", "idempotencyKey");

-- CreateIndex
CREATE UNIQUE INDEX "DebtRecord_merchantId_idempotencyKey_key" ON "DebtRecord"("merchantId", "idempotencyKey");

-- CreateIndex
CREATE UNIQUE INDEX "DebtPayment_debtId_idempotencyKey_key" ON "DebtPayment"("debtId", "idempotencyKey");
