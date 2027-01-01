import { PaymentStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { sendPushToMerchant } from "@/lib/pushNotifications";

export type MarkPaidResult = "paid" | "already_processed" | "mismatch" | "not_found";

/**
 * The sole stock-commit path for a verified payment. The conditional update
 * claims the unpaid order, so webhook retries and return-URL retries are safe.
 */
export async function markOrderPaid(
  orderId: string,
  reference: string,
  amountKobo: bigint,
  currency: string
): Promise<MarkPaidResult> {
  let pushPayload: {
    merchantId: string;
    orderId: string;
    orderNumber: number;
    totalKobo: bigint;
    customerName: string;
  } | null = null;

  const result: MarkPaidResult = await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: { lines: true },
    });
    if (!order) return "not_found";

    if (currency !== "NGN" || amountKobo !== order.totalKobo) {
      await tx.order.updateMany({
        where: { id: orderId, paymentStatus: PaymentStatus.AWAITING_PAYMENT },
        data: {
          flag: "PAYMENT_MISMATCH",
          flagDetails: `Expected ${order.totalKobo.toString()} NGN; received ${amountKobo.toString()} ${currency}.`,
        },
      });
      return "mismatch";
    }

    const nextStatus = order.deliveryType === "pickup" ? "READY_FOR_PICKUP" : "TO_FULFIL";
    let claimed = await tx.order.updateMany({
      where: {
        id: orderId,
        paymentStatus: PaymentStatus.AWAITING_PAYMENT,
        orderStatus: { in: ["AWAITING_PAYMENT", "PAYMENT_SENT"] },
      },
      data: {
        paymentStatus: PaymentStatus.PAID,
        orderStatus: nextStatus,
        paymentReference: reference,
        paymentRoute: "PAYSTACK",
        paymentConfirmedAt: new Date(),
        flag: null,
        flagDetails: null,
      },
    });
    let wasExpiredCancelled = false;
    if (claimed.count === 0) {
      // Handle late Paystack payment arriving after hold expiry cancelled the order
      if (order.paymentStatus === PaymentStatus.AWAITING_PAYMENT && order.orderStatus === "CANCELLED") {
        claimed = await tx.order.updateMany({
          where: {
            id: orderId,
            paymentStatus: PaymentStatus.AWAITING_PAYMENT,
            orderStatus: "CANCELLED",
          },
          data: {
            paymentStatus: PaymentStatus.PAID,
            orderStatus: nextStatus,
            paymentReference: reference,
            paymentRoute: "PAYSTACK",
            paymentConfirmedAt: new Date(),
          },
        });
        if (claimed.count === 0) return "already_processed";
        wasExpiredCancelled = true;
      } else {
        return "already_processed";
      }
    }

    let stockShortageAfterExpiry = false;
    for (const line of order.lines) {
      const product = await tx.product.findFirst({
        where: { id: line.productId, merchantId: order.merchantId },
      });
      if (!product || !product.trackStock) continue;
      const beforeAvailable = Math.max(0, product.stockOnHand - product.stockReserved);
      const afterOnHand = product.stockOnHand - line.quantity;
      const afterReserved = wasExpiredCancelled
        ? product.stockReserved
        : product.stockReserved - line.quantity;
      if (wasExpiredCancelled && beforeAvailable < line.quantity) {
        stockShortageAfterExpiry = true;
        continue;
      }
      if (afterOnHand < 0 || afterReserved < 0) {
        throw new Error("Order stock reservation is inconsistent; refusing to commit stock.");
      }
      await tx.product.update({
        where: { id: product.id },
        data: { stockOnHand: afterOnHand, stockReserved: afterReserved },
      });
      if ((line as any).variantId) {
        const variant = await tx.productVariant.findUnique({ where: { id: (line as any).variantId } });
        if (variant) {
          const vAfterOnHand = Math.max(0, variant.stockOnHand - line.quantity);
          const vAfterReserved = wasExpiredCancelled
            ? variant.stockReserved
            : Math.max(0, variant.stockReserved - line.quantity);
          await tx.productVariant.update({
            where: { id: variant.id },
            data: { stockOnHand: vAfterOnHand, stockReserved: vAfterReserved },
          });
        }
      }
      await tx.stockAudit.create({
        data: {
          productId: product.id,
          changeQty: -line.quantity,
          beforeAvailable,
          afterAvailable: afterOnHand - afterReserved,
          beforeOnHand: product.stockOnHand,
          afterOnHand,
          beforeReserved: product.stockReserved,
          afterReserved,
          reason: "COMMIT_SALE",
          referenceId: reference,
          note: wasExpiredCancelled
            ? "Late Paystack payment committed after hold expiry."
            : "Verified Paystack payment committed.",
          actor: "payment-service",
        },
      });
    }

    if (stockShortageAfterExpiry) {
      await tx.order.update({
        where: { id: orderId },
        data: {
          flag: "PAID_AFTER_HOLD_EXPIRY",
          flagDetails: "Payment succeeded after stock hold expired and item stock is no longer available. Please review or refund.",
        },
      });
    }

    const phone = order.customerPhone.replace(/[^0-9+]/g, "");
    if (phone) {
      await tx.customer.upsert({
        where: { merchantId_phone: { merchantId: order.merchantId, phone } },
        create: { merchantId: order.merchantId, phone, name: order.customerName, email: order.customerEmail, totalOrders: 1, totalSpentKobo: order.totalKobo },
        update: { name: order.customerName, email: order.customerEmail || undefined, totalOrders: { increment: 1 }, totalSpentKobo: { increment: order.totalKobo } },
      });
    }
    await tx.orderEvent.create({
      data: { orderId, fromStatus: order.orderStatus, toStatus: nextStatus, actor: "payment-service", note: `Verified payment ${reference}.` },
    });
    pushPayload = {
      merchantId: order.merchantId,
      orderId: order.id,
      orderNumber: order.orderNumber,
      totalKobo: order.totalKobo,
      customerName: order.customerName,
    };
    return "paid";
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

  if (result === "paid" && pushPayload) {
    const info = pushPayload as {
      merchantId: string;
      orderId: string;
      orderNumber: number;
      totalKobo: bigint;
      customerName: string;
    };
    await sendPushToMerchant(info.merchantId, {
      title: `Payment Confirmed — Order #${info.orderNumber}`,
      body: `${info.customerName} paid ₦${(Number(info.totalKobo) / 100).toLocaleString("en-NG")} via Paystack.`,
      url: "/orders",
      tag: `paid-${info.orderId}`,
    });
  }

  return result;
}
