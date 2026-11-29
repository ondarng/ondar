import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { evaluatePromoForSubtotal } from "@/lib/promo";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { storeSlug, code, subtotalKobo } = body;

    if (typeof storeSlug !== "string" || typeof code !== "string" || !code.trim()) {
      return NextResponse.json({ valid: false, error: "Please enter a promo code." }, { status: 400 });
    }

    const cleanSlug = storeSlug.trim().toLowerCase();
    const cleanCode = code.trim().toUpperCase();
    const subtotalBigInt = BigInt(Math.max(0, Math.round(Number(subtotalKobo || 0))));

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

    const result = evaluatePromoForSubtotal(promo, subtotalBigInt);
    if (!result.valid) {
      return NextResponse.json({ valid: false, error: result.error }, { status: 400 });
    }

    return NextResponse.json({
      valid: true,
      code: promo.code,
      label: result.label,
      discountKobo: result.discountKobo.toString(),
    });
  } catch (err) {
    console.error("Promo validation error:", err);
    return NextResponse.json({ valid: false, error: "Could not validate promo code." }, { status: 500 });
  }
}
