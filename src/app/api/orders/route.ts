import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { computeOndarCutKobo } from "@/lib/paystack";
import { computePaystackProcessingFeeKobo } from "@/lib/fees";
import { triggerLazyHoldRelease } from "@/lib/holdExpiry";
import { CONFIG } from "@/lib/config";
import { computeBillingBannerState } from "@/lib/billingBanner";
import { evaluatePromoForSubtotal, adjustItemsAfterFlashDiscount, type PromoCartLine } from "@/lib/promo";
import { formatTrackingCode } from "@/lib/trackingCode";
import { sendCustomerOrderTrackingEmail, sendMerchantOrderAlertEmail } from "@/lib/orderEmails";
import { sendPushToMerchant } from "@/lib/pushNotifications";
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
    const isCustomOrder = typeof customCheckoutToken === "string" && customCheckoutToken.trim().length > 0;
    const safeCustomerName =
      typeof customerName === "string" && customerName.trim()
        ? customerName.trim()
        : isCustomOrder
        ? "DM Customer"
        : "";
    const safeCustomerPhone =
      typeof customerPhone === "string" && customerPhone.trim()
        ? customerPhone.trim()
        : isCustomOrder
        ? "08000000000"
        : "";
    if (typeof storeSlug !== "string" || !safeCustomerName || !safeCustomerPhone || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ error: "A store, customer name, phone number, and at least one item are required." }, { status: 400 });
    }
    const rawEmail = typeof customerEmail === "string" ? customerEmail.trim() : "";
    const trimmedEmail =
      rawEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)
        ? rawEmail
        : isCustomOrder
        ? "dm-guest@orders.ondar.ng"
        : "";
    if (!trimmedEmail) {
      return NextResponse.json({ error: "Please enter a valid email address so we can send your order tracking link." }, { status: 400 });
    }
    if (deliveryType !== "pickup" && deliveryType !== "delivery") return NextResponse.json({ error: "Choose pickup or delivery." }, { status: 400 });

    const cleanSlug = storeSlug.trim().toLowerCase();
    const profile = await prisma.businessProfile.findUnique({
      where: { slug: cleanSlug },
      include: { merchant: { include: { payoutAccount: true, paymentConfig: true } } },
    });
    if (!profile) {
      return NextResponse.json({ error: "Store not found." }, { status: 404 });
    }
    if (!profile.merchant.payoutAccount?.isVerified) {
      return NextResponse.json({ error: "This store cannot accept orders yet. Payout account is not verified." }, { status: 400 });
    }
    const billingState = computeBillingBannerState({
      plan: (profile.merchant as any).plan,
      trialEndsAt: (profile.merchant as any).trialEndsAt,
      paidUntil: (profile.merchant as any).paidUntil,
    });
    if (billingState.storefrontBlocked) {
      return NextResponse.json(
        { error: "This store is temporarily not accepting new orders. Please contact the seller directly." },
        { status: 403 }
      );
    }

    const rawIdempotencyKey =
      req.headers.get("idempotency-key") ||
      req.headers.get("Idempotency-Key") ||
      (typeof body.idempotencyKey === "string" ? body.idempotencyKey : undefined);
    const idempotencyKey =
      rawIdempotencyKey && rawIdempotencyKey.trim()
        ? rawIdempotencyKey.trim().slice(0, 128)
        : undefined;

    const formatOrderResponse = (ord: any, deduplicated = false) =>
      NextResponse.json({
        success: true,
        deduplicated,
        orderNumber: ord.orderNumber,
        orderId: ord.id,
        publicToken: ord.publicToken,
        holdExpiresAt: ord.holdExpiresAt,
        subtotalKobo: ord.subtotalKobo?.toString(),
        discountKobo: ord.discountKobo?.toString(),
        promoCode: ord.promoCode || null,
        deliveryFeeKobo: ord.deliveryFeeKobo?.toString(),
        processingFeeKobo: ord.processingFeeKobo?.toString(),
        totalKobo: ord.totalKobo?.toString(),
        bankDetails: profile.merchant.payoutAccount
          ? {
              bankName: profile.merchant.payoutAccount.bankName,
              accountNumber: profile.merchant.payoutAccount.accountNumber,
              accountName: profile.merchant.payoutAccount.accountName,
            }
          : null,
      });

    if (idempotencyKey && prisma.order?.findFirst) {
      const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
      const existingOrder = await prisma.order.findFirst({
        where: {
          merchantId: profile.merchantId,
          idempotencyKey,
          createdAt: { gte: cutoff },
        },
      });
      if (existingOrder) {
        return formatOrderResponse(existingOrder, true);
      }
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
          const key = `${li.productId}:${typeof li.variantId === "string" ? li.variantId : ""}`;
          linkMap.set(key, (linkMap.get(key) || 0) + qty);
        }
      }
      if (requested.size !== linkMap.size) {
        return NextResponse.json({ error: "Order items do not match this custom checkout link." }, { status: 400 });
      }
      for (const [key, sel] of requested.entries()) {
        if (linkMap.get(key) !== sel.quantity) {
          return NextResponse.json({ error: "Order items do not match this custom checkout link." }, { status: 400 });
        }
      }
    }

    let deliveryFeeKobo = BigInt(0);
    if (deliveryType === "pickup") {
      if (!isCustomOrder && !profile.pickupEnabled && !profile.address) {
        return NextResponse.json({ error: "Pickup is not available for this store." }, { status: 400 });
      }
    } else {
      const skipAddressCheck =
        Boolean((customLink as any)?.customerConfig?.showAddress === false);
      if (!skipAddressCheck && (typeof deliveryAddress !== "string" || !deliveryAddress.trim())) {
        return NextResponse.json({ error: "Please enter your delivery street address." }, { status: 400 });
      }

      const stateStr = typeof deliveryState === "string" ? deliveryState.trim() : "";
      if (!stateStr) {
        return NextResponse.json({ error: "Please select a delivery state." }, { status: 400 });
      }

      // Check merchant configured shipping rates (never trust client deliveryFeeKobo)
      const merchantRates = await prisma.shippingRate.findMany({
        where: { merchantId: profile.merchantId },
      });

      if (merchantRates.length === 0) {
        // Store has not configured any delivery rates yet ? keep server-computed fee at 0
        deliveryFeeKobo = BigInt(0);
      } else {
        const stateRates = merchantRates.filter(
          (rate) => rate.state.toLowerCase() === stateStr.toLowerCase()
        );

        if (stateRates.length === 0) {
          return NextResponse.json(
            { error: `Delivery is not configured for ${stateStr}. Please choose another state or pickup.` },
            { status: 400 }
          );
        }

        const areaStr = typeof deliveryArea === "string" ? deliveryArea.trim().toLowerCase() : "";
        const chosen = areaStr
          ? stateRates.find((rate) => rate.area?.toLowerCase() === areaStr) ||
            stateRates.find((rate) => rate.parentId === null) ||
            stateRates[0]
          : stateRates.find((rate) => rate.parentId === null) || stateRates[0];

        deliveryFeeKobo = chosen.isFree ? BigInt(0) : chosen.feeKobo;
      }
    }

    const resolvedPaymentRoute = paymentRoute === "PAYSTACK" ? "PAYSTACK" : "BANK_TRANSFER";
    if (resolvedPaymentRoute === "PAYSTACK" && !CONFIG.ENABLE_PAYSTACK) {
      return NextResponse.json(
        { error: "Online card checkout is currently disabled. Please pay via bank transfer." },
        { status: 403 }
      );
    }
    const feeBearer =
      profile.merchant.paymentConfig?.feeBearer === "CUSTOMER" ? "CUSTOMER" : "MERCHANT";

    const holdMinutes =
      resolvedPaymentRoute === "PAYSTACK" ? 30 : CONFIG.HOLD_HOURS * 60;

    let orderResult: { order: any; deduplicated: boolean };
    try {
      orderResult = await prisma.$transaction(async (tx) => {
        const lockKey = `${profile.merchantId}:${safeCustomerPhone}`;
        if (typeof (tx as any).$executeRaw === "function") {
          await (tx as any).$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`;
        }

        if (idempotencyKey && tx.order?.findFirst) {
          const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
          const existingInTx = await tx.order.findFirst({
            where: {
              merchantId: profile.merchantId,
              idempotencyKey,
              createdAt: { gte: cutoff },
            },
          });
          if (existingInTx) {
            return { order: existingInTx, deduplicated: true };
          }
        }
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
        if (safeCustomerPhone) orClauses.push({ customerPhone: safeCustomerPhone });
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

      let evalSubtotalKobo = subtotalKobo;
      let evalPostFlashItems: PromoCartLine[] = evalItems;
      let appliedFlashPromoId: string | null = null;

      if (!customLink && tx.promoCode?.findMany) {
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
            appliedFlashPromoId = promo.id;
            discountKobo = evalRes.discountKobo;
            if (evalRes.freeShipping) {
              finalDeliveryFeeKobo = BigInt(0);
            }
            const adjusted = adjustItemsAfterFlashDiscount(
              evalItems,
              promo,
              subtotalKobo,
              evalRes.discountKobo
            );
            evalSubtotalKobo = adjusted.postFlashSubtotalKobo;
            evalPostFlashItems = adjusted.postFlashItems ?? evalItems;
            await tx.promoCode.update({
              where: { id: promo.id },
              data: { usedCount: { increment: 1 } },
            });
            break;
          }
        }
      }

      if (!customLink && typeof promoCode === "string" && promoCode.trim() && tx.promoCode) {
        const cleanCode = promoCode.trim().toUpperCase();
        const promo = await tx.promoCode.findFirst({
          where: { merchantId: profile.merchantId, code: cleanCode },
        });
        if (!promo) {
          throw new Error("Invalid promo code.");
        }
        if (promo.id !== appliedFlashPromoId) {
          if (promo.onePerCustomer && (await checkOnePerCustomer(promo.code))) {
            throw new Error("You have already used this promo code.");
          }
          const evalRes = evaluatePromoForSubtotal(promo, evalSubtotalKobo, new Date(), {
            deliveryFeeKobo: finalDeliveryFeeKobo,
            items: evalPostFlashItems,
          });
          if (!evalRes.valid) {
            throw new Error(evalRes.error);
          }
          appliedPromoCode = promo.code;
          discountKobo = discountKobo + evalRes.discountKobo;
          if (discountKobo > subtotalKobo) {
            discountKobo = subtotalKobo;
          }
          if (evalRes.freeShipping) {
            finalDeliveryFeeKobo = BigInt(0);
          }
          await tx.promoCode.update({
            where: { id: promo.id },
            data: { usedCount: { increment: 1 } },
          });
        }
      }

      const counter = await tx.orderCounter.upsert({ where: { merchantId: profile.merchantId }, create: { merchantId: profile.merchantId, nextOrderNumber: 1002 }, update: { nextOrderNumber: { increment: 1 } } });
      const discountedSubtotal = subtotalKobo > discountKobo ? subtotalKobo - discountKobo : BigInt(0);
      const processingFeeKobo =
        resolvedPaymentRoute === "PAYSTACK" && feeBearer === "CUSTOMER"
          ? computePaystackProcessingFeeKobo(discountedSubtotal + finalDeliveryFeeKobo)
          : BigInt(0);
      const totalKobo = discountedSubtotal + finalDeliveryFeeKobo + processingFeeKobo;
      const created = await tx.order.create({
        data: {
          merchantId: profile.merchantId,
          orderNumber: counter.nextOrderNumber - 1,
          idempotencyKey: idempotencyKey || null,
          orderStatus: "AWAITING_PAYMENT",
          paymentStatus: "AWAITING_PAYMENT",
          paymentRoute: resolvedPaymentRoute,
          source: customLink ? "CUSTOM_CHECKOUT" : "STOREFRONT",
          customerName: safeCustomerName,
          customerPhone: safeCustomerPhone,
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
      return { order: created, deduplicated: false };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (txErr: any) {
      if (idempotencyKey && txErr?.code === "P2002" && prisma.order?.findFirst) {
        const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
        const existingWinner = await prisma.order.findFirst({
          where: {
            merchantId: profile.merchantId,
            idempotencyKey,
            createdAt: { gte: cutoff },
          },
        });
        if (existingWinner) {
          return formatOrderResponse(existingWinner, true);
        }
      }
      throw txErr;
    }

    const { order, deduplicated } = orderResult;
    if (deduplicated) {
      return formatOrderResponse(order, true);
    }

    const origin = process.env.NEXT_PUBLIC_APP_URL || getRequestOrigin(req);
    const baseOrigin = origin.replace(/\/$/, "");
    const trackingUrl = `${baseOrigin}/s/${cleanSlug}/order/${order.publicToken}`;
    const trackingCode = formatTrackingCode(order.orderNumber, order.publicToken);
    const trackPageUrl = `${baseOrigin}/s/${cleanSlug}/track`;
    await Promise.all([
      sendMerchantOrderAlertEmail({
        toEmail: profile.merchant.email,
        storeName: profile.businessName,
        orderNumber: order.orderNumber,
        totalKobo: order.totalKobo,
        customerName: order.customerName,
        customerPhone: order.customerPhone,
        deliveryType: order.deliveryType,
        deliveryArea: order.deliveryArea,
        type: "NEW_ORDER",
        ordersUrl: `${baseOrigin}/orders`,
      }),
      sendPushToMerchant(profile.merchantId, {
        title: `New Order #${order.orderNumber} — ₦${(Number(order.totalKobo) / 100).toLocaleString("en-NG")}`,
        body: `${order.customerName} placed an order on ${profile.businessName}.`,
        url: "/orders",
        tag: `order-${order.id}`,
      }),
      sendCustomerOrderTrackingEmail({
        toEmail: order.customerEmail,
        storeName: profile.businessName,
        orderNumber: order.orderNumber,
        totalKobo: order.totalKobo,
        customerName: order.customerName,
        deliveryType: order.deliveryType,
        deliveryArea: order.deliveryArea,
        trackingUrl,
        trackingCode,
        trackPageUrl,
        paymentRoute: resolvedPaymentRoute,
        bankDetails: profile.merchant.payoutAccount?.accountNumber
          ? {
              bankName: profile.merchant.payoutAccount.bankName,
              accountNumber: profile.merchant.payoutAccount.accountNumber,
              accountName: profile.merchant.payoutAccount.accountName,
            }
          : null,
        itemSummaries: (order.lines || []).map((l: any) => ({
          name: l.name,
          quantity: l.quantity,
        })),
      }),
    ]);

    return formatOrderResponse(order, false);
  } catch (error: any) {
    const message = error?.code === "P2034" ? "Inventory changed while checking out. Please try again." : error?.message || "Failed to create order";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
