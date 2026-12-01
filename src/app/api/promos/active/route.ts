import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { formatPromoLabel } from "@/lib/promo";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const storeSlug = (searchParams.get("storeSlug") || "").trim().toLowerCase();
    if (!storeSlug) {
      return NextResponse.json({ promo: null });
    }

    const profile = await prisma.businessProfile.findFirst({
      where: { slug: { equals: storeSlug, mode: "insensitive" } },
      select: { merchantId: true },
    });

    if (!profile) {
      return NextResponse.json({ promo: null });
    }

    const now = new Date();
    const candidates = await prisma.promoCode.findMany({
      where: {
        merchantId: profile.merchantId,
        isActive: true,
        OR: [
          { isAutomatic: true },
          { showTimer: true },
          { expiresAt: { gt: now } },
        ],
      },
      orderBy: [{ isAutomatic: "desc" }, { showTimer: "desc" }, { createdAt: "desc" }],
    });

    const active = candidates.find((p) => {
      if (p.expiresAt && p.expiresAt <= now) return false;
      if (p.maxUses !== null && p.usedCount >= p.maxUses) return false;
      return true;
    });

    if (!active) {
      return NextResponse.json({ promo: null });
    }

    return NextResponse.json({
      promo: {
        code: active.code,
        type: active.type,
        value: active.value,
        label: formatPromoLabel(active.type, active.value),
        isAutomatic: active.isAutomatic,
        showTimer: Boolean(active.expiresAt),
        expiresAt: active.expiresAt ? active.expiresAt.toISOString() : null,
        bannerText: active.bannerText,
        minOrderKobo: active.minOrderKobo ? active.minOrderKobo.toString() : null,
        appliesToCategory: active.appliesToCategory,
      },
    });
  } catch (err) {
    console.error("Active promo fetch error:", err);
    return NextResponse.json({ promo: null });
  }
}
