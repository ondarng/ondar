import { escapeHtml } from "@/lib/htmlEscape";
import { ONDAR_SUPPORT_DISPLAY_PHONE, ONDAR_SUPPORT_EMAIL, getSupportWhatsappUrl } from "@/lib/constants";

export interface AdminEmailPreset {
  id: string;
  label: string;
  subject: string;
  heading: string;
  body: string;
  ctaLabel: string;
  ctaUrl: string;
}

export const ADMIN_EMAIL_PRESETS: AdminEmailPreset[] = [
  {
    id: "support_checkin",
    label: "Support Check-in",
    subject: "Quick check-in from Ondar — how is {{storeName}} going?",
    heading: "Need any help with {{storeName}}?",
    body: "Hi there,\n\nWe noticed you started setting up {{storeName}} on Ondar and wanted to check in.\n\nIf you need help adding products, setting up delivery fees, or sharing your store link with customers, just reply to this email or message us on WhatsApp — a real person will help you get live.",
    ctaLabel: "Open your dashboard",
    ctaUrl: "https://ondar.ng/dashboard",
  },
  {
    id: "trial_reminder",
    label: "Trial / Founding Price Reminder",
    subject: "Keep {{storeName}} live — ₦1,500/month founding-member rate",
    heading: "Keep {{storeName}} accepting orders",
    body: "Hi there,\n\nYour Ondar free trial is wrapping up soon. As a founding merchant, you can lock in ₦1,500/month for 6 months (no commission on your sales — customers still pay directly into your bank account).\n\nCheck your dashboard for transfer details, or reply if you have any questions.",
    ctaLabel: "Go to your dashboard",
    ctaUrl: "https://ondar.ng/dashboard",
  },
  {
    id: "feature_update",
    label: "Product Update",
    subject: "New on Ondar: record unpaid DM orders & track debts in one place",
    heading: "What's new for {{storeName}}",
    body: "Hi there,\n\nWe just shipped improvements built for solo sellers:\n- Record unpaid DM orders and hold stock for 6 hours until transfer arrives.\n- Track partial payments and send one-tap WhatsApp reminders in the Debt Book.\n- View your This Month sales and cost-based profit right on your dashboard.",
    ctaLabel: "See what's new",
    ctaUrl: "https://ondar.ng/dashboard",
  },
  {
    id: "custom",
    label: "Blank / Custom Template",
    subject: "",
    heading: "",
    body: "",
    ctaLabel: "",
    ctaUrl: "",
  },
];

function interpolateVars(input: string, vars: { storeName: string; storeUrl: string }): string {
  return input
    .replace(/\{\{\s*storeName\s*\}\}/gi, vars.storeName)
    .replace(/\{\{\s*storeUrl\s*\}\}/gi, vars.storeUrl);
}

function sanitizeHttpUrl(raw?: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return null;
}

export function buildAdminBroadcastEmail(params: {
  subject: string;
  heading?: string;
  body: string;
  ctaLabel?: string;
  ctaUrl?: string;
  storeName?: string;
  storeUrl?: string;
}): { subject: string; html: string; text: string } {
  const vars = {
    storeName: params.storeName?.trim() || "your store",
    storeUrl: params.storeUrl?.trim() || "https://ondar.ng",
  };

  const subject = interpolateVars(params.subject.trim(), vars);
  const heading = params.heading?.trim() ? interpolateVars(params.heading.trim(), vars) : "";
  const body = interpolateVars(params.body.trim(), vars);
  const ctaLabel = params.ctaLabel?.trim() ? interpolateVars(params.ctaLabel.trim(), vars) : "";
  const safeCtaUrl = sanitizeHttpUrl(params.ctaUrl ? interpolateVars(params.ctaUrl, vars) : undefined);

  const paragraphs = body
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);

  const htmlParagraphs = paragraphs
    .map((block) => {
      const escapedLines = block.split("\n").map((line) => escapeHtml(line)).join("<br />");
      return `<p style="margin:0 0 14px;color:#374151;font-size:15px;line-height:1.6;">${escapedLines}</p>`;
    })
    .join("");

  const safeHeadingHtml = heading
    ? `<h1 style="margin:0 0 16px;color:#111827;font-size:22px;font-weight:800;line-height:1.3;">${escapeHtml(heading)}</h1>`
    : "";

  const ctaHtml =
    ctaLabel && safeCtaUrl
      ? `<div style="margin:24px 0 8px;">
          <a href="${escapeHtml(safeCtaUrl)}" style="display:inline-block;background-color:#00A859;color:#ffffff;text-decoration:none;font-weight:700;font-size:14px;padding:12px 22px;border-radius:10px;">
            ${escapeHtml(ctaLabel)}
          </a>
        </div>`
      : "";

  const supportWaUrl = getSupportWhatsappUrl(
    `Hi Ondar support, replying regarding ${vars.storeName}.`
  );

  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /></head>
<body style="margin:0;padding:0;background-color:#f9fafb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f9fafb;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#ffffff;border:1px solid #e5e7eb;border-radius:16px;overflow:hidden;">
          <tr>
            <td style="padding:20px 24px;border-bottom:1px solid #f3f4f6;">
              <span style="font-size:18px;font-weight:900;color:#111827;letter-spacing:-0.02em;">ondar<span style="color:#00A859;">.</span></span>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 24px 24px;">
              ${safeHeadingHtml}
              ${htmlParagraphs}
              ${ctaHtml}
            </td>
          </tr>
          <tr>
            <td style="padding:18px 24px;background-color:#f9fafb;border-top:1px solid #f3f4f6;font-size:12px;color:#6b7280;line-height:1.5;">
              Need help? Reply to <a href="mailto:${ONDAR_SUPPORT_EMAIL}" style="color:#00A859;text-decoration:none;font-weight:600;">${ONDAR_SUPPORT_EMAIL}</a>
              or chat on <a href="${escapeHtml(supportWaUrl)}" style="color:#00A859;text-decoration:none;font-weight:600;">WhatsApp (${ONDAR_SUPPORT_DISPLAY_PHONE})</a>.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const textParts = [
    heading || null,
    body,
    ctaLabel && safeCtaUrl ? `${ctaLabel}: ${safeCtaUrl}` : null,
    `Support: ${ONDAR_SUPPORT_EMAIL} | WhatsApp: ${ONDAR_SUPPORT_DISPLAY_PHONE}`,
  ].filter(Boolean);

  return {
    subject,
    html,
    text: textParts.join("\n\n"),
  };
}
