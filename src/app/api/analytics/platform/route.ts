import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { categorizeTrafficSource } from "@/lib/traffic";

export async function POST(req: NextRequest) {
  try {
    let body: Record<string, unknown> = {};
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

    const rawPath = typeof body.path === "string" && body.path.length > 0 ? body.path : "/";
    if (rawPath.startsWith("/admin") || rawPath.startsWith("/api")) {
      return NextResponse.json({ ok: true, skipped: true });
    }

    const rawReferrer = typeof body.referrer === "string" ? body.referrer.trim().slice(0, 500) : null;
    const utmSource = typeof body.utmSource === "string" ? body.utmSource.trim().slice(0, 100) : null;
    const utmMedium = typeof body.utmMedium === "string" ? body.utmMedium.trim().slice(0, 100) : null;
    const utmCampaign = typeof body.utmCampaign === "string" ? body.utmCampaign.trim().slice(0, 120) : null;

    const source = categorizeTrafficSource(rawReferrer, utmSource);
    const visitorId =
      typeof body.visitorId === "string" && body.visitorId.length > 3
        ? body.visitorId.slice(0, 100)
        : `anon_${Math.random().toString(36).slice(2, 11)}`;

    const userAgent = req.headers.get("user-agent")?.slice(0, 255) || null;

    await prisma.platformVisit.create({
      data: {
        visitorId,
        path: rawPath.slice(0, 255),
        source,
        referrer: rawReferrer || null,
        utmSource: utmSource || null,
        utmMedium: utmMedium || null,
        utmCampaign: utmCampaign || null,
        userAgent,
      },
    });

    return NextResponse.json({ ok: true, source });
  } catch (err) {
    console.error("Platform beacon error:", err);
    return NextResponse.json({ ok: false }, { status: 200 });
  }
}
