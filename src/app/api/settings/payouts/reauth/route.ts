import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  createPayoutOtpToken,
  getCurrentMerchant,
  hashPayoutReauthProof,
  verifyPayoutOtpToken,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rateLimit";

function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!local || !domain) return email;
  const visible = local.slice(0, 2);
  return `${visible}${"•".repeat(Math.max(2, local.length - 2))}@${domain}`;
}

export async function POST(req: NextRequest) {
  const merchant = await getCurrentMerchant();
  if (!merchant) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const { action, otpToken, code } = body;

    // Step 1: Send 6-digit email OTP
    if (action === "send_code" || (!otpToken && !code)) {
      const rateCheck = checkRateLimit(`payout-otp:${merchant.id}`, 6, 15 * 60);
      if (!rateCheck.allowed) {
        return NextResponse.json(
          {
            success: false,
            error: `Too many verification requests. Please wait ${Math.ceil(rateCheck.resetInSeconds / 60)} minutes.`,
          },
          { status: 429 }
        );
      }

      const resendApiKey = process.env.RESEND_API_KEY;
      if (!resendApiKey) {
        return NextResponse.json(
          { success: false, error: "Email verification service is not configured yet." },
          { status: 503 }
        );
      }

      const otpCode = crypto.randomInt(100000, 1000000).toString();
      const token = createPayoutOtpToken(merchant.id, merchant.email, otpCode);
      const fromEmail = process.env.RESEND_FROM_EMAIL || "Ondar <noreply@ondar.ng>";

      const resendRes = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [merchant.email],
          subject: `${otpCode} is your Ondar payout verification code`,
          html: `
            <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; color: #171717;">
              <h2 style="margin: 0 0 12px; font-size: 20px; font-weight: 800;">Verify payout account change</h2>
              <p style="margin: 0 0 18px; font-size: 14px; line-height: 1.6; color: #525252;">
                Enter this 6-digit code to authorize updating your payout bank account:
              </p>
              <div style="font-size: 32px; font-weight: 900; letter-spacing: 6px; background: #ECFDF5; color: #065F46; border: 1px solid #A7F3D0; border-radius: 14px; padding: 16px 24px; text-align: center;">
                ${otpCode}
              </div>
              <p style="margin: 18px 0 0; font-size: 12px; line-height: 1.5; color: #737373;">
                This code expires in 10 minutes. If you did not request a payout change, secure your account immediately.
              </p>
            </div>
          `,
          text: `Your Ondar payout verification code is: ${otpCode}\n\nThis code expires in 10 minutes.`,
        }),
      });

      if (!resendRes.ok) {
        return NextResponse.json(
          { success: false, error: "Could not send verification email right now." },
          { status: 502 }
        );
      }

      return NextResponse.json({
        success: true,
        step: "verify_code",
        otpToken: token,
        maskedEmail: maskEmail(merchant.email),
      });
    }

    // Step 2: Verify 6-digit OTP and issue single-use 10-minute server-side proof
    if (typeof otpToken !== "string" || typeof code !== "string" || !otpToken || !code.trim()) {
      return NextResponse.json(
        { success: false, error: "Verification token and 6-digit code are required." },
        { status: 400 }
      );
    }

    const verifyRate = checkRateLimit(`payout-verify:${merchant.id}`, 10, 15 * 60);
    if (!verifyRate.allowed) {
      return NextResponse.json(
        { success: false, error: "Too many failed attempts. Please request a new code." },
        { status: 429 }
      );
    }

    const verified = verifyPayoutOtpToken(otpToken, merchant.id, code);
    if (!verified) {
      return NextResponse.json(
        { success: false, error: "Invalid or expired verification code." },
        { status: 401 }
      );
    }

    const reauthProof = crypto.randomBytes(32).toString("hex");
    const proofHash = hashPayoutReauthProof(reauthProof);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    await prisma.merchant.update({
      where: { id: merchant.id },
      data: {
        payoutReauthProofHash: proofHash,
        payoutReauthExpiresAt: expiresAt,
      },
    });

    return NextResponse.json({
      success: true,
      reauthProof,
      expiresAt: expiresAt.toISOString(),
    });
  } catch (error: unknown) {
    console.error("Payout reauth error:", error);
    return NextResponse.json(
      { success: false, error: "Authentication failed. Please try again." },
      { status: 500 }
    );
  }
}
