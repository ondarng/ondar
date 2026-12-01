import { NextRequest, NextResponse } from "next/server";
import { getCurrentMerchant } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const merchant = await getCurrentMerchant();
  if (!merchant) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [profile, reviews] = await Promise.all([
    prisma.businessProfile.findUnique({
      where: { merchantId: merchant.id },
      select: { showReviews: true, businessName: true },
    }),
    prisma.orderReview.findMany({
      where: { merchantId: merchant.id },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
  ]);

  return NextResponse.json({
    showReviews: profile?.showReviews ?? true,
    storeName: profile?.businessName || "Your Store",
    reviews: reviews.map((r) => ({
      id: r.id,
      customerName: r.customerName,
      productName: r.productName || "Order",
      rating: r.rating,
      reviewText: r.comment || "",
      date: r.createdAt.toLocaleDateString("en-NG", {
        day: "numeric",
        month: "short",
        year: "numeric",
      }),
      reply: r.merchantReply
        ? {
            storeName: profile?.businessName || "Store",
            date: (r.repliedAt || r.createdAt).toLocaleDateString("en-NG", {
              day: "numeric",
              month: "short",
              year: "numeric",
            }),
            text: r.merchantReply,
          }
        : undefined,
    })),
  });
}

export async function PATCH(req: NextRequest) {
  const merchant = await getCurrentMerchant();
  if (!merchant) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));

  if (typeof body.showReviews === "boolean") {
    await prisma.businessProfile.updateMany({
      where: { merchantId: merchant.id },
      data: { showReviews: body.showReviews },
    });
    return NextResponse.json({ showReviews: body.showReviews });
  }

  if (typeof body.reviewId === "string" && typeof body.reply === "string") {
    const cleanReply = body.reply.trim().slice(0, 500);
    if (!cleanReply) {
      return NextResponse.json({ error: "Reply text cannot be empty." }, { status: 400 });
    }
    const existing = await prisma.orderReview.findFirst({
      where: { id: body.reviewId, merchantId: merchant.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Review not found." }, { status: 404 });
    }
    const updated = await prisma.orderReview.update({
      where: { id: existing.id },
      data: {
        merchantReply: cleanReply,
        repliedAt: new Date(),
      },
    });
    return NextResponse.json({
      success: true,
      merchantReply: updated.merchantReply,
      repliedAt: updated.repliedAt?.toISOString(),
    });
  }

  return NextResponse.json({ error: "Invalid request." }, { status: 400 });
}
