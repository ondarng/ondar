import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/apiError";
import { hashPassword, setSessionCookie } from "@/lib/auth";
import { extractClaimMerchantId, verifyStoreClaimToken } from "@/lib/claimToken";
import { validateAndNormalizeCustomerPhone } from "@/lib/phone";
import { supabase } from "@/lib/supabase";
import { prisma } from "@/lib/prisma";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const token = typeof body.token === "string" ? body.token.trim() : "";
    const mode = body.mode === "google" ? "google" : "email";
    const rawWhatsapp = typeof body.whatsappNumber === "string" ? body.whatsappNumber.trim() : "";

    const merchantId = extractClaimMerchantId(token);
    if (!merchantId) {
      return NextResponse.json(
        { success: false, error: "This claim link is invalid or has expired." },
        { status: 400 }
      );
    }

    let normalizedWhatsapp: string | undefined;
    if (rawWhatsapp) {
      const check = validateAndNormalizeCustomerPhone(rawWhatsapp);
      if (!check.isValid) {
        return NextResponse.json(
          { success: false, error: check.error || "Please enter a valid WhatsApp number." },
          { status: 400 }
        );
      }
      normalizedWhatsapp = check.normalized;
    }

    const merchant = await prisma.merchant.findUnique({
      where: { id: merchantId },
      select: {
        id: true,
        email: true,
        payoutAccount: { select: { id: true } },
      },
    });

    if (!merchant || !verifyStoreClaimToken(token, merchant.email)) {
      return NextResponse.json(
        { success: false, error: "This store has already been claimed or the link expired." },
        { status: 400 }
      );
    }

    let finalEmail = "";
    let passwordHashUpdate: string | undefined;
    let googleIdUpdate: string | undefined;

    if (mode === "google") {
      const authHeader = req.headers.get("authorization");
      const bearerToken = authHeader?.startsWith("Bearer ") ? authHeader.slice(7).trim() : null;
      if (!bearerToken) {
        return NextResponse.json(
          { success: false, error: "Google authentication token is required." },
          { status: 401 }
        );
      }

      const { data: userData, error: userError } = await supabase.auth.getUser(bearerToken);
      if (userError || !userData?.user?.email) {
        return NextResponse.json(
          { success: false, error: "Invalid or expired Google session. Please try again." },
          { status: 401 }
        );
      }

      if (!userData.user.email_confirmed_at && !userData.user.confirmed_at) {
        return NextResponse.json(
          { success: false, error: "Google email address is not verified." },
          { status: 403 }
        );
      }

      finalEmail = userData.user.email.toLowerCase().trim();
      googleIdUpdate = userData.user.id;
    } else {
      const rawEmail = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
      const password = typeof body.password === "string" ? body.password : "";

      if (!rawEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
        return NextResponse.json(
          { success: false, error: "Please enter a valid email address." },
          { status: 400 }
        );
      }

      if (password.length < 6) {
        return NextResponse.json(
          { success: false, error: "Password must be at least 6 characters." },
          { status: 400 }
        );
      }

      finalEmail = rawEmail;
      passwordHashUpdate = await hashPassword(password);
    }

    const existing = await prisma.merchant.findFirst({
      where: {
        id: { not: merchant.id },
        OR: [
          { email: { equals: finalEmail, mode: "insensitive" } },
          ...(googleIdUpdate ? [{ googleId: googleIdUpdate }] : []),
        ],
      },
      select: { id: true },
    });

    if (existing) {
      return NextResponse.json(
        { success: false, error: "That Google/email account is already linked to another Ondar store." },
        { status: 409 }
      );
    }

    await prisma.merchant.update({
      where: { id: merchant.id },
      data: {
        email: finalEmail,
        ...(passwordHashUpdate ? { passwordHash: passwordHashUpdate } : {}),
        ...(googleIdUpdate ? { googleId: googleIdUpdate } : {}),
        onboardingState: "COMPLETED",
        onboardingStep: 5,
        ...(normalizedWhatsapp
          ? {
              businessProfile: {
                update: { whatsappNumber: normalizedWhatsapp },
              },
            }
          : {}),
      },
    });

    await setSessionCookie(merchant.id);

    return NextResponse.json({
      success: true,
      redirectTo: merchant.payoutAccount ? "/dashboard" : "/settings/payouts?claimed=1",
    });
  } catch (err) {
    return handleApiError(err, "Store claim error:", "Could not claim store. Please try again.", {
      success: false,
    });
  }
}
