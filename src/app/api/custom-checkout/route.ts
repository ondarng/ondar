import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { handleApiError } from "@/lib/apiError";
import { getCurrentMerchant } from "@/lib/auth";
import { extractIdempotencyKey } from "@/lib/idempotency";
import { prisma } from "@/lib/prisma";
import { getCustomCheckoutUrl } from "@/lib/urls";

class CustomCheckoutValidationError extends Error {}

export async function POST(req: NextRequest) {
  try {
    const merchant = await getCurrentMerchant();
    if (!merchant) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { items = [], note = "", customerConfig = null } = body; // items: Array of { productId, variantId?, name, agreedPriceKobo, quantity }
    const idempotencyKey = extractIdempotencyKey(req, body);

    if (!items || items.length === 0) {
      return NextResponse.json({ error: "At least one item is required" }, { status: 400 });
    }

    // 24-hour expiry for Custom Checkout per PRD CHK-04
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    // Calculate total agreed price
    let totalKobo = BigInt(0);
    for (const item of items) {
      const parsedPrice = Number(item.agreedPriceKobo);
      const quantity = Number(item.quantity);
      if (!Number.isFinite(parsedPrice) || parsedPrice < 0 || !Number.isSafeInteger(quantity) || quantity <= 0) {
        return NextResponse.json({ error: "Custom checkout prices must be non-negative and quantities must be whole numbers above zero." }, { status: 400 });
      }
      const price = BigInt(Math.round(parsedPrice));
      totalKobo += price * BigInt(quantity);
    }

    // Transaction: reserve stock (including variant stock) for 24 hours & create link
    let txResult: { link: any; deduplicated: boolean };
    try {
      txResult = await prisma.$transaction(async (tx) => {
        if (idempotencyKey && tx.customCheckoutLink?.findFirst) {
          const existing = await tx.customCheckoutLink.findFirst({
            where: { merchantId: merchant.id, idempotencyKey },
          });
          if (existing) {
            return { link: existing, deduplicated: true };
          }
        }
        // 1. Reserve stock for each item for 24 hours
      for (const item of items) {
        const quantity = Number(item.quantity);
        if (!Number.isSafeInteger(quantity) || quantity <= 0 || typeof item.productId !== "string") {
          throw new Error("Each custom checkout item needs a product and a whole quantity above zero.");
        }
        const product = await tx.product.findFirst({
          where: { id: item.productId, merchantId: merchant.id },
          include: { variants: true },
        });
        if (!product) {
          throw new Error("A selected product does not belong to this store.");
        }
        if (product.variants && product.variants.length > 0 && !item.variantId) {
          throw new CustomCheckoutValidationError(`Please select a variant for ${product.name}.`);
        }
        const variant = item.variantId
          ? product.variants.find((v) => v.id === item.variantId)
          : undefined;
        if (item.variantId && !variant) {
          throw new Error("Selected product variant is unavailable.");
        }

        if (variant && product.trackStock) {
          const varAvailable = Math.max(0, variant.stockOnHand - variant.stockReserved);
          if (varAvailable < quantity) {
            throw new Error(`Insufficient stock for ${product.name} (${variant.title}). Available: ${varAvailable}`);
          }
          await tx.productVariant.update({
            where: { id: variant.id },
            data: { stockReserved: { increment: quantity } },
          });
        }

        const beforeOnHand = product.stockOnHand;
        const beforeReserved = product.stockReserved;
        const beforeAvailable = Math.max(0, beforeOnHand - beforeReserved);

        if (product.trackStock && beforeAvailable < quantity) {
          throw new Error(`Insufficient stock for ${item.name}. Available: ${beforeAvailable}`);
        }

        const afterReserved = beforeReserved + quantity;
        const afterAvailable = Math.max(0, beforeOnHand - afterReserved);

        if (product.trackStock) {
          await tx.product.update({
            where: { id: item.productId },
            data: { stockReserved: afterReserved },
          });

          await tx.stockAudit.create({
            data: {
              productId: item.productId,
              changeQty: quantity,
              beforeAvailable,
              afterAvailable,
              beforeOnHand,
              afterOnHand: beforeOnHand,
              beforeReserved,
              afterReserved,
              reason: "RESERVE_HOLD",
              referenceId: "Custom Checkout Hold",
              note: `24-hour stock hold for Custom Checkout link.`,
              actor: "merchant",
            },
          });
        }
      }

      // 2. Create CustomCheckoutLink
      const created = await tx.customCheckoutLink.create({
        data: {
          merchantId: merchant.id,
          note: note.trim() || null,
          totalKobo,
          items,
          customerConfig: customerConfig && typeof customerConfig === "object" ? customerConfig : Prisma.JsonNull,
          expiresAt,
          idempotencyKey: idempotencyKey || null,
        },
      });
      return { link: created, deduplicated: false };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (txErr: any) {
      if (idempotencyKey && txErr?.code === "P2002" && prisma.customCheckoutLink?.findFirst) {
        const winner = await prisma.customCheckoutLink.findFirst({
          where: { merchantId: merchant.id, idempotencyKey },
        });
        if (winner) {
          txResult = { link: winner, deduplicated: true };
        } else {
          throw txErr;
        }
      } else {
        throw txErr;
      }
    }

    const { link, deduplicated } = txResult;

    const profile = await prisma.businessProfile.findUnique({
      where: { merchantId: merchant.id },
      select: { slug: true },
    });

    const storeSlug = profile?.slug || "shop";
    const host = req.headers.get("x-forwarded-host") || req.headers.get("host") || "localhost:3000";
    const proto = req.headers.get("x-forwarded-proto") || (host.includes("localhost") ? "http" : "https");
    const linkUrls = getCustomCheckoutUrl(storeSlug, link.token, host, proto);

    return NextResponse.json({
      success: true,
      deduplicated,
      token: link.token,
      checkoutUrl: linkUrls.fullUrl,
      fullCheckoutUrl: linkUrls.fullUrl,
      displayCheckoutUrl: linkUrls.displayUrl,
      expiresAt: link.expiresAt.toISOString(),
      totalKobo: link.totalKobo.toString(),
    });
  } catch (error: unknown) {
    if (error instanceof CustomCheckoutValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return handleApiError(error, "Custom checkout link creation error", "Failed to create custom checkout link");
  }
}
