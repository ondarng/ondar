import { CONFIG } from "@/lib/config";
import { escapeHtml } from "@/lib/htmlEscape";

export interface MerchantOrderAlertParams {
  toEmail?: string | null;
  storeName: string;
  orderNumber: number;
  totalKobo: bigint;
  customerName: string;
  customerPhone: string;
  deliveryType: string;
  deliveryArea?: string | null;
  type: "NEW_ORDER" | "PAYMENT_CLAIMED";
  senderName?: string;
  ordersUrl: string;
  itemSummaries?: Array<{ name: string; quantity: number }>;
}

export function buildMerchantOrderAlertHtml(params: MerchantOrderAlertParams): {
  subject: string;
  html: string;
  text: string;
} {
  const totalNaira = Math.round(Number(params.totalKobo) / 100).toLocaleString("en-NG");
  const isPaymentClaim = params.type === "PAYMENT_CLAIMED";

  const safeStoreName = escapeHtml(params.storeName);
  const safeCustomerName = escapeHtml(params.customerName);
  const safeCustomerPhone = escapeHtml(params.customerPhone);
  const safeSenderName = escapeHtml(params.senderName);
  const safeDeliveryArea = escapeHtml(params.deliveryArea);
  const safeOrdersUrl = escapeHtml(params.ordersUrl);

  const subject = isPaymentClaim
    ? `Transfer claimed on #OND-${params.orderNumber} — ₦${totalNaira}`
    : `New order #OND-${params.orderNumber} — ₦${totalNaira} from ${params.customerName}`;

  const heading = isPaymentClaim
    ? "Customer says they sent payment"
    : "You have a new order!";

  const htmlSubtext = isPaymentClaim
    ? `${safeCustomerName} tapped "I have sent the payment" for Order #OND-${params.orderNumber}${
        safeSenderName ? ` (Sender name: ${safeSenderName})` : ""
      }. Check your bank app and confirm receipt in Ondar.`
    : `${safeCustomerName} (${safeCustomerPhone}) just placed Order #OND-${params.orderNumber} on ${safeStoreName}. Stock is held for ${CONFIG.HOLD_HOURS} hours while waiting for payment.`;

  const textSubtext = isPaymentClaim
    ? `${params.customerName} tapped "I have sent the payment" for Order #OND-${params.orderNumber}${
        params.senderName ? ` (Sender name: ${params.senderName})` : ""
      }. Check your bank app and confirm receipt in Ondar.`
    : `${params.customerName} (${params.customerPhone}) just placed Order #OND-${params.orderNumber} on ${params.storeName}. Stock is held for ${CONFIG.HOLD_HOURS} hours while waiting for payment.`;

  const itemsHtml =
    params.itemSummaries && params.itemSummaries.length > 0
      ? `<ul style="margin: 12px 0; padding-left: 18px; color: #404040; font-size: 13px;">${params.itemSummaries
          .map((it) => `<li>${it.quantity}× ${escapeHtml(it.name)}</li>`)
          .join("")}</ul>`
      : "";

  const html = `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; color: #171717;">
            <p style="margin: 0 0 6px; font-size: 11px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; color: #00A859;">
              ${safeStoreName} · #OND-${params.orderNumber}
            </p>
            <h2 style="margin: 0 0 12px; font-size: 20px; font-weight: 800;">${heading}</h2>
            <p style="margin: 0 0 14px; font-size: 14px; line-height: 1.6; color: #525252;">
              ${htmlSubtext}
            </p>
            <div style="background: #F5F5F5; border-radius: 12px; padding: 14px 16px; margin-bottom: 16px; font-size: 13px;">
              <div><strong>Amount:</strong> ₦${totalNaira}</div>
              <div><strong>Fulfilment:</strong> ${
                params.deliveryType === "pickup"
                  ? "Pickup"
                  : `Delivery${safeDeliveryArea ? ` (${safeDeliveryArea})` : ""}`
              }</div>
              ${itemsHtml}
            </div>
            <a href="${safeOrdersUrl}" style="display: inline-block; background-color: #00A859; color: #ffffff; text-decoration: none; font-weight: 700; font-size: 14px; padding: 12px 22px; border-radius: 12px;">
              Open Orders Dashboard
            </a>
          </div>
        `;

  const text = `${heading}\n\n${textSubtext}\nAmount: ₦${totalNaira}\nOpen Orders: ${params.ordersUrl}`;

  return { subject, html, text };
}

/**
 * Sends a fast, non-fatal merchant alert email from order@ondar.ng via Resend.
 */
export async function sendMerchantOrderAlertEmail(params: MerchantOrderAlertParams): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey || !params.toEmail || !params.toEmail.includes("@")) {
    return;
  }

  const fromEmail = process.env.RESEND_ORDER_FROM_EMAIL || "Ondar Orders <order@ondar.ng>";
  const { subject, html, text } = buildMerchantOrderAlertHtml(params);

  try {
    await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(2500),
      body: JSON.stringify({
        from: fromEmail,
        to: [params.toEmail],
        subject,
        html,
        text,
      }),
    });
  } catch (err) {
    console.warn("[order@ondar.ng] Non-fatal email alert warning:", err);
  }
}
