import { NextRequest, NextResponse } from "next/server";
import { getCurrentMerchant } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

function serializePromo(p: {
  id: string;
  code: string;
  type: string;
  value: number;
  minOrderKobo: bigint | null;
  maxUses: number | null;
  usedCount: number;
  expiresAt: Date | null;
  isActive: boolean;
  createdAt: Date;
}) {
  return {
    id: p.id,
    code: p.code,
    type: p.type,
    value: p.value,
    minOrderKobo: p.minOrderKobo ? p.minOrderKobo.toString() : null,
    maxUses: p.maxUses,
    usedCount: p.usedCount,
    expiresAt: p.expiresAt ? p.expiresAt.toISOString() : null,
    isActive: p.isActive,
    createdAt: p.createdAt.toISOString(),
  };
}

export async function GET() {
  const merchant = await getCurrentMerchant();
  if (!merchant) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const promos = await prisma.promoCode.findMany({
    where: { merchantId: merchant.id },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ promos: promos.map(serializePromo) });
}

export async function POST(req: NextRequest) {
  try {
    const merchant = await getCurrentMerchant();
    if (!merchant) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const rawCode = typeof body.code === "string" ? body.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "") : "";
    const type = body.type === "FIXED_KOBO" ? "FIXED_KOBO" : body.type === "PERCENT" ? "PERCENT" : null;

    if (!rawCode || rawCode.length < 3 || rawCode.length > 24) {
      return NextResponse.json(
        { error: "Promo code must be 3–24 letters or numbers (e.g. SAVE10)." },
        { status: 400 }
      );
    }
    if (!type) {
      return NextResponse.json({ error: "Invalid discount type." }, { status: 400 });
    }

    const valueNum = Number(body.value);
    if (!Number.isFinite(valueNum) || valueNum <= 0) {
      return NextResponse.json({ error: "Discount value must be greater than zero." }, { status: 400 });
    }
    if (type === "PERCENT" && (valueNum < 1 || valueNum > 100 || !Number.isInteger(valueNum))) {
      return NextResponse.json({ error: "Percentage discount must be a whole number between 1 and 100." }, { status: 400 });
    }

    const valueInt = type === "PERCENT" ? valueNum : Math.round(valueNum);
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

    const created = await prisma.promoCode.create({
      data: {
        merchantId: merchant.id,
        code: rawCode,
        type,
        value: valueInt,
        minOrderKobo,
        maxUses,
        expiresAt,
        isActive: true,
      },
    });

    return NextResponse.json({ promo: serializePromo(created) });
  } catch (err: any) {
    if (err?.code === "P2002") {
      return NextResponse.json({ error: "You already have a promo code with that name." }, { status: 409 });
    }
    console.error("Create promo error:", err);
    return NextResponse.json({ error: "Failed to create promo code." }, { status: 500 });
  }
}
