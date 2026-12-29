import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  adjustItemsAfterFlashDiscount,
  evaluatePromoForSubtotal,
  type PromoCartLine,
} from "@/lib/promo";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { storeSlug, code, subtotalKobo, deliveryFeeKobo, customerPhone, customerEmail, items } = body;

    if (typeof storeSlug !== "string" || typeof code !== "string" || !code.trim()) {
      return NextResponse.json({ valid: false, error: "Please enter a promo code." }, { status: 400 });
    }

    const cleanSlug = storeSlug.trim().toLowerCase();
    const cleanCode = code.trim().toUpperCase();
    const parsedSub = Number(subtotalKobo || 0);
    const parsedDel = Number(deliveryFeeKobo || 0);
    const subtotalBigInt = Number.isFinite(parsedSub) && parsedSub >= 0 ? BigInt(Math.round(parsedSub)) : BigInt(0);
    const deliveryBigInt = Number.isFinite(parsedDel) && parsedDel >= 0 ? BigInt(Math.round(parsedDel)) : BigInt(0);

    const profile = await prisma.businessProfile.findFirst({
      where: { slug: { equals: cleanSlug, mode: "insensitive" } },
      select: { merchantId: true },
    });

    if (!profile) {
      return NextResponse.json({ valid: false, error: "Store not found." }, { status: 404 });
    }

    const promo = await prisma.promoCode.findFirst({
      where: {
        merchantId: profile.merchantId,
        code: cleanCode,
      },
    });

    if (!promo) {
      return NextResponse.json({ valid: false, error: "Invalid promo code." }, { status: 404 });
    }

    if (promo.onePerCustomer && (customerPhone || customerEmail)) {
      const orClauses: Array<Record<string, unknown>> = [];
      if (typeof customerPhone === "string" && customerPhone.trim()) {
        orClauses.push({ customerPhone: customerPhone.trim() });
      }
      if (typeof customerEmail === "string" && customerEmail.trim()) {
        orClauses.push({ customerEmail: { equals: customerEmail.trim(), mode: "insensitive" } });
      }
      if (orClauses.length > 0) {
        const priorUse = await prisma.order.findFirst({
          where: {
            merchantId: profile.merchantId,
            promoCode: promo.code,
            orderStatus: { not: "CANCELLED" },
            OR: orClauses,
          },
          select: { id: true },
        });
        if (priorUse) {
          return NextResponse.json(
            { valid: false, error: "You have already used this promo code." },
            { status: 400 }
          );
        }
      }
    }

    let resolvedItems: PromoCartLine[] | undefined;
    if (Array.isArray(items) && items.length > 0) {
      const productIds = items
        .map((it: { productId?: unknown }) => (typeof it?.productId === "string" ? it.productId : ""))
        .filter(Boolean);
      if (productIds.length > 0) {
        const dbProducts = await prisma.product.findMany({
          where: { id: { in: productIds }, merchantId: profile.merchantId },
          select: { id: true, category: true },
        });
        const catById = new Map(dbProducts.map((p) => [p.id, p.category]));
        resolvedItems = items.map((it: { productId?: string; lineTotalKobo?: number }) => ({
          productId: String(it.productId || ""),
          category: catById.get(String(it.productId || "")) ?? null,
          lineTotalKobo: (() => {
            const lt = Number(it.lineTotalKobo || 0);
            return Number.isFinite(lt) && lt >= 0 ? BigInt(Math.round(lt)) : BigInt(0);
          })(),
        }));
      }
    }

    let evalSubtotalKobo = subtotalBigInt;
    let evalItems = resolvedItems;

    // If an Auto Flash Sale is active on this store, evaluate manual promo codes on the post-flash subtotal
    if (!promo.isAutomatic) {
      const autoPromos = await prisma.promoCode.findMany({
        where: { merchantId: profile.merchantId, isActive: true, isAutomatic: true },
        orderBy: { createdAt: "desc" },
      });
      for (const autoPromo of autoPromos) {
        const autoRes = evaluatePromoForSubtotal(autoPromo, subtotalBigInt, new Date(), {
          deliveryFeeKobo: deliveryBigInt,
          items: resolvedItems,
        });
        if (autoRes.valid) {
          const adjusted = adjustItemsAfterFlashDiscount(
            resolvedItems,
            autoPromo,
            subtotalBigInt,
            autoRes.discountKobo
          );
          evalSubtotalKobo = adjusted.postFlashSubtotalKobo;
          evalItems = adjusted.postFlashItems;
          break;
        }
      }
    } else {
      // Entering an active auto flash promo code manually is already handled automatically
      const autoRes = evaluatePromoForSubtotal(promo, subtotalBigInt, new Date(), {
        deliveryFeeKobo: deliveryBigInt,
        items: resolvedItems,
      });
      if (autoRes.valid) {
        return NextResponse.json(
          { valid: false, error: "This flash sale is already applied automatically." },
          { status: 400 }
        );
      }
    }

    const result = evaluatePromoForSubtotal(promo, evalSubtotalKobo, new Date(), {
      deliveryFeeKobo: deliveryBigInt,
      items: evalItems,
    });
    if (!result.valid) {
      return NextResponse.json({ valid: false, error: result.error }, { status: 400 });
    }

    return NextResponse.json({
      valid: true,
      code: promo.code,
      type: promo.type,
      label: result.label,
      discountKobo: result.discountKobo.toString(),
      freeShipping: result.freeShipping,
      shippingDiscountKobo: result.shippingDiscountKobo.toString(),
    });
  } catch (err) {
    console.error("Promo validation error:", err);
    return NextResponse.json({ valid: false, error: "Could not validate promo code." }, { status: 500 });
  }
}
