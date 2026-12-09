import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { computeOndarCutKobo } from "@/lib/paystack";
import { triggerLazyHoldRelease } from "@/lib/holdExpiry";
import { CONFIG } from "@/lib/config";
import { evaluatePromoForSubtotal } from "@/lib/promo";
import { sendMerchantOrderAlertEmail } from "@/lib/orderEmails";
import { getRequestOrigin } from "@/lib/urls";

type RequestedItem = { productId?: unknown; variantId?: unknown; quantity?: unknown };

function validQuantity(value: unknown): number | null {
  const quantity = typeof value === "number" ? value : Number(value);
  return Number.isSafeInteger(quantity) && quantity > 0 ? quantity : null;
}

export async function POST(req: NextRequest) {
  try {
    triggerLazyHoldRelease();

    const body = await req.json();
    const { storeSlug, customerName, customerPhone, customerEmail, customerNote, deliveryType, deliveryState, deliveryArea, deliveryAddress, deliveryInstructions, paymentRoute, items, customCheckoutToken, promoCode } = body;
    if (typeof storeSlug !== "string" || typeof customerName !== "string" || !customerName.trim() || typeof customerPhone !== "string" || !customerPhone.trim() || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ error: "A store, customer name, phone number, and at least one item are required." }, { status: 400 });
    }
    if (deliveryType !== "pickup" && deliveryType !== "delivery") return NextResponse.json({ error: "Choose pickup or delivery." }, { status: 400 });

    const cleanSlug = storeSlug.trim().toLowerCase();
    const profile = await prisma.businessProfile.findUnique({
      where: { slug: cleanSlug },
      include: { merchant: { include: { payoutAccount: true } } },
    });
    if (!profile) {
      return NextResponse.json({ error: "Store not found." }, { status: 404 });
    }
    if (!profile.merchant.payoutAccount?.isVerified) {
      return NextResponse.json({ error: "This store cannot accept orders yet. Payout account is not verified." }, { status: 400 });
    }

    let customLink: any = null;
    if (customCheckoutToken && typeof customCheckoutToken === "string") {
      customLink = await prisma.customCheckoutLink.findFirst({
        where: {
          token: customCheckoutToken,
          merchantId: profile.merchantId,
          status: "ACTIVE",
          expiresAt: { gt: new Date() },
        },
      });
      if (!customLink) {
        return NextResponse.json({ error: "This custom checkout link has expired or has already been used." }, { status: 400 });
      }
    }

    const requested = new Map<string, { productId: string; variantId?: string; quantity: number }>();
    for (const raw of items as RequestedItem[]) {
      if (typeof raw.productId !== "string" || !raw.productId || (raw.variantId !== undefined && typeof raw.variantId !== "string")) return NextResponse.json({ error: "Each item must identify a product." }, { status: 400 });
      const quantity = validQuantity(raw.quantity);
      if (!quantity) return NextResponse.json({ error: "Item quantities must be whole numbers above zero." }, { status: 400 });
      const key = `${raw.productId}:${raw.variantId || ""}`;
      const current = requested.get(key);
      requested.set(key, { productId: raw.productId, variantId: raw.variantId as string | undefined, quantity: (current?.quantity || 0) + quantity });
    }

    if (customLink) {
      const linkItems = Array.isArray(customLink.items) ? (customLink.items as any[]) : [];
      if (linkItems.length === 0) {
        return NextResponse.json({ error: "This custom checkout link has no items." }, { status: 400 });
      }
      const linkMap = new Map<string, number>();
      for (const li of linkItems) {
        if (li && typeof li.productId === "string") {
          const qty = validQuantity(li.quantity) ?? 0;
          linkMap.set(li.productId, (linkMap.get(li.productId) || 0) + qty);
        }
      }
      const requestedByProduct = new Map<string, number>();
      for (const sel of requested.values()) {
        requestedByProduct.set(sel.productId, (requestedByProduct.get(sel.productId) || 0) + sel.quantity);
      }
      if (requestedByProduct.size !== linkMap.size) {
        return NextResponse.json({ error: "Order items do not match this custom checkout link." }, { status: 400 });
      }
      for (const [pid, qty] of requestedByProduct.entries()) {
        if (linkMap.get(pid) !== qty) {
          return NextResponse.json({ error: "Order items do not match this custom checkout link." }, { status: 400 });
        }
      }
    }

    let deliveryFeeKobo = BigInt(0);
    if (deliveryType === "pickup") {
      if (!profile.pickupEnabled && !profile.address) {
        return NextResponse.json({ error: "Pickup is not available for this store." }, { status: 400 });
      }
    } else {
      if (typeof deliveryAddress !== "string" || !deliveryAddress.trim()) {
        return NextResponse.json({ error: "Please enter your delivery street address." }, { status: 400 });
      }

      // Check merchant configured shipping rates
      const merchantRates = await prisma.shippingRate.findMany({
        where: { merchantId: profile.merchantId },
      });

      if (merchantRates.length > 0) {
        const stateStr = typeof deliveryState === "string" ? deliveryState.trim() : "";
        const stateRates = stateStr
          ? merchantRates.filter((rate) => rate.state.toLowerCase() === stateStr.toLowerCase())
          : [];

        if (stateRates.length > 0) {
          const areaStr = typeof deliveryArea === "string" ? deliveryArea.trim().toLowerCase() : "";
          const chosen = areaStr
            ? stateRates.find((rate) => rate.area?.toLowerCase() === areaStr) ||
              stateRates.find((rate) => rate.parentId === null) ||
              stateRates[0]
            : stateRates.find((rate) => rate.parentId === null) || stateRates[0];

          deliveryFeeKobo = chosen.isFree ? BigInt(0) : chosen.feeKobo;
        } else {
          // If merchant has rates for other states but not this state, use fallback client fee if reasonable
          const parsedFee = Number(body.deliveryFeeKobo);
          const clientDeliveryFee = Number.isFinite(parsedFee) && parsedFee >= 0
            ? BigInt(Math.round(parsedFee))
            : BigInt(0);
          deliveryFeeKobo = clientDeliveryFee;
        }
      } else {
        // Merchant has not configured custom database rates yet.
        // Use client-calculated standard/fallback fee or 0
        const parsedFee = Number(body.deliveryFeeKobo);
        const clientDeliveryFee = Number.isFinite(parsedFee) && parsedFee >= 0
          ? BigInt(Math.round(parsedFee))
          : BigInt(0);
        deliveryFeeKobo = clientDeliveryFee;
      }
    }

    const parsedProcFee = Number(body.processingFeeKobo);
    const processingFeeKobo = Number.isFinite(parsedProcFee) && parsedProcFee >= 0
      ? BigInt(Math.round(parsedProcFee))
      : BigInt(0);

    const holdMinutes =
      paymentRoute === "PAYSTACK" ? 30 : CONFIG.HOLD_DURATION_AWAITING_PAYMENT_MINUTES;
    const order = await prisma.$transaction(async (tx) => {
      const lines: { productId: string; variantId: string | null; name: string; priceKobo: bigint; quantity: number; lineTotal: bigint; category?: string | null }[] = [];
      let subtotalKobo = BigInt(0);
      for (const selection of requested.values()) {
        const product = await tx.product.findFirst({ where: { id: selection.productId, merchantId: profile.merchantId, status: "ACTIVE" }, include: { variants: true } });
        if (!product) throw new Error("One or more products are unavailable.");
        const variant = selection.variantId ? product.variants.find((entry) => entry.id === selection.variantId) : undefined;
        if (selection.variantId && !variant) throw new Error("Selected product variant is unavailable.");

        // If this order is from an active custom link, stock was ALREADY reserved when link was created!
        if (!customLink) {
          if (variant && product.trackStock) {
            if (variant.stockOnHand - variant.stockReserved < selection.quantity) {
              throw new Error(`${product.name} (${variant.title}) does not have enough stock.`);
            }
            await tx.productVariant.update({
              where: { id: variant.id },
              data: { stockReserved: { increment: selection.quantity } },
            });
          }
          if (product.trackStock && product.stockOnHand - product.stockReserved < selection.quantity) throw new Error(`${product.name} does not have enough stock.`);
          if (product.trackStock) await tx.product.update({ where: { id: product.id }, data: { stockReserved: { increment: selection.quantity } } });
        }

        // Determine price: check if custom link specified an agreed price
        let priceKobo = variant?.priceKobo ?? product.priceKobo;
        if (customLink && Array.isArray(customLink.items)) {
          const agreedItem = (customLink.items as any[]).find((it: any) => it.productId === product.id);
          if (agreedItem && agreedItem.agreedPriceKobo) {
            priceKobo = BigInt(agreedItem.agreedPriceKobo);
          }
        }

        const lineTotal = priceKobo * BigInt(selection.quantity);
        subtotalKobo += lineTotal;
        lines.push({ productId: product.id, variantId: variant?.id ?? null, name: variant ? `${product.name} — ${variant.title}` : product.name, priceKobo, quantity: selection.quantity, lineTotal, category: product.category });
      }
      let appliedPromoCode: string | null = null;
      let discountKobo = BigInt(0);
      let finalDeliveryFeeKobo = deliveryFeeKobo;
      const evalItems = lines.map((l) => ({
        productId: l.productId,
        category: l.category,
        lineTotalKobo: l.lineTotal,
      }));

      const checkOnePerCustomer = async (promoCodeStr: string) => {
        const orClauses: Array<Record<string, unknown>> = [];
        if (customerPhone.trim()) orClauses.push({ customerPhone: customerPhone.trim() });
        if (typeof customerEmail === "string" && customerEmail.trim()) {
          orClauses.push({ customerEmail: { equals: customerEmail.trim(), mode: "insensitive" } });
        }
        if (orClauses.length === 0) return false;
        const prior = await tx.order.findFirst({
          where: {
            merchantId: profile.merchantId,
            promoCode: promoCodeStr,
            orderStatus: { not: "CANCELLED" },
            OR: orClauses,
          },
          select: { id: true },
        });
        return Boolean(prior);
      };

      if (!customLink && typeof promoCode === "string" && promoCode.trim() && tx.promoCode) {
        const cleanCode = promoCode.trim().toUpperCase();
        const promo = await tx.promoCode.findFirst({
          where: { merchantId: profile.merchantId, code: cleanCode },
        });
        if (!promo) {
          throw new Error("Invalid promo code.");
        }
        if (promo.onePerCustomer && (await checkOnePerCustomer(promo.code))) {
          throw new Error("You have already used this promo code.");
        }
        const evalRes = evaluatePromoForSubtotal(promo, subtotalKobo, new Date(), {
          deliveryFeeKobo,
          items: evalItems,
        });
        if (!evalRes.valid) {
          throw new Error(evalRes.error);
        }
        appliedPromoCode = promo.code;
        discountKobo = evalRes.discountKobo;
        if (evalRes.freeShipping) {
          finalDeliveryFeeKobo = BigInt(0);
        }
        await tx.promoCode.update({
          where: { id: promo.id },
          data: { usedCount: { increment: 1 } },
        });
      } else if (!customLink && tx.promoCode?.findMany) {
        const autoPromos = await tx.promoCode.findMany({
          where: { merchantId: profile.merchantId, isActive: true, isAutomatic: true },
          orderBy: { createdAt: "desc" },
        });
        for (const promo of autoPromos) {
          if (promo.onePerCustomer && (await checkOnePerCustomer(promo.code))) {
            continue;
          }
          const evalRes = evaluatePromoForSubtotal(promo, subtotalKobo, new Date(), {
            deliveryFeeKobo,
            items: evalItems,
          });
          if (evalRes.valid) {
            appliedPromoCode = promo.code;
            discountKobo = evalRes.discountKobo;
            if (evalRes.freeShipping) {
              finalDeliveryFeeKobo = BigInt(0);
            }
            await tx.promoCode.update({
              where: { id: promo.id },
              data: { usedCount: { increment: 1 } },
            });
            break;
          }
        }
      }

      const counter = await tx.orderCounter.upsert({ where: { merchantId: profile.merchantId }, create: { merchantId: profile.merchantId, nextOrderNumber: 1002 }, update: { nextOrderNumber: { increment: 1 } } });
      const discountedSubtotal = subtotalKobo > discountKobo ? subtotalKobo - discountKobo : BigInt(0);
      const totalKobo = discountedSubtotal + finalDeliveryFeeKobo + processingFeeKobo;
      const created = await tx.order.create({
        data: {
          merchantId: profile.merchantId,
          orderNumber: counter.nextOrderNumber - 1,
          orderStatus: "AWAITING_PAYMENT",
          paymentStatus: "AWAITING_PAYMENT",
          paymentRoute: paymentRoute === "PAYSTACK" ? "PAYSTACK" : "BANK_TRANSFER",
          source: customLink ? "CUSTOM_CHECKOUT" : "STOREFRONT",
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          customerEmail: typeof customerEmail === "string" ? customerEmail.trim() || null : null,
          customerNote: typeof customerNote === "string" ? customerNote.trim() || null : null,
          deliveryType,
          deliveryFeeKobo: finalDeliveryFeeKobo,
          processingFeeKobo,
          deliveryState: deliveryType === "delivery" && typeof deliveryState === "string" ? deliveryState.trim() || null : null,
          deliveryArea: deliveryType === "delivery" && typeof deliveryArea === "string" ? deliveryArea.trim() || null : null,
          deliveryAddress: deliveryType === "delivery" && typeof deliveryAddress === "string" ? deliveryAddress.trim() || null : null,
          deliveryInstructions: typeof deliveryInstructions === "string" ? deliveryInstructions.trim() || null : null,
          subtotalKobo,
          promoCode: appliedPromoCode,
          discountKobo,
          totalKobo,
          ondarCutKobo: computeOndarCutKobo(discountedSubtotal),
          holdExpiresAt: new Date(Date.now() + holdMinutes * 60_000),
          lines: { create: lines.map(({ productId, variantId, name, priceKobo, quantity, lineTotal }) => ({ productId, variantId, name, priceKobo, quantity, lineTotal })) }
        }
      });
      if (customLink) {
        await tx.customCheckoutLink.update({
          where: { id: customLink.id },
          data: {
            status: "USED",
            orderId: created.id,
          },
        });
      }
      for (const line of lines) {
        const product = await tx.product.findUniqueOrThrow({ where: { id: line.productId } });
        if (product.trackStock) await tx.stockAudit.create({ data: { productId: product.id, changeQty: line.quantity, beforeAvailable: product.stockOnHand - product.stockReserved + line.quantity, afterAvailable: product.stockOnHand - product.stockReserved, beforeOnHand: product.stockOnHand, afterOnHand: product.stockOnHand, beforeReserved: product.stockReserved - line.quantity, afterReserved: product.stockReserved, reason: "RESERVE_HOLD", referenceId: created.id, note: customLink ? "Custom checkout order placed." : "Checkout stock hold.", actor: "checkout" } });
      }
      await tx.orderEvent.create({ data: { orderId: created.id, toStatus: "AWAITING_PAYMENT", actor: "customer", note: customLink ? "Custom offer order created." : "Order created and stock reserved." } });
      return created;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    const origin = process.env.NEXT_PUBLIC_APP_URL || getRequestOrigin(req);
    await sendMerchantOrderAlertEmail({
      toEmail: profile.merchant.email,
      storeName: profile.businessName,
      orderNumber: order.orderNumber,
      totalKobo: order.totalKobo,
      customerName: order.customerName,
      customerPhone: order.customerPhone,
      deliveryType: order.deliveryType,
      deliveryArea: order.deliveryArea,
      type: "NEW_ORDER",
      ordersUrl: `${origin.replace(/\/$/, "")}/orders`,
    });

    return NextResponse.json({
      success: true,
      orderNumber: order.orderNumber,
      orderId: order.id,
      publicToken: order.publicToken,
      holdExpiresAt: order.holdExpiresAt,
      subtotalKobo: order.subtotalKobo?.toString(),
      discountKobo: order.discountKobo?.toString(),
      promoCode: order.promoCode || null,
      deliveryFeeKobo: order.deliveryFeeKobo?.toString(),
      processingFeeKobo: order.processingFeeKobo?.toString(),
      totalKobo: order.totalKobo?.toString(),
      bankDetails: profile.merchant.payoutAccount
        ? {
            bankName: profile.merchant.payoutAccount.bankName,
            accountNumber: profile.merchant.payoutAccount.accountNumber,
            accountName: profile.merchant.payoutAccount.accountName,
          }
        : null,
    });
  } catch (error: any) {
    const message = error?.code === "P2034" ? "Inventory changed while checking out. Please try again." : error?.message || "Failed to create order";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
