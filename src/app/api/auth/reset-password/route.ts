import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  decodeResetTokenMerchantId,
  hashPassword,
  setSessionCookie,
  verifyPasswordResetToken,
} from "@/lib/auth";
import { checkRateLimit } from "@/lib/rateLimit";

export async function POST(req: NextRequest) {
  try {
    const { token, password } = await req.json();

    if (!token || typeof token !== "string" || !password || typeof password !== "string") {
      return NextResponse.json(
        { success: false, error: "Reset token and new password are required." },
        { status: 400 }
      );
    }

    if (password.length < 8) {
      return NextResponse.json(
        { success: false, error: "Password must be at least 8 characters long." },
        { status: 400 }
      );
    }

    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown-ip";
    const rateCheck = checkRateLimit(`reset-password:${ip}`, 10, 15 * 60);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        { success: false, error: "Too many reset attempts. Please wait and try again." },
        { status: 429 }
      );
    }

    const merchantId = decodeResetTokenMerchantId(token);
    if (!merchantId) {
      return NextResponse.json(
        { success: false, error: "This reset link is invalid or has expired." },
        { status: 400 }
      );
    }

    const merchant = await prisma.merchant.findUnique({
      where: { id: merchantId },
    });

    if (!merchant) {
      return NextResponse.json(
        { success: false, error: "This reset link is invalid or has expired." },
        { status: 400 }
      );
    }

    const verifiedId = verifyPasswordResetToken(token, merchant.passwordHash);
    if (!verifiedId) {
      return NextResponse.json(
        { success: false, error: "This reset link is invalid or has expired. Please request a new one." },
        { status: 400 }
      );
    }

    const passwordHash = await hashPassword(password);
    await prisma.merchant.update({
      where: { id: merchant.id },
      data: { passwordHash },
    });

    await setSessionCookie(merchant.id);

    return NextResponse.json({
      success: true,
      redirectTo: merchant.onboardingState === "COMPLETED" ? "/dashboard" : "/onboarding",
    });
  } catch (error: unknown) {
    console.error("Reset password error:", error);
    return NextResponse.json(
      { success: false, error: "An unexpected error occurred. Please try again." },
      { status: 500 }
    );
  }
}
