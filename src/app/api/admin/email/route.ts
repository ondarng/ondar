import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/adminAuth";
import { prisma } from "@/lib/prisma";
import { buildAdminBroadcastEmail } from "@/lib/adminEmailTemplates";
import { ONDAR_SUPPORT_EMAIL } from "@/lib/constants";
import { computeBillingBannerState } from "@/lib/billingBanner";
import { getStoreUrls } from "@/lib/urls";

export type AdminEmailAudience =
  | "all"
  | "completed"
  | "in_progress"
  | "trial"
  | "paid"
  | "expired"
  | "selected";

function sanitizeEmailHeaderValue(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const cleaned = raw.replace(/[\r\n]+/g, " ").trim();
  if (!cleaned || !cleaned.includes("@") || cleaned.length > 200) return null;
  // Allow either "email@domain.com" or "Display Name <email@domain.com>"
  const angleMatch = cleaned.match(/^([^<>]+)<([^<>\s@]+@[^<>\s@]+\.[^<>\s@]+)>$/);
  if (angleMatch) return cleaned;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) return cleaned;
  return null;
}

async function sendViaResend(params: {
  apiKey: string;
  fromEmail: string;
  replyTo: string;
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${params.apiKey}`,
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(8000),
      body: JSON.stringify({
        from: params.fromEmail,
        to: [params.to],
        reply_to: params.replyTo,
        subject: params.subject,
        html: params.html,
        text: params.text,
      }),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      return {
        ok: false,
        error: errData?.message || errData?.error || `HTTP ${res.status}`,
      };
    }
    return { ok: true };
  } catch (err: any) {
    return { ok: false, error: err?.message || "Network error" };
  }
}

export async function POST(req: NextRequest) {
  try {
    const isAuth = await isAdminAuthenticated();
    if (!isAuth) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const mode = body.mode === "test" ? "test" : "broadcast";
    const subject = typeof body.subject === "string" ? body.subject.trim() : "";
    const heading = typeof body.heading === "string" ? body.heading.trim() : "";
    const messageBody = typeof body.body === "string" ? body.body.trim() : "";
    const ctaLabel = typeof body.ctaLabel === "string" ? body.ctaLabel.trim() : "";
    const ctaUrl = typeof body.ctaUrl === "string" ? body.ctaUrl.trim() : "";

    if (!subject || !messageBody) {
      return NextResponse.json(
        { success: false, error: "Subject and email body are required." },
        { status: 400 }
      );
    }

    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { success: false, error: "RESEND_API_KEY is not configured on the server." },
        { status: 500 }
      );
    }

    const defaultFrom = process.env.RESEND_FROM_EMAIL || "Ondar Support <support@ondar.ng>";
    const requestedFrom = body.fromEmail !== undefined ? sanitizeEmailHeaderValue(body.fromEmail) : null;
    if (body.fromEmail !== undefined && String(body.fromEmail).trim() !== "" && !requestedFrom) {
      return NextResponse.json(
        { success: false, error: "Invalid sender email format. Use email@domain.com or Name <email@domain.com>." },
        { status: 400 }
      );
    }
    const fromEmail = requestedFrom || defaultFrom;
    const requestedReplyTo = body.replyTo !== undefined ? sanitizeEmailHeaderValue(body.replyTo) : null;
    const replyTo = requestedReplyTo || ONDAR_SUPPORT_EMAIL;

    if (mode === "test") {
      const testEmail = typeof body.testEmail === "string" ? body.testEmail.trim() : "";
      if (!testEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(testEmail)) {
        return NextResponse.json(
          { success: false, error: "Please enter a valid test email address." },
          { status: 400 }
        );
      }

      const built = buildAdminBroadcastEmail({
        subject,
        heading,
        body: messageBody,
        ctaLabel,
        ctaUrl,
        storeName: "Sample Store",
        storeUrl: "https://sample.ondar.ng",
      });

      const sendResult = await sendViaResend({
        apiKey,
        fromEmail,
        replyTo,
        to: testEmail,
        subject: `[TEST] ${built.subject}`,
        html: built.html,
        text: built.text,
      });

      if (!sendResult.ok) {
        return NextResponse.json(
          { success: false, error: sendResult.error || "Failed to send test email." },
          { status: 502 }
        );
      }

      return NextResponse.json({
        success: true,
        mode: "test",
        sentCount: 1,
        failedCount: 0,
        totalTargeted: 1,
      });
    }

    const audience = (typeof body.audience === "string" ? body.audience : "all") as AdminEmailAudience;
    const selectedIds = Array.isArray(body.merchantIds)
      ? body.merchantIds.filter((id: unknown): id is string => typeof id === "string" && id.trim().length > 0)
      : [];

    if (audience === "selected" && selectedIds.length === 0) {
      return NextResponse.json(
        { success: false, error: "Select at least one merchant to email." },
        { status: 400 }
      );
    }

    const merchants = await prisma.merchant.findMany({
      where: audience === "selected" ? { id: { in: selectedIds } } : undefined,
      select: {
        id: true,
        email: true,
        onboardingState: true,
        plan: true,
        trialEndsAt: true,
        paidUntil: true,
        businessProfile: {
          select: {
            businessName: true,
            slug: true,
          },
        },
      },
    });

    const now = new Date();
    const targets = merchants.filter((m) => {
      if (!m.email || !m.email.includes("@")) return false;
      if (audience === "completed") return m.onboardingState === "COMPLETED";
      if (audience === "in_progress") return m.onboardingState !== "COMPLETED";
      if (audience === "trial") {
        const b = computeBillingBannerState(m, now);
        return b.status === "TRIAL";
      }
      if (audience === "paid") {
        const b = computeBillingBannerState(m, now);
        return b.status === "ACTIVE";
      }
      if (audience === "expired") {
        const b = computeBillingBannerState(m, now);
        return b.status === "GRACE" || b.status === "EXPIRED";
      }
      return true;
    });

    if (targets.length === 0) {
      return NextResponse.json(
        { success: false, error: "No merchants match the selected audience." },
        { status: 400 }
      );
    }

    let sentCount = 0;
    const failures: Array<{ email: string; error: string }> = [];

    const BATCH_SIZE = 5;
    for (let i = 0; i < targets.length; i += BATCH_SIZE) {
      const batch = targets.slice(i, i + BATCH_SIZE);
      const results = await Promise.all(
        batch.map(async (m) => {
          const storeName = m.businessProfile?.businessName || "your store";
          const slug = m.businessProfile?.slug;
          const storeUrl = slug ? getStoreUrls(slug).fullStore : "https://ondar.ng/dashboard";
          const built = buildAdminBroadcastEmail({
            subject,
            heading,
            body: messageBody,
            ctaLabel,
            ctaUrl,
            storeName,
            storeUrl,
          });
          const res = await sendViaResend({
            apiKey,
            fromEmail,
            replyTo,
            to: m.email,
            subject: built.subject,
            html: built.html,
            text: built.text,
          });
          return { email: m.email, ...res };
        })
      );

      for (const r of results) {
        if (r.ok) sentCount += 1;
        else failures.push({ email: r.email, error: r.error || "Unknown error" });
      }
    }

    return NextResponse.json({
      success: true,
      mode: "broadcast",
      sentCount,
      failedCount: failures.length,
      totalTargeted: targets.length,
      failures: failures.slice(0, 20),
    });
  } catch (err) {
    console.error("Admin email broadcast error:", err);
    return NextResponse.json(
      { success: false, error: "Failed to process email broadcast." },
      { status: 500 }
    );
  }
}
