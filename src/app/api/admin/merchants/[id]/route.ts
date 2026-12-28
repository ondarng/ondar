import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/apiError";
import { isAdminAuthenticated } from "@/lib/adminAuth";
import { createStoreClaimToken } from "@/lib/claimToken";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const isAuth = await isAdminAuthenticated();
    if (!isAuth) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    if (!id || typeof id !== "string") {
      return NextResponse.json({ success: false, error: "Merchant ID required" }, { status: 400 });
    }

    const body = await req.json().catch(() => ({}));

    if (body.action === "GENERATE_CLAIM_LINK") {
      const merchant = await prisma.merchant.findUnique({
        where: { id },
        select: {
          id: true,
          email: true,
          businessProfile: { select: { businessName: true, slug: true } },
        },
      });
      if (!merchant) {
        return NextResponse.json({ success: false, error: "Merchant not found" }, { status: 404 });
      }
      const claimToken = createStoreClaimToken(merchant.id, merchant.email, 14);
      const baseUrl =
        process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") || "https://ondar.ng";
      const claimUrl = `${baseUrl}/claim?token=${encodeURIComponent(claimToken)}`;
      return NextResponse.json({
        success: true,
        claimToken,
        claimUrl,
        businessName: merchant.businessProfile?.businessName || "Your Store",
        slug: merchant.businessProfile?.slug || null,
      });
    }

    const updateData: { plan?: string; paidUntil?: Date | null } = {};

    if (body.action === "MARK_PAID_30_DAYS") {
      const now = new Date();
      let baseDate = now;
      if (prisma.merchant?.findUnique) {
        const existing = await prisma.merchant.findUnique({
          where: { id },
          select: { paidUntil: true },
        });
        if (existing?.paidUntil && existing.paidUntil.getTime() > now.getTime()) {
          baseDate = existing.paidUntil;
        }
      }
      updateData.plan = "PAID";
      updateData.paidUntil = new Date(baseDate.getTime() + 30 * 24 * 60 * 60 * 1000);
    }

    if (body.plan !== undefined) {
      if (typeof body.plan !== "string" || !body.plan.trim()) {
        return NextResponse.json({ success: false, error: "Invalid plan" }, { status: 400 });
      }
      updateData.plan = body.plan.trim().toUpperCase().slice(0, 32);
    }

    if (body.paidUntil !== undefined) {
      if (body.paidUntil === null || body.paidUntil === "") {
        updateData.paidUntil = null;
      } else {
        const parsed = new Date(String(body.paidUntil));
        if (Number.isNaN(parsed.getTime())) {
          return NextResponse.json({ success: false, error: "Invalid paidUntil date" }, { status: 400 });
        }
        updateData.paidUntil = parsed;
      }
    }

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json({ success: false, error: "No billing fields provided" }, { status: 400 });
    }

    const updated = await prisma.merchant.update({
      where: { id },
      data: updateData,
      select: {
        id: true,
        plan: true,
        trialEndsAt: true,
        paidUntil: true,
      },
    });

    return NextResponse.json({
      success: true,
      merchant: {
        id: updated.id,
        plan: updated.plan,
        trialEndsAt: updated.trialEndsAt.toISOString(),
        paidUntil: updated.paidUntil ? updated.paidUntil.toISOString() : null,
      },
    });
  } catch (err) {
    console.error("Admin update merchant billing error:", err);
    return NextResponse.json(
      { success: false, error: "Failed to update merchant billing" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const isAuth = await isAdminAuthenticated();
    if (!isAuth) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    if (!id || typeof id !== "string") {
      return NextResponse.json({ success: false, error: "Merchant ID required" }, { status: 400 });
    }

    const merchant = await prisma.merchant.findUnique({
      where: { id },
      select: { id: true, email: true },
    });

    if (!merchant) {
      return NextResponse.json({ success: false, error: "Merchant not found" }, { status: 404 });
    }

    // Cleanly delete all associated data
    // 1. Order details
    await prisma.orderEvent.deleteMany({ where: { order: { merchantId: id } } });
    await prisma.orderLine.deleteMany({ where: { order: { merchantId: id } } });
    await prisma.paymentAttempt.deleteMany({ where: { merchantId: id } });
    await prisma.order.deleteMany({ where: { merchantId: id } });

    // 2. Product details
    await prisma.stockAudit.deleteMany({ where: { product: { merchantId: id } } });
    await prisma.productImage.deleteMany({ where: { product: { merchantId: id } } });
    await prisma.productVariant.deleteMany({ where: { product: { merchantId: id } } });
    await prisma.product.deleteMany({ where: { merchantId: id } });

    // 3. Other relations
    await prisma.customCheckoutLink.deleteMany({ where: { merchantId: id } });
    await prisma.shippingRate.deleteMany({ where: { merchantId: id } });
    await prisma.customer.deleteMany({ where: { merchantId: id } });
    await prisma.orderCounter.deleteMany({ where: { merchantId: id } });
    await prisma.businessProfile.deleteMany({ where: { merchantId: id } });
    await prisma.payoutAccount.deleteMany({ where: { merchantId: id } });
    await prisma.merchantPaymentConfig.deleteMany({ where: { merchantId: id } });

    // 4. Delete the Merchant
    await prisma.merchant.delete({ where: { id } });

    return NextResponse.json({ success: true, message: `Merchant ${merchant.email} deleted.` });
  } catch (err: unknown) {
    return handleApiError(err, "Admin delete merchant error", "Failed to delete merchant", {
      success: false,
    });
  }
}
