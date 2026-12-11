import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { handleApiError } from "@/lib/apiError";
import { getCurrentMerchant } from "@/lib/auth";
import { CONFIG } from "@/lib/config";
import { extractIdempotencyKey } from "@/lib/idempotency";
import { prisma } from "@/lib/prisma";

class RecordOrderValidationError extends Error {}

export async function POST(req: NextRequest) {
  try {
    const merchant = await getCurrentMerchant();
    if (!merchant) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const {
      items = [], // Array of { productId, quantity }; server supplies name and price
      customerName,
      customerPhone,
      paymentMethod = "Bank transfer", // "Bank transfer" | "Cash" | "POS" | "Other"
      paymentStatus = "PAID", // "PAID" | "AWAITING_PAYMENT"
      deliveryType = "pickup",
      alreadyHandedOver = true,
    } = body;

    if (paymentStatus !== "PAID" && paymentStatus !== "AWAITING_PAYMENT") {
      return NextResponse.json({ error: "Invalid payment status." }, { status: 400 });
    }

    const isUnpaid = paymentStatus === "AWAITING_PAYMENT";
    const idempotencyKey = extractIdempotencyKey(req, body);

    if (!items || items.length === 0) {
      return NextResponse.json({ error: "At least one sale item is required" }, { status: 400 });
    }

    if (!items.every((item: unknown) => {
      const candidate = item as { productId?: unknown; quantity?: unknown };
      return typeof candidate.productId === "string" &&
        typeof candidate.quantity === "number" &&
        Number.isSafeInteger(candidate.quantity) && candidate.quantity > 0;
    })) {
      return NextResponse.json({ error: "Each sale item needs a product and whole quantity above zero." }, { status: 400 });
    }

    const now = new Date();
    const finalOrderStatus = isUnpaid
      ? "AWAITING_PAYMENT"
      : alreadyHandedOver
      ? "COMPLETED"
      : "TO_FULFIL";
    const holdExpiresAt = isUnpaid
      ? new Date(now.getTime() + CONFIG.HOLD_HOURS * 60 * 60_000)
      : null;

    let txResult: { order: any; deduplicated: boolean };
    try {
      txResult = await prisma.$transaction(async (tx) => {
        if (idempotencyKey && tx.order?.findFirst) {
          const existing = await tx.order.findFirst({
            where: {
              merchantId: merchant.id,
              idempotencyKey,
            },
          });
          if (existing) {
            return { order: existing, deduplicated: true };
          }
        }

        let subtotalKobo = BigInt(0);
      const orderLinesData: {
        productId: string;
        name: string;
        priceKobo: bigint;
        quantity: number;
        lineTotal: bigint;
      }[] = [];

      // 1. Verify product belongs to merchant and either reserve (unpaid) or commit (paid) stock
      for (const item of items) {
        const product = await tx.product.findFirst({
          where: { id: item.productId, merchantId: merchant.id },
        });
        if (!product) {
          throw new RecordOrderValidationError(
            `Product ${item.name || item.productId} not found or does not belong to this store.`
          );
        }
        const quantity = Number(item.quantity);
        let unitPriceKobo = product.priceKobo;
        if (item.priceKobo !== undefined && item.priceKobo !== null && item.priceKobo !== "") {
          const parsedUnit = Number(item.priceKobo);
          if (!Number.isFinite(parsedUnit) || parsedUnit < 0) {
            throw new RecordOrderValidationError(`Invalid unit price for ${product.name}.`);
          }
          unitPriceKobo = BigInt(Math.round(parsedUnit));
        }
        const lineTotal = unitPriceKobo * BigInt(quantity);
        subtotalKobo += lineTotal;
        orderLinesData.push({
          productId: product.id,
          name: product.name,
          priceKobo: unitPriceKobo,
          quantity,
          lineTotal,
        });
        if (product.trackStock) {
          const beforeOnHand = product.stockOnHand;
          const beforeReserved = product.stockReserved;
          const beforeAvailable = Math.max(0, beforeOnHand - beforeReserved);

          if (beforeAvailable < quantity) {
            throw new Error(`Insufficient stock for ${product.name}. Available: ${beforeAvailable}`);
          }

          if (isUnpaid) {
            const afterReserved = beforeReserved + quantity;
            const afterAvailable = Math.max(0, beforeOnHand - afterReserved);

            await tx.product.update({
              where: { id: product.id },
              data: { stockReserved: afterReserved },
            });

            await tx.stockAudit.create({
              data: {
                productId: product.id,
                changeQty: quantity,
                beforeAvailable,
                afterAvailable,
                beforeOnHand,
                afterOnHand: beforeOnHand,
                beforeReserved,
                afterReserved,
                reason: "RESERVE_HOLD",
                referenceId: "Recorded Sale (Unpaid)",
                note: `Unpaid DM/recorded sale (${CONFIG.HOLD_HOURS}h stock hold).`,
                actor: "merchant",
              },
            });
          } else {
            const afterOnHand = beforeOnHand - quantity;
            const afterAvailable = Math.max(0, afterOnHand - beforeReserved);

            await tx.product.update({
              where: { id: product.id },
              data: { stockOnHand: afterOnHand },
            });

            await tx.stockAudit.create({
              data: {
                productId: product.id,
                changeQty: -quantity,
                beforeAvailable,
                afterAvailable,
                beforeOnHand,
                afterOnHand,
                beforeReserved,
                afterReserved: beforeReserved,
                reason: "COMMIT_SALE",
                referenceId: "Recorded Sale",
                note: `In-person recorded sale (${paymentMethod}). 0% Ondar fee.`,
                actor: "merchant",
              },
            });
          }
        }
      }

      // 2. Allocate order number atomically using per-merchant counter
      const counter = await tx.orderCounter.upsert({
        where: { merchantId: merchant.id },
        create: { merchantId: merchant.id, nextOrderNumber: 1002 },
        update: { nextOrderNumber: { increment: 1 } },
      });
      const orderNumber = counter.nextOrderNumber - 1;

      const resolvedCustomerName = customerName?.trim() || "Walk-in customer";
      const resolvedCustomerPhone = customerPhone?.trim() || "N/A";

      // 3. Create the recorded order
      const order = await tx.order.create({
        data: {
          merchantId: merchant.id,
          orderNumber,
          idempotencyKey: idempotencyKey || null,
          orderStatus: finalOrderStatus,
          paymentStatus: isUnpaid ? "AWAITING_PAYMENT" : "PAID",
          customerName: resolvedCustomerName,
          customerPhone: resolvedCustomerPhone,
          deliveryType,
          subtotalKobo,
          totalKobo: subtotalKobo,
          ondarCutKobo: BigInt(0), // 0% on recorded sales!
          paymentRoute: isUnpaid ? "BANK_TRANSFER" : "RECORDED",
          source: "RECORDED",
          holdExpiresAt,
          paymentConfirmedAt: isUnpaid ? null : now,
          privateNote: isUnpaid
            ? `Unpaid DM/recorded sale (${paymentMethod}). ${CONFIG.HOLD_HOURS}h stock hold.`
            : `Payment method: ${paymentMethod}. Recorded by merchant.`,
          lines: {
            create: orderLinesData,
          },
        },
      });

      // 3b. Upsert Customer record when a valid phone number is provided
      const cleanPhone = resolvedCustomerPhone.replace(/[^0-9+]/g, "");
      if (cleanPhone && tx.customer?.upsert) {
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
            name: resolvedCustomerName,
            totalOrders: isUnpaid ? 0 : 1,
            totalSpentKobo: isUnpaid ? BigInt(0) : subtotalKobo,
          },
          update: {
            name: resolvedCustomerName,
            ...(isUnpaid
              ? {}
              : {
                  totalOrders: { increment: 1 },
                  totalSpentKobo: { increment: subtotalKobo },
                }),
          },
        });
      }

      // 4. Log OrderEvent
      await tx.orderEvent.create({
        data: {
          orderId: order.id,
          fromStatus: null,
          toStatus: finalOrderStatus,
          note: isUnpaid
            ? `Unpaid sale #${orderNumber} recorded by merchant (${paymentMethod}). Stock held for ${CONFIG.HOLD_HOURS} hours.`
            : `Sale #${orderNumber} recorded by merchant (${paymentMethod}). Stock committed immediately. 0% Ondar cut.`,
          actor: "merchant",
        },
      });

      return { order, deduplicated: false };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (txErr: any) {
      if (idempotencyKey && txErr?.code === "P2002" && prisma.order?.findFirst) {
        const existingWinner = await prisma.order.findFirst({
          where: { merchantId: merchant.id, idempotencyKey },
        });
        if (existingWinner) {
          return NextResponse.json({
            success: true,
            deduplicated: true,
            orderNumber: existingWinner.orderNumber,
            orderId: existingWinner.id,
          });
        }
      }
      throw txErr;
    }

    return NextResponse.json({
      success: true,
      deduplicated: txResult.deduplicated,
      orderNumber: txResult.order.orderNumber,
      orderId: txResult.order.id,
    });
  } catch (error: unknown) {
    if (error instanceof RecordOrderValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return handleApiError(error, "Recorded sale error", "Failed to record sale");
  }
}
