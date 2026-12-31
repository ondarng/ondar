import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { formatTrackingCode, parseTrackingCode } from "@/lib/trackingCode";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const storeSlug = (searchParams.get("storeSlug") || "").trim().toLowerCase();
    const rawCode = (searchParams.get("code") || "").trim();

    if (!storeSlug) {
      return NextResponse.json({ error: "Store is required." }, { status: 400 });
    }

    const parsed = parseTrackingCode(rawCode);
    if (!parsed) {
      return NextResponse.json(
        { error: "Enter a valid tracking code (e.g. OND-1005-7F3A)." },
        { status: 400 }
      );
    }

    const profile = await prisma.businessProfile.findFirst({
      where: { slug: { equals: storeSlug, mode: "insensitive" } },
      select: { merchantId: true, slug: true },
    });

    if (!profile) {
      return NextResponse.json({ error: "Store not found." }, { status: 404 });
    }

    let order: { orderNumber: number; publicToken: string } | null = null;
    if (parsed.kind === "code") {
      const candidate = await prisma.order.findFirst({
        where: {
          merchantId: profile.merchantId,
          orderNumber: parsed.orderNumber,
        },
        select: { orderNumber: true, publicToken: true },
      });
      if (candidate) {
        const normalizedToken = candidate.publicToken
          .replace(/[^a-zA-Z0-9]/g, "")
          .toUpperCase();
        if (normalizedToken.startsWith(parsed.tokenPrefix)) {
          order = candidate;
        }
      }
    } else {
      order = await prisma.order.findFirst({
        where: {
          merchantId: profile.merchantId,
          publicToken: parsed.rawToken,
        },
        select: { orderNumber: true, publicToken: true },
      });
    }

    if (!order) {
      return NextResponse.json(
        { error: "No order matched that tracking code. Please check and try again." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      trackingCode: formatTrackingCode(order.orderNumber, order.publicToken),
      publicToken: order.publicToken,
      trackingUrl: `/s/${profile.slug}/order/${order.publicToken}`,
    });
  } catch (err) {
    console.error("Order lookup error:", err);
    return NextResponse.json(
      { error: "Could not look up order right now." },
      { status: 500 }
    );
  }
}
