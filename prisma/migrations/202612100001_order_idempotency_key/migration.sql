-- Add optional client idempotencyKey on Order to prevent duplicate order creation
ALTER TABLE "Order" ADD COLUMN "idempotencyKey" TEXT;

-- Unique per merchant (PostgreSQL allows multiple NULL values)
CREATE UNIQUE INDEX "Order_merchantId_idempotencyKey_key" ON "Order"("merchantId", "idempotencyKey");
