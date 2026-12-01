import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const storeSlug = (searchParams.get("storeSlug") || "").trim().toLowerCase();
    if (!storeSlug) {
      return NextResponse.json({ showReviews: false, reviews: [], totalReviews: 0, averageRating: 0 });
    }

    const profile = await prisma.businessProfile.findFirst({
      where: { slug: { equals: storeSlug, mode: "insensitive" } },
      select: { merchantId: true, showReviews: true, businessName: true },
    });

    if (!profile || !profile.showReviews) {
      return NextResponse.json({ showReviews: false, reviews: [], totalReviews: 0, averageRating: 0 });
    }

    const reviews = await prisma.orderReview.findMany({
      where: { merchantId: profile.merchantId },
      orderBy: { createdAt: "desc" },
      take: 20,
    });

    const totalReviews = reviews.length;
    const averageRating =
      totalReviews > 0
        ? Math.round((reviews.reduce((acc, r) => acc + r.rating, 0) / totalReviews) * 10) / 10
        : 0;

    return NextResponse.json({
      showReviews: true,
      storeName: profile.businessName,
      totalReviews,
      averageRating,
      reviews: reviews.map((r) => ({
        id: r.id,
        customerName: r.customerName,
        productName: r.productName,
        rating: r.rating,
        comment: r.comment,
        merchantReply: r.merchantReply,
        createdAt: r.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    console.error("Public reviews fetch error:", err);
    return NextResponse.json({ showReviews: false, reviews: [], totalReviews: 0, averageRating: 0 });
  }
}
