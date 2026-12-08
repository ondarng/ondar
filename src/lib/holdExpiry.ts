import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";

export interface ReleaseHoldsResult { releasedOrdersCount: number; releasedItemsCount: number; orderIds: string[]; }

async function releaseProductHold(tx: Prisma.TransactionClient, merchantId: string, productId: string, quantity: number, referenceId: string, variantId?: string | null) {
  const product = await tx.product.findFirst({ where: { id: productId, merchantId } });
  if (!product || !product.trackStock) return 0;
  if (product.stockReserved < quantity) throw new Error("Stock reservation is inconsistent; refusing to release.");
  await tx.product.update({ where: { id: product.id }, data: { stockReserved: { decrement: quantity } } });
  if (variantId) {
    await tx.productVariant.updateMany({
      where: { id: variantId, productId: product.id, stockReserved: { gte: quantity } },
      data: { stockReserved: { decrement: quantity } },
    });
  }
  await tx.stockAudit.create({ data: { productId, changeQty: quantity, beforeAvailable: product.stockOnHand - product.stockReserved, afterAvailable: product.stockOnHand - (product.stockReserved - quantity), beforeOnHand: product.stockOnHand, afterOnHand: product.stockOnHand, beforeReserved: product.stockReserved, afterReserved: product.stockReserved - quantity, reason: "RELEASE_HOLD", referenceId, note: "Expired hold released.", actor: "hold-expiry" } });
  return quantity;
}

export async function releaseExpiredHolds(): Promise<ReleaseHoldsResult> {
  if (!prisma.order?.findMany || !prisma.customCheckoutLink?.findMany) {
    return { releasedOrdersCount: 0, releasedItemsCount: 0, orderIds: [] };
  }
  const now = new Date();
  const candidates = await prisma.order.findMany({
    where: {
      orderStatus: { in: ["AWAITING_PAYMENT", "PAYMENT_SENT"] },
      holdExpiresAt: { lt: now },
    },
    select: { id: true, orderStatus: true },
  });
  const orderIds: string[] = [];
  let releasedItemsCount = 0;
  for (const candidate of candidates) {
    try {
      const result = await prisma.$transaction(async (tx) => {
        const claimed = await tx.order.updateMany({
          where: {
            id: candidate.id,
            orderStatus: { in: ["AWAITING_PAYMENT", "PAYMENT_SENT"] },
            paymentStatus: "AWAITING_PAYMENT",
            holdExpiresAt: { lt: now },
          },
          data: { orderStatus: "CANCELLED" },
        });
        if (!claimed.count) return { released: 0, processed: false };
        const order = await tx.order.findUniqueOrThrow({ where: { id: candidate.id }, include: { lines: true } });
        let released = 0;
        for (const line of order.lines) released += await releaseProductHold(tx, order.merchantId, line.productId, line.quantity, order.id, (line as any).variantId);
        if (order.promoCode) {
          await tx.promoCode.updateMany({
            where: { merchantId: order.merchantId, code: order.promoCode, usedCount: { gt: 0 } },
            data: { usedCount: { decrement: 1 } },
          });
        }
        await tx.orderEvent.create({
          data: {
            orderId: order.id,
            fromStatus: candidate.orderStatus,
            toStatus: "CANCELLED",
            actor: "system",
            note: "Stock hold expired and was released.",
          },
        });
        return { released, processed: true };
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
      if (result.processed) { orderIds.push(candidate.id); releasedItemsCount += result.released; }
    } catch (err) {
      console.error(`Failed to release expired hold for order ${candidate.id}:`, err);
    }
  }

  // Custom checkout holds are not orders yet. Claim the link first so this
  // loop is idempotent, then release only its successfully claimed stock.
  const links = await prisma.customCheckoutLink.findMany({ where: { status: "ACTIVE", expiresAt: { lt: now } }, select: { id: true } });
  for (const candidate of links) {
    try {
      await prisma.$transaction(async (tx) => {
        const claimed = await tx.customCheckoutLink.updateMany({ where: { id: candidate.id, status: "ACTIVE", expiresAt: { lt: now } }, data: { status: "EXPIRED" } });
        if (!claimed.count) return;
        const link = await tx.customCheckoutLink.findUniqueOrThrow({ where: { id: candidate.id } });
        const items = Array.isArray(link.items) ? link.items : [];
        for (const item of items) {
          if (item && typeof item === "object" && typeof (item as any).productId === "string" && Number.isSafeInteger((item as any).quantity) && (item as any).quantity > 0) {
            releasedItemsCount += await releaseProductHold(tx, link.merchantId, (item as any).productId, (item as any).quantity, link.id);
          }
        }
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (err) {
      console.error(`Failed to release expired hold for custom link ${candidate.id}:`, err);
    }
  }
  return { releasedOrdersCount: orderIds.length, releasedItemsCount, orderIds };
}

let lastLazyRun = 0;
const LAZY_COOLDOWN_MS = 60_000; // Throttle to run at most once per minute

/**
 * Opportunistically checks and releases overdue stock holds in the background.
 * Safe to call from request handlers; does not block execution.
 */
export function triggerLazyHoldRelease(): void {
  const now = Date.now();
  if (now - lastLazyRun < LAZY_COOLDOWN_MS) {
    return;
  }
  lastLazyRun = now;
  // Fire and forget in the background
  releaseExpiredHolds().catch((err) => {
    console.warn("Opportunistic hold release warning:", err);
  });
}
