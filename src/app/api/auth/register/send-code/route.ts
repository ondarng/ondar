import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createEmailOtpToken, hashPassword } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rateLimit";

export async function POST(req: NextRequest) {
  try {
    const { email, password } = await req.json();

    if (!email || !password || typeof email !== "string" || typeof password !== "string") {
      return NextResponse.json(
        { success: false, error: "Email and password are required." },
        { status: 400 }
      );
    }

    const cleanEmail = email.toLowerCase().trim();
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown-ip";
    const rateCheck = checkRateLimit(`register-otp:${ip}:${cleanEmail}`, 6, 15 * 60);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: `Too many attempts. Please wait ${Math.ceil(rateCheck.resetInSeconds / 60)} minutes and try again.`,
        },
        { status: 429 }
      );
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(cleanEmail)) {
      return NextResponse.json(
        { success: false, error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    if (password.length < 8) {
      return NextResponse.json(
        { success: false, error: "Password must be at least 8 characters long." },
        { status: 400 }
      );
    }

    const existing = await prisma.merchant.findUnique({
      where: { email: cleanEmail },
      select: { id: true },
    });

    if (existing) {
      return NextResponse.json(
        { success: false, error: "An account with this email already exists. Please log in." },
        { status: 409 }
      );
    }

    const resendApiKey = process.env.RESEND_API_KEY;
    if (!resendApiKey) {
      console.error("[Register Send Code] RESEND_API_KEY is not configured.");
      return NextResponse.json(
        { success: false, error: "Email verification service is not configured yet." },
        { status: 503 }
      );
    }

    const code = crypto.randomInt(100000, 1000000).toString();
    const passwordHash = await hashPassword(password);
    const otpToken = createEmailOtpToken(cleanEmail, passwordHash, code);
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
        subject: `${code} is your Ondar verification code`,
        html: `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; color: #171717;">
            <h2 style="margin: 0 0 12px; font-size: 20px; font-weight: 800;">Verify your email</h2>
            <p style="margin: 0 0 18px; font-size: 14px; line-height: 1.6; color: #525252;">
              Enter this 6-digit code to finish creating your Ondar store:
            </p>
            <div style="font-size: 32px; font-weight: 900; letter-spacing: 6px; background: #ECFDF5; color: #065F46; border: 1px solid #A7F3D0; border-radius: 14px; padding: 16px 24px; text-align: center;">
              ${code}
            </div>
            <p style="margin: 18px 0 0; font-size: 12px; line-height: 1.5; color: #737373;">
              This code expires in 10 minutes. If you didn&apos;t sign up for Ondar, you can ignore this email.
            </p>
          </div>
        `,
        text: `Your Ondar verification code is: ${code}\n\nThis code expires in 10 minutes.`,
      }),
    });

    if (!resendRes.ok) {
      const errBody = await resendRes.text().catch(() => "");
      console.error("[Register Send Code] Resend error:", resendRes.status, errBody);
      return NextResponse.json(
        { success: false, error: "Could not send verification email. Please check your email address and try again." },
        { status: 502 }
      );
    }

    return NextResponse.json({
      success: true,
      otpToken,
      email: cleanEmail,
    });
  } catch (error: unknown) {
    console.error("[Register Send Code] Unexpected error:", error);
    return NextResponse.json(
      { success: false, error: "An unexpected error occurred during registration. Please try again." },
      { status: 500 }
    );
  }
}
