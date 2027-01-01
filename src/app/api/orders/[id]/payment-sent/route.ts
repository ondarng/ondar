import { handleApiError } from '@/lib/apiError';
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { CONFIG } from "@/lib/config";
import { sendMerchantOrderAlertEmail } from "@/lib/orderEmails";
import { sendPushToMerchant } from "@/lib/pushNotifications";
import { getRequestOrigin } from "@/lib/urls";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json().catch(() => ({}));
    const { publicToken, senderName } = body;
    const cleanSenderName =
      typeof senderName === "string" && senderName.trim() ? senderName.trim().slice(0, 80) : "";

    if (!id) {
      return NextResponse.json({ error: "Order ID required" }, { status: 400 });
    }

    // This route is customer-facing. An order ID alone must never be enough
    // to extend a stock hold for another customer's order.
    if (typeof publicToken !== "string" || !publicToken) {
      return NextResponse.json({ error: "Order access token required" }, { status: 401 });
    }

    // Verify order exists and matches public token
    const order = await prisma.order.findUnique({
      where: { id },
      include: {
        merchant: {
          include: {
            businessProfile: true,
          },
        },
      },
    });

    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    if (order.publicToken !== publicToken) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    // Must be in AWAITING_PAYMENT to transition to PAYMENT_SENT
    if (order.orderStatus !== "AWAITING_PAYMENT") {
      return NextResponse.json(
        {
          error: `Cannot mark payment sent from status: ${order.orderStatus}`,
          currentStatus: order.orderStatus,
        },
        { status: 400 }
      );
    }

    const now = new Date();
    if (order.holdExpiresAt && order.holdExpiresAt <= now) {
      return NextResponse.json(
        { error: "The payment hold for this order has expired. Please place a new order." },
        { status: 409 }
      );
    }

    // Calculate locked hold from CONFIG.HOLD_HOURS while vendor verifies claimed payment
    const holdUntil = new Date(Date.now() + CONFIG.HOLD_HOURS * 60 * 60 * 1000);

    const updated = await prisma.$transaction(async (tx) => {
      const claim = await tx.order.updateMany({
        where: {
          id,
          orderStatus: "AWAITING_PAYMENT",
          OR: [{ holdExpiresAt: null }, { holdExpiresAt: { gt: now } }],
        },
        data: {
          orderStatus: "PAYMENT_SENT",
          paymentSentAt: now,
          holdExpiresAt: holdUntil,
        },
      });

      if (claim.count === 0) {
        return false;
      }

      await tx.orderEvent.create({
        data: {
          orderId: id,
          fromStatus: "AWAITING_PAYMENT",
          toStatus: "PAYMENT_SENT",
          actor: "customer",
          note: cleanSenderName
            ? `Customer tapped 'I have sent the payment' via bank transfer. Sender name: ${cleanSenderName}.`
            : "Customer tapped 'I have sent the payment' via bank transfer.",
        },
      });

      return true;
    });

    if (!updated) {
      return NextResponse.json(
        {
          error: "Order is no longer awaiting payment (it may have expired or been cancelled).",
        },
        { status: 409 }
      );
    }

    const origin = process.env.NEXT_PUBLIC_APP_URL || getRequestOrigin(req);
    await Promise.all([
      sendMerchantOrderAlertEmail({
        toEmail: order.merchant?.email,
        storeName: order.merchant?.businessProfile?.businessName || "Your Ondar store",
        orderNumber: order.orderNumber,
        totalKobo: order.totalKobo,
        customerName: order.customerName,
        customerPhone: order.customerPhone,
        deliveryType: order.deliveryType,
        deliveryArea: order.deliveryArea,
        type: "PAYMENT_CLAIMED",
        senderName: cleanSenderName || undefined,
        ordersUrl: `${origin.replace(/\/$/, "")}/orders`,
      }),
      sendPushToMerchant(order.merchantId, {
        title: `Transfer Sent — Order #${order.orderNumber}`,
        body: `${cleanSenderName || order.customerName} marked ₦${(Number(order.totalKobo) / 100).toLocaleString("en-NG")} as transferred. Tap to confirm.`,
        url: "/orders",
        tag: `payment-sent-${order.id}`,
      }),
    ]);

    return NextResponse.json({
      success: true,
      orderStatus: "PAYMENT_SENT",
      holdExpiresAt: holdUntil,
      paymentSentAt: now,
    });
  } catch (error: any) {
    return handleApiError(error, "Payment sent update error:", error?.message || "Internal server error");
  }
}
