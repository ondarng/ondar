import { handleApiError } from '@/lib/apiError';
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
      return NextResponse.json({ error: "Logo not found" }, { status: 404 });
    }

    const profile = await prisma.businessProfile.findFirst({
      where: { slug: { equals: cleanSlug, mode: "insensitive" } },
      select: { logoUrl: true },
    });

    const logoUrl = profile?.logoUrl?.trim();
    if (!logoUrl) {
      return NextResponse.json({ error: "Logo not found" }, { status: 404 });
    }

    if (/^https?:\/\//i.test(logoUrl)) {
      return NextResponse.redirect(logoUrl, 302);
    }

    // Never fetch arbitrary external URLs server-side (SSRF) and only serve stored raster data URLs.
    const match = RASTER_DATA_URL_RE.exec(logoUrl);
    if (!match) {
      return NextResponse.json({ error: "Invalid logo format" }, { status: 404 });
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
    return handleApiError(err, "Logo image serve error:", "Failed to load logo");
  }
}
