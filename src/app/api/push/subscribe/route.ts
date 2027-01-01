import { NextRequest, NextResponse } from "next/server";
import { getCurrentMerchant } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/apiError";

export async function GET(req: NextRequest) {
  try {
    const merchant = await getCurrentMerchant();
    if (!merchant) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const endpoint = req.nextUrl.searchParams.get("endpoint");
    const count = await prisma.pushSubscription.count({
      where: {
        merchantId: merchant.id,
        ...(endpoint ? { endpoint } : {}),
      },
    });

    return NextResponse.json({
      subscribed: count > 0,
      count,
      vapidPublicKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() || null,
    });
  } catch (error) {
    return handleApiError(error, "GET /api/push/subscribe error:");
  }
}

export async function POST(req: NextRequest) {
  try {
    const merchant = await getCurrentMerchant();
    if (!merchant) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    const endpoint = typeof body?.endpoint === "string" ? body.endpoint.trim() : "";
    const p256dh = typeof body?.keys?.p256dh === "string" ? body.keys.p256dh.trim() : "";
    const auth = typeof body?.keys?.auth === "string" ? body.keys.auth.trim() : "";

    if (!endpoint || !p256dh || !auth) {
      return NextResponse.json(
        { error: "Invalid push subscription payload." },
        { status: 400 }
      );
    }

    const userAgent = req.headers.get("user-agent")?.slice(0, 255) || null;

    await prisma.pushSubscription.upsert({
      where: { endpoint },
      create: {
        merchantId: merchant.id,
        endpoint,
        p256dh,
        auth,
        userAgent,
      },
      update: {
        merchantId: merchant.id,
        p256dh,
        auth,
        userAgent,
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error, "POST /api/push/subscribe error:");
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const merchant = await getCurrentMerchant();
    if (!merchant) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const endpoint = typeof body?.endpoint === "string" ? body.endpoint.trim() : "";

    await prisma.pushSubscription.deleteMany({
      where: {
        merchantId: merchant.id,
        ...(endpoint ? { endpoint } : {}),
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error, "DELETE /api/push/subscribe error:");
  }
}
