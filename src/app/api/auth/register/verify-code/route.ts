import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { setSessionCookie, verifyEmailOtpToken } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rateLimit";
import { sanitizeAttribution } from "@/lib/utm";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { otpToken, code } = body;
    const attribution = sanitizeAttribution(body);

    if (!otpToken || !code || typeof otpToken !== "string" || typeof code !== "string") {
      return NextResponse.json(
        { success: false, error: "Verification code is required." },
        { status: 400 }
      );
    }

    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown-ip";
    const rateCheck = checkRateLimit(`register-verify:${ip}`, 10, 15 * 60);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        { success: false, error: "Too many verification attempts. Please wait and try again." },
        { status: 429 }
      );
    }

    const verified = verifyEmailOtpToken(otpToken, code.trim());
    if (!verified) {
      return NextResponse.json(
        { success: false, error: "Invalid or expired verification code. Please check and try again." },
        { status: 400 }
      );
    }

    const existing = await prisma.merchant.findUnique({
      where: { email: verified.email },
      select: { id: true },
    });
    if (existing) {
      return NextResponse.json(
        { success: false, error: "An account with this email already exists. Please log in." },
        { status: 409 }
      );
    }

    const merchant = await prisma.merchant.create({
      data: {
        email: verified.email,
        passwordHash: verified.passwordHash,
        onboardingStep: 1,
        onboardingState: "IN_PROGRESS",
        utmSource: attribution.utmSource,
        utmMedium: attribution.utmMedium,
        utmCampaign: attribution.utmCampaign,
        signupReferrer: attribution.signupReferrer,
      },
    });

    await setSessionCookie(merchant.id);

    return NextResponse.json({
      success: true,
      merchantId: merchant.id,
      redirectTo: "/onboarding",
    });
  } catch (error: unknown) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json(
        { success: false, error: "An account with this email already exists. Please log in." },
        { status: 409 }
      );
    }
    console.error("[Register Verify Code] Unexpected error:", error);
    return NextResponse.json(
      { success: false, error: "Could not complete registration. Please try again." },
      { status: 500 }
    );
  }
}
