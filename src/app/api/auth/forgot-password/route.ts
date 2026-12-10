import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rateLimit";
import { createPasswordResetToken } from "@/lib/auth";
import { escapeHtml } from "@/lib/htmlEscape";
import { getRequestOrigin } from "@/lib/urls";

export async function POST(req: NextRequest) {
  try {
    const { email } = await req.json();

    if (!email || typeof email !== "string") {
      return NextResponse.json(
        { success: false, error: "Email is required." },
        { status: 400 }
      );
    }

    const cleanEmail = email.toLowerCase().trim();
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown-ip";

    const rateCheck = checkRateLimit(`forgot-password:${ip}:${cleanEmail}`, 5, 15 * 60);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: `Too many password reset requests. Please wait ${Math.ceil(
            rateCheck.resetInSeconds / 60
          )} minutes and try again.`,
        },
        { status: 429 }
      );
    }

    const merchant = await prisma.merchant.findUnique({
      where: { email: cleanEmail },
      include: { businessProfile: true },
    });

    // Prevent account enumeration
    if (!merchant) {
      return NextResponse.json({
        success: true,
        message: "If an account exists with this email, a password reset link has been sent.",
      });
    }

    const resendApiKey = process.env.RESEND_API_KEY;
    if (!resendApiKey) {
      console.error("[Forgot Password] RESEND_API_KEY is not configured.");
      return NextResponse.json(
        {
          success: false,
          error: "Email delivery is not configured yet. Please message support on WhatsApp below.",
        },
        { status: 503 }
      );
    }

    const token = createPasswordResetToken(merchant.id, merchant.passwordHash);
    const origin = process.env.NEXT_PUBLIC_APP_URL || getRequestOrigin(req);
    const resetUrl = `${origin.replace(/\/$/, "")}/reset-password?token=${encodeURIComponent(token)}`;
    const storeName = merchant.businessProfile?.businessName || "your Ondar store";
    const safeStoreName = escapeHtml(storeName);
    const safeEmail = escapeHtml(cleanEmail);
    const safeResetUrl = escapeHtml(resetUrl);
    const fromEmail = process.env.RESEND_FROM_EMAIL || "Ondar <noreply@ondar.ng>";

    const resendRes = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [cleanEmail],
        subject: "Reset your Ondar password",
        html: `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; color: #171717;">
            <h2 style="margin: 0 0 12px; font-size: 20px; font-weight: 800;">Reset your password</h2>
            <p style="margin: 0 0 16px; font-size: 14px; line-height: 1.6; color: #525252;">
              We received a request to reset the password for <strong>${safeStoreName}</strong> (${safeEmail}).
            </p>
            <a href="${safeResetUrl}" style="display: inline-block; background-color: #00A859; color: #ffffff; text-decoration: none; font-weight: 700; font-size: 14px; padding: 12px 24px; border-radius: 12px;">
              Reset Password
            </a>
            <p style="margin: 20px 0 0; font-size: 12px; line-height: 1.5; color: #737373;">
              This link expires in 30 minutes. If you didn&apos;t request this, you can safely ignore this email.
            </p>
          </div>
        `,
        text: `Reset your Ondar password for ${storeName}: ${resetUrl}\n\nThis link expires in 30 minutes.`,
      }),
    });

    if (!resendRes.ok) {
      const errText = await resendRes.text().catch(() => "");
      console.error("[Forgot Password] Resend error:", resendRes.status, errText);
      return NextResponse.json(
        {
          success: false,
          error: "Could not send reset email right now. Please try again or message support on WhatsApp.",
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "If an account exists with this email, a password reset link has been sent.",
    });
  } catch (error: unknown) {
    console.error("Forgot password error:", error);
    return NextResponse.json(
      { success: false, error: "An unexpected error occurred. Please try again." },
      { status: 500 }
    );
  }
}
