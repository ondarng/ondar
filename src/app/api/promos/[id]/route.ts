import { NextRequest, NextResponse } from "next/server";
import { getCurrentMerchant } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const merchant = await getCurrentMerchant();
  if (!merchant) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const body = await req.json().catch(() => ({}));

  const existing = await prisma.promoCode.findFirst({
    where: { id, merchantId: merchant.id },
  });
  if (!existing) {
    return NextResponse.json({ error: "Promo code not found." }, { status: 404 });
  }

  const updated = await prisma.promoCode.update({
    where: { id: existing.id },
    data: {
      isActive: typeof body.isActive === "boolean" ? body.isActive : existing.isActive,
      showTimer:
        typeof body.showTimer === "boolean"
          ? body.showTimer && Boolean(existing.expiresAt)
          : existing.showTimer,
    },
  });

  return NextResponse.json({
    promo: {
      id: updated.id,
      code: updated.code,
      isActive: updated.isActive,
      showTimer: updated.showTimer,
    },
  });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const merchant = await getCurrentMerchant();
  if (!merchant) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const deleted = await prisma.promoCode.deleteMany({
    where: { id, merchantId: merchant.id },
  });

  if (deleted.count === 0) {
    return NextResponse.json({ error: "Promo code not found." }, { status: 404 });
  }

  return NextResponse.json({ success: true });
}
