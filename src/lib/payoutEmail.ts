import { escapeHtml } from "@/lib/htmlEscape";

export async function sendPayoutChangedEmail(params: {
  toEmail: string;
  storeName: string;
  bankName: string;
  maskedAccount: string;
  accountName: string;
}) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey || !params.toEmail) return;

  const fromEmail = process.env.RESEND_FROM_EMAIL || "Ondar <noreply@ondar.ng>";
  const safeStore = escapeHtml(params.storeName);
  const safeBank = escapeHtml(params.bankName);
  const safeAccount = escapeHtml(params.maskedAccount);
  const safeName = escapeHtml(params.accountName);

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
        subject: "Your Ondar payout bank account was updated",
        html: `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; color: #171717;">
            <h2 style="margin: 0 0 12px; font-size: 20px; font-weight: 800;">Payout account updated</h2>
            <p style="margin: 0 0 14px; font-size: 14px; line-height: 1.6; color: #525252;">
              The payout bank account for <strong>${safeStore}</strong> was just updated to:
            </p>
            <div style="background: #F5F5F5; border-radius: 12px; padding: 14px 16px; margin-bottom: 16px; font-size: 13px;">
              <div><strong>Bank:</strong> ${safeBank}</div>
              <div><strong>Account:</strong> ${safeAccount}</div>
              <div><strong>Account Name:</strong> ${safeName}</div>
            </div>
            <p style="margin: 0; font-size: 12px; line-height: 1.5; color: #737373;">
              If you did not make this change, log in and reset your password immediately.
            </p>
          </div>
        `,
        text: `The payout bank account for ${params.storeName} was updated to ${params.bankName} (${params.maskedAccount}) - ${params.accountName}. If you did not make this change, reset your password immediately.`,
      }),
    });
  } catch (err) {
    console.warn("[Payout Alert] Non-fatal notification email error:", err);
  }
}
