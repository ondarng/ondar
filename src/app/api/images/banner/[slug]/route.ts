import { handleApiError } from "@/lib/apiError";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const RASTER_DATA_URL_RE = /^data:(image\/(?:png|jpe?g|webp|gif));base64,([A-Za-z0-9+/=\s]+)$/i;

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const cleanSlug = (slug || "").toLowerCase().trim();
    if (!cleanSlug) {
      return NextResponse.json({ error: "Banner not found" }, { status: 404 });
    }

    const profile = await prisma.businessProfile.findFirst({
      where: { slug: { equals: cleanSlug, mode: "insensitive" } },
      select: { bannerImageUrl: true },
    });

    const bannerUrl = profile?.bannerImageUrl?.trim();
    if (!bannerUrl) {
      return NextResponse.json({ error: "Banner not found" }, { status: 404 });
    }

    if (/^https?:\/\//i.test(bannerUrl)) {
      return NextResponse.redirect(bannerUrl, 302);
    }

    // Never fetch arbitrary external URLs server-side (SSRF) and only serve stored raster data URLs.
    const match = RASTER_DATA_URL_RE.exec(bannerUrl);
    if (!match) {
      return NextResponse.json({ error: "Invalid banner format" }, { status: 404 });
    }

    const contentType = match[1].toLowerCase();
    const buf = Buffer.from(match[2].replace(/\s+/g, ""), "base64");
    return new NextResponse(buf, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=3600",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "sandbox; default-src 'none'",
      },
    });
  } catch (err) {
    return handleApiError(err, "Banner image serve error:", "Failed to load banner");
  }
}
