import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { categorizeReferrer } from "@/lib/traffic";

export async function POST(req: NextRequest) {
  try {
    let body: any = {};
    const contentType = req.headers.get("content-type") || "";

    if (contentType.includes("application/json") || contentType.includes("text/plain")) {
      try {
        const text = await req.text();
        if (text) {
          body = JSON.parse(text);
        }
      } catch {
        body = {};
      }
    }

    const { merchantSlug, path, referrer, visitorId } = body;

    if (!merchantSlug || typeof merchantSlug !== "string") {
      return NextResponse.json({ error: "Missing merchantSlug" }, { status: 400 });
    }

    const profile = await prisma.businessProfile.findUnique({
      where: { slug: merchantSlug.toLowerCase().trim() },
      select: { merchantId: true },
    });

    if (!profile) {
      return NextResponse.json({ error: "Store not found" }, { status: 404 });
    }

    const categorizedSource = categorizeReferrer(referrer);
    const cleanVisitorId =
      visitorId && typeof visitorId === "string" && visitorId.length > 3
        ? visitorId.slice(0, 100)
        : `anon_${Math.random().toString(36).slice(2, 11)}`;

    const cleanPath = typeof path === "string" && path.length > 0 ? path.slice(0, 255) : "/";
    const userAgent = req.headers.get("user-agent")?.slice(0, 255) || null;

    // Record visitor beacon
    await prisma.storeVisit.create({
      data: {
        merchantId: profile.merchantId,
        visitorId: cleanVisitorId,
        path: cleanPath,
        referrer: categorizedSource,
        userAgent,
      },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    // Non-blocking: analytics tracking should never fail loudly
    console.warn("Analytics tracking beacon warning:", err);
    return NextResponse.json({ ok: false }, { status: 200 });
  }
}
