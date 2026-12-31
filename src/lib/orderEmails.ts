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

export interface CustomerOrderTrackingParams {
  toEmail?: string | null;
  storeName: string;
  orderNumber: number;
  totalKobo: bigint;
  customerName: string;
  deliveryType: string;
  deliveryArea?: string | null;
  trackingUrl: string;
  trackingCode?: string;
  trackPageUrl?: string;
  paymentRoute: string;
  bankDetails?: {
    bankName: string;
    accountNumber: string;
    accountName: string;
  } | null;
  itemSummaries?: Array<{ name: string; quantity: number }>;
}

async function sendResendEmail(params: {
  toEmail?: string | null;
  subject: string;
  html: string;
  text: string;
}): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey || !params.toEmail || !params.toEmail.includes("@")) {
    return;
  }

  const fromEmail = process.env.RESEND_ORDER_FROM_EMAIL || "Ondar Orders <order@ondar.ng>";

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
        subject: params.subject,
        html: params.html,
        text: params.text,
      }),
    });
  } catch (err) {
    console.warn("[order@ondar.ng] Non-fatal email alert warning:", err);
  }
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

export function buildCustomerOrderTrackingHtml(params: CustomerOrderTrackingParams): {
  subject: string;
  html: string;
  text: string;
} {
  const totalNaira = Math.round(Number(params.totalKobo) / 100).toLocaleString("en-NG");
  const safeStoreName = escapeHtml(params.storeName);
  const safeCustomerName = escapeHtml(params.customerName);
  const safeDeliveryArea = escapeHtml(params.deliveryArea);
  const safeTrackingUrl = escapeHtml(params.trackingUrl);
  const safeTrackingCode = params.trackingCode ? escapeHtml(params.trackingCode) : "";
  const safeTrackPageUrl = params.trackPageUrl ? escapeHtml(params.trackPageUrl) : "";

  const subject = `Your order #OND-${params.orderNumber} from ${params.storeName} — Tracking & Receipt`;

  const itemsHtml =
    params.itemSummaries && params.itemSummaries.length > 0
      ? `<ul style="margin: 12px 0; padding-left: 18px; color: #404040; font-size: 13px;">${params.itemSummaries
          .map((it) => `<li>${it.quantity}× ${escapeHtml(it.name)}</li>`)
          .join("")}</ul>`
      : "";

  const bankHtml =
    params.paymentRoute === "BANK_TRANSFER" && params.bankDetails
      ? `<div style="background: #ECFDF5; border: 1px solid #A7F3D0; border-radius: 12px; padding: 14px 16px; margin-bottom: 16px; font-size: 13px; color: #065F46;">
          <div style="font-weight: 800; margin-bottom: 4px;">Bank Transfer Details (held for ${CONFIG.HOLD_HOURS}h)</div>
          <div><strong>Bank:</strong> ${escapeHtml(params.bankDetails.bankName)}</div>
          <div><strong>Account Number:</strong> ${escapeHtml(params.bankDetails.accountNumber)}</div>
          <div><strong>Account Name:</strong> ${escapeHtml(params.bankDetails.accountName)}</div>
        </div>`
      : "";

  const html = `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; color: #171717;">
            <p style="margin: 0 0 6px; font-size: 11px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; color: #00A859;">
              ${safeStoreName} · #OND-${params.orderNumber}
            </p>
            <h2 style="margin: 0 0 10px; font-size: 20px; font-weight: 800;">Thanks for your order, ${safeCustomerName}!</h2>
            <p style="margin: 0 0 14px; font-size: 14px; line-height: 1.6; color: #525252;">
              Your order #OND-${params.orderNumber} has been placed and your items are reserved for ${CONFIG.HOLD_HOURS} hours. Use your tracking code or link below anytime to track your order status and view your receipt.
            </p>
            ${
              safeTrackingCode
                ? `<div style="background: #FAF9F6; border: 1px dashed #D4D4D4; border-radius: 12px; padding: 12px 16px; margin-bottom: 14px; text-align: center;">
                    <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #737373;">Your Tracking Code</div>
                    <div style="font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 18px; font-weight: 800; letter-spacing: 0.08em; color: #171717; margin-top: 4px;">${safeTrackingCode}</div>
                    ${
                      safeTrackPageUrl
                        ? `<div style="font-size: 11px; color: #737373; margin-top: 4px;">Enter anytime at <a href="${safeTrackPageUrl}" style="color: #00A859; font-weight: 600; text-decoration: none;">${safeTrackPageUrl}</a></div>`
                        : ""
                    }
                  </div>`
                : ""
            }
            <div style="background: #F5F5F5; border-radius: 12px; padding: 14px 16px; margin-bottom: 16px; font-size: 13px;">
              <div><strong>Total:</strong> ₦${totalNaira}</div>
              <div><strong>Fulfilment:</strong> ${
                params.deliveryType === "pickup"
                  ? "Pickup"
                  : `Delivery${safeDeliveryArea ? ` (${safeDeliveryArea})` : ""}`
              }</div>
              ${itemsHtml}
            </div>
            ${bankHtml}
            <a href="${safeTrackingUrl}" style="display: inline-block; background-color: #00A859; color: #ffffff; text-decoration: none; font-weight: 700; font-size: 14px; padding: 12px 22px; border-radius: 12px;">
              Track Order &amp; View Receipt
            </a>
          </div>
        `;

  const text = `Thanks for your order #OND-${params.orderNumber} from ${params.storeName}!\nTotal: ₦${totalNaira}${
    params.trackingCode ? `\nTracking Code: ${params.trackingCode}` : ""
  }\nTrack your order & receipt: ${params.trackingUrl}`;

  return { subject, html, text };
}

/**
 * Sends a fast, non-fatal merchant alert email from order@ondar.ng via Resend.
 */
export async function sendMerchantOrderAlertEmail(params: MerchantOrderAlertParams): Promise<void> {
  const { subject, html, text } = buildMerchantOrderAlertHtml(params);
  await sendResendEmail({
    toEmail: params.toEmail,
    subject,
    html,
    text,
  });
}

/**
 * Sends the customer their order tracking & receipt link via Resend.
 */
export async function sendCustomerOrderTrackingEmail(
  params: CustomerOrderTrackingParams
): Promise<void> {
  const { subject, html, text } = buildCustomerOrderTrackingHtml(params);
  await sendResendEmail({
    toEmail: params.toEmail,
    subject,
    html,
    text,
  });
}
