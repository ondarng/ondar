import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/apiError";
import { getCurrentMerchant } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { jsonSafe } from "@/lib/json";

function isWholePositiveQuantity(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

class OrderConflictError extends Error {}
class OrderValidationError extends Error {}

function canRunOrderAction(order: {
  orderStatus: string;
  paymentStatus: string;
  deliveryType: string;
}, action: unknown) {
  switch (action) {
    case "CONFIRM_PAYMENT":
      // Vendors can confirm payment whenever paymentStatus is AWAITING_PAYMENT
      // (including AWAITING_PAYMENT, PAYMENT_SENT, EXPIRED, TO_FULFIL, or CANCELLED holds)
      return order.paymentStatus === "AWAITING_PAYMENT";
    case "MARK_READY_FOR_PICKUP":
      return (
        ["PAID", "PARTIALLY_REFUNDED"].includes(order.paymentStatus) &&
        order.deliveryType === "pickup" &&
        (order.orderStatus === "TO_FULFIL" || order.orderStatus === "READY_FOR_PICKUP")
      );
    case "MARK_OUT_FOR_DELIVERY":
      return (
        ["PAID", "PARTIALLY_REFUNDED"].includes(order.paymentStatus) &&
        order.deliveryType !== "pickup" &&
        (order.orderStatus === "TO_FULFIL" || order.orderStatus === "OUT_FOR_DELIVERY")
      );
    case "MARK_COMPLETED":
      return (
        ["PAID", "PARTIALLY_REFUNDED"].includes(order.paymentStatus) &&
        (order.orderStatus === "OUT_FOR_DELIVERY" ||
          order.orderStatus === "READY_FOR_PICKUP" ||
          order.orderStatus === "COMPLETED")
      );
    case "RECORD_REFUND":
      return ["PAID", "PARTIALLY_REFUNDED"].includes(order.paymentStatus);
    case "CANCEL_ORDER":
      return !["CANCELLED", "COMPLETED"].includes(order.orderStatus);
    default:
      return true;
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const merchant = await getCurrentMerchant();
    if (!merchant) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const body = await req.json();
    const { action, note, cancelReason } = body;

    const order = await prisma.order.findUnique({
      where: { id },
      include: { lines: true },
    });

    if (!order || order.merchantId !== merchant.id) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    if (!canRunOrderAction(order, action)) {
      const reason =
        (action === "MARK_OUT_FOR_DELIVERY" || action === "MARK_READY_FOR_PICKUP" || action === "MARK_COMPLETED") &&
        order.paymentStatus === "AWAITING_PAYMENT"
          ? "Confirm payment before updating fulfilment status."
          : `Cannot ${String(action).toLowerCase().replaceAll("_", " ")} (current status: ${order.orderStatus.toLowerCase().replaceAll("_", " ")}, payment: ${order.paymentStatus.toLowerCase().replaceAll("_", " ")}).`;
      return NextResponse.json({ error: reason }, { status: 409 });
    }

    const now = new Date();

    if (action === "ADD_NOTE") {
      const updated = await prisma.order.update({
        where: { id },
        data: { privateNote: note || "" },
      });
      return NextResponse.json({ success: true, order: jsonSafe(updated) });
    }

    if (action === "EDIT_DELIVERY") {
      const { recipientName, recipientPhone, deliveryAddress, deliveryArea, deliveryInstructions } = body;
      const updated = await prisma.order.update({
        where: { id },
        data: {
          customerName: recipientName ?? order.customerName,
          customerPhone: recipientPhone ?? order.customerPhone,
          deliveryAddress: deliveryAddress ?? order.deliveryAddress,
          deliveryArea: deliveryArea ?? order.deliveryArea,
          deliveryInstructions: deliveryInstructions ?? order.deliveryInstructions,
        },
      });

      await prisma.orderEvent.create({
        data: {
          orderId: id,
          fromStatus: order.orderStatus,
          toStatus: order.orderStatus,
          note: "Delivery contact and address details updated by merchant.",
          actor: "vendor",
        },
      });

      return NextResponse.json({ success: true, order: jsonSafe(updated) });
    }

    if (action === "RECORD_REFUND") {
      const { refundKobo, reason, returnItems = [] } = body;
      let amountKobo: bigint;
      try {
        amountKobo = BigInt(refundKobo);
      } catch {
        return NextResponse.json({ error: "Invalid refund amount" }, { status: 400 });
      }
      if (amountKobo <= 0) {
        return NextResponse.json({ error: "Invalid refund amount" }, { status: 400 });
      }

      if (!Array.isArray(returnItems)) {
        return NextResponse.json({ error: "Returned items must be products and quantities from this order." }, { status: 400 });
      }

      const newPaymentStatus = await prisma.$transaction(async (tx) => {
        const txOrder = await tx.order.findFirst({
          where: { id, merchantId: merchant.id },
          include: { lines: true },
        });
        if (!txOrder || !canRunOrderAction(txOrder, "RECORD_REFUND")) {
          throw new OrderConflictError("Cannot record refund from this order state.");
        }

        const currentRefunded = txOrder.refundedKobo || BigInt(0);
        const newTotalRefunded = currentRefunded + amountKobo;
        if (newTotalRefunded > txOrder.totalKobo) {
          throw new OrderValidationError("Refund cannot exceed the order total.");
        }

        const orderedQuantities = new Map(txOrder.lines.map((line) => [line.productId, line.quantity]));
        if (
          returnItems.some(
            (item) =>
              !item ||
              typeof item.productId !== "string" ||
              !isWholePositiveQuantity(item.quantity) ||
              item.quantity > (orderedQuantities.get(item.productId) || 0)
          )
        ) {
          throw new OrderValidationError("Returned items must be products and quantities from this order.");
        }

        const nextPaymentStatus =
          newTotalRefunded >= txOrder.totalKobo ? "REFUNDED" : "PARTIALLY_REFUNDED";

        const claim = await tx.order.updateMany({
          where: {
            id,
            merchantId: merchant.id,
            paymentStatus: txOrder.paymentStatus,
            refundedKobo: currentRefunded,
          },
          data: {
            refundedKobo: newTotalRefunded,
            paymentStatus: nextPaymentStatus,
          },
        });
        if (claim.count === 0) {
          throw new OrderConflictError("Order was updated concurrently. Please refresh and try again.");
        }

        // Restock returned items if requested
        for (const ret of returnItems) {
          const product = await tx.product.findFirst({ where: { id: ret.productId, merchantId: merchant.id } });
          if (product && product.trackStock && isWholePositiveQuantity(ret.quantity)) {
            const beforeOnHand = product.stockOnHand;
            const beforeReserved = product.stockReserved;
            const beforeAvailable = Math.max(0, beforeOnHand - beforeReserved);

            const afterOnHand = beforeOnHand + ret.quantity;
            const afterAvailable = Math.max(0, afterOnHand - beforeReserved);

            await tx.product.update({
              where: { id: product.id },
              data: { stockOnHand: afterOnHand },
            });

            await tx.stockAudit.create({
              data: {
                productId: ret.productId,
                changeQty: ret.quantity,
                beforeAvailable,
                afterAvailable,
                beforeOnHand,
                afterOnHand,
                beforeReserved,
                afterReserved: beforeReserved,
                reason: "MANUAL_RESTOCK",
                referenceId: `#${txOrder.orderNumber}`,
                note: `Refund restock for order #${txOrder.orderNumber} (${ret.quantity} unit returned)`,
                actor: "merchant",
              },
            });
          }
        }

        await tx.orderEvent.create({
          data: {
            orderId: id,
            fromStatus: txOrder.orderStatus,
            toStatus: txOrder.orderStatus,
            note: `Refund of ₦${(Number(amountKobo) / 100).toLocaleString()} recorded outside Ondar. Reason: ${reason || "Not specified"}`,
            actor: "vendor",
          },
        });

        return nextPaymentStatus;
      });

      return NextResponse.json({ success: true, paymentStatus: newPaymentStatus });
    }

    if (action === "CONFIRM_PAYMENT") {
      // Manual bank transfer confirmation by vendor
      await prisma.$transaction(async (tx) => {
        const txOrder = await tx.order.findFirst({
          where: { id, merchantId: merchant.id },
          include: { lines: true },
        });
        if (!txOrder || !canRunOrderAction(txOrder, "CONFIRM_PAYMENT")) {
          throw new OrderConflictError("Cannot confirm payment from this order state.");
        }

        const wasCancelled = txOrder.orderStatus === "CANCELLED";
        if (wasCancelled) {
          for (const line of txOrder.lines) {
            const product = await tx.product.findFirst({
              where: { id: line.productId, merchantId: merchant.id },
            });
            if (product && product.trackStock) {
              const available = product.stockOnHand - product.stockReserved;
              if (available < line.quantity) {
                throw new OrderConflictError(
                  `Not enough available stock for ${line.name} to confirm this cancelled order.`
                );
              }
              if ((line as any).variantId) {
                const variant = await tx.productVariant.findUnique({
                  where: { id: (line as any).variantId },
                });
                if (variant && variant.stockOnHand - variant.stockReserved < line.quantity) {
                  throw new OrderConflictError(
                    `Not enough available variant stock for ${line.name} to confirm this cancelled order.`
                  );
                }
              }
            }
          }
        }

        // Atomically claim AWAITING_PAYMENT -> PAID inside the transaction before touching stock
        const claim = await tx.order.updateMany({
          where: {
            id,
            merchantId: merchant.id,
            paymentStatus: "AWAITING_PAYMENT",
          },
          data: {
            paymentStatus: "PAID",
            orderStatus: "TO_FULFIL",
            paymentConfirmedAt: now,
            flag: null,
            flagDetails: null,
          },
        });
        if (claim.count === 0) {
          throw new OrderConflictError("Payment was already confirmed or order state changed.");
        }

        // 1. Commit stock reduction (respecting product.trackStock)
        for (const line of txOrder.lines) {
          const product = await tx.product.findFirst({ where: { id: line.productId, merchantId: merchant.id } });
          if (product && product.trackStock) {
            const beforeOnHand = product.stockOnHand;
            const beforeReserved = product.stockReserved;
            const beforeAvailable = Math.max(0, beforeOnHand - beforeReserved);

            // If order was previously CANCELLED (e.g. hold expired), stock was already un-reserved,
            // so we directly deduct from stockOnHand without double-decrementing stockReserved.
            const afterOnHand = Math.max(0, beforeOnHand - line.quantity);
            const afterReserved = wasCancelled
              ? beforeReserved
              : Math.max(0, beforeReserved - line.quantity);
            const afterAvailable = Math.max(0, afterOnHand - afterReserved);

            await tx.product.update({
              where: { id: product.id },
              data: {
                stockOnHand: afterOnHand,
                stockReserved: afterReserved,
              },
            });

            if ((line as any).variantId) {
              const variant = await tx.productVariant.findUnique({ where: { id: (line as any).variantId } });
              if (variant) {
                await tx.productVariant.update({
                  where: { id: variant.id },
                  data: {
                    stockOnHand: Math.max(0, variant.stockOnHand - line.quantity),
                    stockReserved: wasCancelled
                      ? variant.stockReserved
                      : Math.max(0, variant.stockReserved - line.quantity),
                  },
                });
              }
            }

            await tx.stockAudit.create({
              data: {
                productId: line.productId,
                changeQty: -line.quantity,
                beforeAvailable,
                afterAvailable,
                beforeOnHand,
                afterOnHand,
                beforeReserved,
                afterReserved,
                reason: "COMMIT_SALE",
                referenceId: `#${txOrder.orderNumber}`,
                note: `Bank transfer payment confirmed by merchant for order #${txOrder.orderNumber}`,
                actor: "merchant",
              },
            });
          }
        }

        // 2. Upsert customer record
        const cleanPhone = txOrder.customerPhone.replace(/[^0-9+]/g, "");
        if (cleanPhone) {
          await tx.customer.upsert({
            where: {
              merchantId_phone: {
                merchantId: merchant.id,
                phone: cleanPhone,
              },
            },
            create: {
              merchantId: merchant.id,
              phone: cleanPhone,
              name: txOrder.customerName,
              email: txOrder.customerEmail,
              totalOrders: 1,
              totalSpentKobo: txOrder.totalKobo,
            },
            update: {
              name: txOrder.customerName,
              email: txOrder.customerEmail || undefined,
              totalOrders: { increment: 1 },
              totalSpentKobo: { increment: txOrder.totalKobo },
            },
          });
        }

        // 3. Log event
        await tx.orderEvent.create({
          data: {
            orderId: id,
            fromStatus: txOrder.orderStatus,
            toStatus: "TO_FULFIL",
            note: "Bank transfer payment verified and confirmed by merchant.",
            actor: "vendor",
          },
        });
      });

      return NextResponse.json({ success: true, message: "Payment confirmed" });
    }

    if (action === "MARK_READY_FOR_PICKUP") {
      if (order.orderStatus === "READY_FOR_PICKUP") {
        return NextResponse.json({ success: true, alreadyUpdated: true });
      }
      await prisma.$transaction([
        prisma.order.update({
          where: { id },
          data: { orderStatus: "READY_FOR_PICKUP" },
        }),
        prisma.orderEvent.create({
          data: {
            orderId: id,
            fromStatus: order.orderStatus,
            toStatus: "READY_FOR_PICKUP",
            note: "Order marked ready for pickup by merchant.",
            actor: "vendor",
          },
        }),
      ]);
      return NextResponse.json({ success: true });
    }

    if (action === "MARK_OUT_FOR_DELIVERY") {
      if (order.orderStatus === "OUT_FOR_DELIVERY") {
        return NextResponse.json({ success: true, alreadyUpdated: true });
      }
      await prisma.$transaction([
        prisma.order.update({
          where: { id },
          data: { orderStatus: "OUT_FOR_DELIVERY" },
        }),
        prisma.orderEvent.create({
          data: {
            orderId: id,
            fromStatus: order.orderStatus,
            toStatus: "OUT_FOR_DELIVERY",
            note: "Parcel dispatched for delivery.",
            actor: "vendor",
          },
        }),
      ]);
      return NextResponse.json({ success: true });
    }

    if (action === "MARK_COMPLETED") {
      if (order.orderStatus === "COMPLETED") {
        return NextResponse.json({ success: true, alreadyUpdated: true });
      }
      await prisma.$transaction([
        prisma.order.update({
          where: { id },
          data: { orderStatus: "COMPLETED" },
        }),
        prisma.orderEvent.create({
          data: {
            orderId: id,
            fromStatus: order.orderStatus,
            toStatus: "COMPLETED",
            note: "Order marked completed.",
            actor: "vendor",
          },
        }),
      ]);
      return NextResponse.json({ success: true });
    }

    if (action === "CANCEL_ORDER") {
      const { itemsToRestock = [] } = body; // Array of { productId, quantity }
      if (!Array.isArray(itemsToRestock)) {
        return NextResponse.json({ error: "Restocked items must be products and quantities from this order." }, { status: 400 });
      }

      await prisma.$transaction(async (tx) => {
        const txOrder = await tx.order.findFirst({
          where: { id, merchantId: merchant.id },
          include: { lines: true },
        });
        if (!txOrder || !canRunOrderAction(txOrder, "CANCEL_ORDER")) {
          throw new OrderConflictError("Cannot cancel order from this order state.");
        }

        const orderedQuantities = new Map(txOrder.lines.map((line) => [line.productId, line.quantity]));
        if (
          itemsToRestock.some(
            (item) =>
              !item ||
              typeof item.productId !== "string" ||
              !isWholePositiveQuantity(item.quantity) ||
              item.quantity > (orderedQuantities.get(item.productId) || 0)
          )
        ) {
          throw new OrderValidationError("Restocked items must be products and quantities from this order.");
        }

        const claim = await tx.order.updateMany({
          where: {
            id,
            merchantId: merchant.id,
            orderStatus: txOrder.orderStatus,
            paymentStatus: txOrder.paymentStatus,
          },
          data: {
            orderStatus: "CANCELLED",
          },
        });
        if (claim.count === 0) {
          throw new OrderConflictError("Order was updated concurrently. Please refresh and try again.");
        }

        // If stock was reserved and unpaid, release reserved (respecting product.trackStock)
        if (txOrder.paymentStatus === "AWAITING_PAYMENT") {
          for (const line of txOrder.lines) {
            const product = await tx.product.findFirst({ where: { id: line.productId, merchantId: merchant.id } });
            if (product && product.trackStock) {
              const beforeOnHand = product.stockOnHand;
              const beforeReserved = product.stockReserved;
              const beforeAvailable = Math.max(0, beforeOnHand - beforeReserved);

              const afterReserved = Math.max(0, beforeReserved - line.quantity);
              const afterAvailable = Math.max(0, beforeOnHand - afterReserved);

              await tx.product.update({
                where: { id: product.id },
                data: { stockReserved: afterReserved },
              });

              if ((line as any).variantId) {
                await tx.productVariant.updateMany({
                  where: { id: (line as any).variantId, productId: product.id, stockReserved: { gte: line.quantity } },
                  data: { stockReserved: { decrement: line.quantity } },
                });
              }

              await tx.stockAudit.create({
                data: {
                  productId: line.productId,
                  changeQty: line.quantity,
                  beforeAvailable,
                  afterAvailable,
                  beforeOnHand,
                  afterOnHand: beforeOnHand,
                  beforeReserved,
                  afterReserved,
                  reason: "RELEASE_HOLD",
                  referenceId: `#${txOrder.orderNumber}`,
                  note: `Order #${txOrder.orderNumber} cancelled by merchant. Stock reservation released.`,
                  actor: "merchant",
                },
              });
            }
          }
        } else {
          // Order was PAID: Return selected items back to onHand (respecting product.trackStock)
          for (const item of itemsToRestock) {
            const product = await tx.product.findFirst({ where: { id: item.productId, merchantId: merchant.id } });
            if (product && product.trackStock && isWholePositiveQuantity(item.quantity)) {
              const beforeOnHand = product.stockOnHand;
              const beforeReserved = product.stockReserved;
              const beforeAvailable = Math.max(0, beforeOnHand - beforeReserved);

              const afterOnHand = beforeOnHand + item.quantity;
              const afterAvailable = Math.max(0, afterOnHand - beforeReserved);

              await tx.product.update({
                where: { id: product.id },
                data: { stockOnHand: afterOnHand },
              });

              await tx.stockAudit.create({
                data: {
                  productId: item.productId,
                  changeQty: item.quantity,
                  beforeAvailable,
                  afterAvailable,
                  beforeOnHand,
                  afterOnHand,
                  beforeReserved,
                  afterReserved: beforeReserved,
                  reason: "MANUAL_RESTOCK",
                  referenceId: `#${txOrder.orderNumber}`,
                  note: `Cancellation restock: ${item.quantity} units returned to inventory for order #${txOrder.orderNumber}.`,
                  actor: "merchant",
                },
              });
            }
          }
        }

        if (txOrder.paymentStatus === "AWAITING_PAYMENT" && txOrder.promoCode) {
          await tx.promoCode.updateMany({
            where: { merchantId: merchant.id, code: txOrder.promoCode, usedCount: { gt: 0 } },
            data: { usedCount: { decrement: 1 } },
          });
        }

        await tx.orderEvent.create({
          data: {
            orderId: id,
            fromStatus: txOrder.orderStatus,
            toStatus: "CANCELLED",
            note: cancelReason || "Order cancelled by merchant.",
            actor: "vendor",
          },
        });
      });

      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error: any) {
    if (error instanceof OrderConflictError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    if (error instanceof OrderValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return handleApiError(error, "Order action error", "Action failed");
  }
}
