import * as webpush from "web-push";
import { prisma } from "@/lib/prisma";

export interface PushNotificationPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
}

let vapidConfigured = false;

function ensureVapidConfigured(): boolean {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
  const subject = process.env.VAPID_SUBJECT?.trim() || "mailto:support@ondar.ng";

  if (!publicKey || !privateKey) {
    return false;
  }

  if (!vapidConfigured) {
    webpush.setVapidDetails(subject, publicKey, privateKey);
    vapidConfigured = true;
  }

  return true;
}

/**
 * Send a Web Push notification to all subscribed devices for a merchant.
 * Automatically prunes expired (404/410) subscriptions and never throws.
 */
export async function sendPushToMerchant(
  merchantId: string,
  payload: PushNotificationPayload
): Promise<void> {
  try {
    if (!merchantId || !ensureVapidConfigured()) {
      return;
    }

    const subscriptions = await prisma.pushSubscription.findMany({
      where: { merchantId },
      select: { id: true, endpoint: true, p256dh: true, auth: true },
    });

    if (subscriptions.length === 0) {
      return;
    }

    const body = JSON.stringify({
      title: payload.title,
      body: payload.body,
      url: payload.url || "/orders",
      tag: payload.tag || "ondar-order-alert",
      icon: "/ondar-icon.png",
    });

    const staleIds: string[] = [];

    await Promise.allSettled(
      subscriptions.map(async (sub) => {
        try {
          await webpush.sendNotification(
            {
              endpoint: sub.endpoint,
              keys: { p256dh: sub.p256dh, auth: sub.auth },
            },
            body
          );
        } catch (err: any) {
          const status = err?.statusCode;
          if (status === 404 || status === 410) {
            staleIds.push(sub.id);
          } else {
            console.error("[Push] Failed to send notification:", err?.message || err);
          }
        }
      })
    );

    if (staleIds.length > 0) {
      await prisma.pushSubscription.deleteMany({
        where: { id: { in: staleIds } },
      });
    }
  } catch (err) {
    console.error("[Push] sendPushToMerchant error:", err);
  }
}
