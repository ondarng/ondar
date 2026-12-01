import { NextRequest, NextResponse } from "next/server";
import { getCurrentMerchant } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

function serializePromo(
  p: {
    id: string;
    code: string;
    type: string;
    value: number;
    minOrderKobo: bigint | null;
    maxUses: number | null;
    usedCount: number;
    onePerCustomer: boolean;
    isAutomatic: boolean;
    appliesToCategory: string | null;
    appliesToProductIds: string[];
    showTimer: boolean;
    bannerText: string | null;
    expiresAt: Date | null;
    isActive: boolean;
    createdAt: Date;
  },
  revenueKobo: bigint = BigInt(0)
) {
  return {
    id: p.id,
    code: p.code,
    type: p.type,
    value: p.value,
    minOrderKobo: p.minOrderKobo ? p.minOrderKobo.toString() : null,
    maxUses: p.maxUses,
    usedCount: p.usedCount,
    onePerCustomer: p.onePerCustomer,
    isAutomatic: p.isAutomatic,
    appliesToCategory: p.appliesToCategory,
    appliesToProductIds: p.appliesToProductIds,
    showTimer: p.showTimer,
    bannerText: p.bannerText,
    expiresAt: p.expiresAt ? p.expiresAt.toISOString() : null,
    isActive: p.isActive,
    revenueKobo: revenueKobo.toString(),
    createdAt: p.createdAt.toISOString(),
  };
}

export async function GET() {
  const merchant = await getCurrentMerchant();
  if (!merchant) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [promos, promoOrders, products, profile] = await Promise.all([
    prisma.promoCode.findMany({
      where: { merchantId: merchant.id },
      orderBy: { createdAt: "desc" },
    }),
    prisma.order.groupBy({
      by: ["promoCode"],
      where: {
        merchantId: merchant.id,
        promoCode: { not: null },
        orderStatus: { not: "CANCELLED" },
      },
      _sum: { totalKobo: true },
    }),
    prisma.product.findMany({
      where: { merchantId: merchant.id, status: "ACTIVE" },
      select: { id: true, name: true, category: true },
      orderBy: { name: "asc" },
    }),
    prisma.businessProfile.findUnique({
      where: { merchantId: merchant.id },
      select: { slug: true },
    }),
  ]);

  const revenueMap = new Map<string, bigint>();
  for (const row of promoOrders) {
    if (row.promoCode) {
      revenueMap.set(row.promoCode, row._sum.totalKobo ?? BigInt(0));
    }
  }

  const categoryMap = new Map<string, string>();
  for (const prod of products) {
    const c = prod.category?.trim();
    if (c && !categoryMap.has(c.toLowerCase())) {
      categoryMap.set(c.toLowerCase(), c);
    }
  }

  return NextResponse.json({
    storeSlug: profile?.slug || "",
    promos: promos.map((p) => serializePromo(p, revenueMap.get(p.code) ?? BigInt(0))),
    merchantCategories: Array.from(categoryMap.values()),
    merchantProducts: products.map((p) => ({ id: p.id, name: p.name })),
  });
}

export async function POST(req: NextRequest) {
  try {
    const merchant = await getCurrentMerchant();
    if (!merchant) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const isAutomatic = Boolean(body.isAutomatic);
    const rawCodeInput =
      typeof body.code === "string"
        ? body.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "")
        : "";
    const rawCode =
      rawCodeInput ||
      (isAutomatic ? `FLASH-${Date.now().toString(36).slice(-5).toUpperCase()}` : "");

    const type =
      body.type === "FIXED_KOBO"
        ? "FIXED_KOBO"
        : body.type === "PERCENT"
        ? "PERCENT"
        : body.type === "FREE_SHIPPING"
        ? "FREE_SHIPPING"
        : null;

    if (!rawCode || rawCode.length < 3 || rawCode.length > 24) {
      return NextResponse.json(
        { error: "Promo code must be 3–24 letters or numbers (e.g. SAVE10)." },
        { status: 400 }
      );
    }
    if (!type) {
      return NextResponse.json({ error: "Invalid discount type." }, { status: 400 });
    }

    let valueInt = 0;
    if (type !== "FREE_SHIPPING") {
      const valueNum = Number(body.value);
      if (!Number.isFinite(valueNum) || valueNum <= 0) {
        return NextResponse.json({ error: "Discount value must be greater than zero." }, { status: 400 });
      }
      if (type === "PERCENT" && (valueNum < 1 || valueNum > 100 || !Number.isInteger(valueNum))) {
        return NextResponse.json(
          { error: "Percentage discount must be a whole number between 1 and 100." },
          { status: 400 }
        );
      }
      valueInt = type === "PERCENT" ? valueNum : Math.round(valueNum);
    }

    const minOrderKobo =
      body.minOrderKobo !== undefined && body.minOrderKobo !== null && Number(body.minOrderKobo) > 0
        ? BigInt(Math.round(Number(body.minOrderKobo)))
        : null;
    const maxUses =
      body.maxUses !== undefined && body.maxUses !== null && Number(body.maxUses) > 0
        ? Math.floor(Number(body.maxUses))
        : null;
    const expiresAt =
      typeof body.expiresAt === "string" && body.expiresAt.trim()
        ? new Date(body.expiresAt)
        : null;

    if (expiresAt && Number.isNaN(expiresAt.getTime())) {
      return NextResponse.json({ error: "Invalid expiration date." }, { status: 400 });
    }

    const appliesToCategory =
      typeof body.appliesToCategory === "string" && body.appliesToCategory.trim()
        ? body.appliesToCategory.trim().slice(0, 60)
        : null;
    const appliesToProductIds = Array.isArray(body.appliesToProductIds)
      ? body.appliesToProductIds.filter((id: unknown): id is string => typeof id === "string" && id.trim().length > 0)
      : [];
    const showTimer = Boolean(body.showTimer) && Boolean(expiresAt);
    const bannerText =
      typeof body.bannerText === "string" && body.bannerText.trim()
        ? body.bannerText.trim().slice(0, 140)
        : null;

    const created = await prisma.promoCode.create({
      data: {
        merchantId: merchant.id,
        code: rawCode,
        type,
        value: valueInt,
        minOrderKobo,
        maxUses,
        onePerCustomer: Boolean(body.onePerCustomer),
        isAutomatic,
        appliesToCategory,
        appliesToProductIds,
        showTimer,
        bannerText,
        expiresAt,
      },
    });

    return NextResponse.json({ promo: serializePromo(created, BigInt(0)) }, { status: 201 });
  } catch (err: unknown) {
    const code = typeof err === "object" && err && "code" in err ? (err as { code: string }).code : "";
    if (code === "P2002") {
      return NextResponse.json({ error: "You already have a promo code with that name." }, { status: 409 });
    }
    console.error("Create promo error:", err);
    return NextResponse.json({ error: "Failed to create promo code." }, { status: 500 });
  }
}
