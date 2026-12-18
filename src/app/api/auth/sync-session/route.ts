import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { supabase } from "@/lib/supabase";
import { setSessionCookie, createSessionToken } from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get("authorization");
    const bearerToken = authHeader?.startsWith("Bearer ") ? authHeader.slice(7).trim() : null;

    if (!bearerToken) {
      return NextResponse.json(
        { success: false, error: "Authentication token is required." },
        { status: 401 }
      );
    }

    const { data: userData, error: userError } = await supabase.auth.getUser(bearerToken);
    if (userError || !userData?.user?.email) {
      return NextResponse.json(
        { success: false, error: "Invalid or expired authentication token." },
        { status: 401 }
      );
    }

    const cleanEmail = userData.user.email.toLowerCase().trim();
    const supabaseId = userData.user.id;

    if (!userData.user.email_confirmed_at && !userData.user.confirmed_at) {
      return NextResponse.json(
        { success: false, error: "Email address is not verified." },
        { status: 403 }
      );
    }

    let merchant = await prisma.merchant.findFirst({
      where: {
        OR: [
          { email: cleanEmail },
          ...(supabaseId ? [{ googleId: supabaseId }] : []),
        ],
      },
      include: {
        businessProfile: true,
      },
    });

    if (!merchant) {
      merchant = await prisma.merchant.create({
        data: {
          email: cleanEmail,
          googleId: supabaseId || null,
          onboardingStep: 1,
          onboardingState: "IN_PROGRESS",
        },
        include: {
          businessProfile: true,
        },
      });
    } else if (merchant.googleId && merchant.googleId !== supabaseId) {
      return NextResponse.json(
        { success: false, error: "Account provider mismatch." },
        { status: 403 }
      );
    } else if (supabaseId && !merchant.googleId) {
      merchant = await prisma.merchant.update({
        where: { id: merchant.id },
        data: { googleId: supabaseId },
        include: {
          businessProfile: true,
        },
      });
    }

    await setSessionCookie(merchant.id);

    const redirectTo =
      merchant.onboardingState === "COMPLETED" ? "/dashboard" : "/onboarding";

    const response = NextResponse.json({
      success: true,
      merchantId: merchant.id,
      redirectTo,
    });

    const isHttps = req.nextUrl.protocol === "https:";
    const token = createSessionToken(merchant.id);
    response.cookies.set("ondar_session", token, {
      httpOnly: true,
      secure: isHttps || process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 30 * 24 * 60 * 60,
    });

    return response;
  } catch (error: any) {
    console.error("Session sync error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to synchronize session." },
      { status: 500 }
    );
  }
}
