import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

function toPublicCustomerName(fullName: string): string {
  const parts = (fullName || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "Verified Buyer";
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const body = await req.json().catch(() => ({}));
    const ratingNum = Number(body.rating);
    const comment = typeof body.comment === "string" ? body.comment.trim().slice(0, 500) : "";

    if (!Number.isInteger(ratingNum) || ratingNum < 1 || ratingNum > 5) {
      return NextResponse.json(
        { error: "Please select a star rating between 1 and 5." },
        { status: 400 }
      );
    }

    const order = await prisma.order.findUnique({
      where: { publicToken: token },
      include: {
        lines: { take: 1 },
        review: true,
        merchant: {
          include: {
            businessProfile: { select: { showReviews: true } },
          },
        },
      },
    });

    if (!order) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    if (order.merchant.businessProfile?.showReviews === false) {
      return NextResponse.json(
        { error: "Reviews are currently turned off for this store." },
        { status: 403 }
      );
    }

    if (order.orderStatus !== "COMPLETED") {
      return NextResponse.json(
        { error: "You can leave a review after your order is marked completed." },
        { status: 400 }
      );
    }

    if (order.review) {
      return NextResponse.json(
        { error: "You have already reviewed this order." },
        { status: 409 }
      );
    }

    const created = await prisma.orderReview.create({
      data: {
        merchantId: order.merchantId,
        orderId: order.id,
        customerName: toPublicCustomerName(order.customerName),
        productName: order.lines[0]?.name || "Store Order",
        rating: ratingNum,
        comment: comment || null,
      },
    });

    return NextResponse.json(
      {
        review: {
          id: created.id,
          customerName: created.customerName,
          productName: created.productName,
          rating: created.rating,
          comment: created.comment,
          merchantReply: created.merchantReply,
          createdAt: created.createdAt.toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Create order review error:", err);
    return NextResponse.json({ error: "Failed to submit review." }, { status: 500 });
  }
}
