import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const DATA_URL_RE = /^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=\s]+)$/i;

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
      const upstream = await fetch(logoUrl, { signal: AbortSignal.timeout(4000) });
      if (!upstream.ok) {
        return NextResponse.json({ error: "Logo unavailable" }, { status: 404 });
      }
      const contentType = upstream.headers.get("content-type") || "image/png";
      const buf = Buffer.from(await upstream.arrayBuffer());
      return new NextResponse(buf, {
        status: 200,
        headers: {
          "Content-Type": contentType,
          "Cache-Control": "public, max-age=3600",
        },
      });
    }

    const match = DATA_URL_RE.exec(logoUrl);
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
      },
    });
  } catch (err) {
    console.error("Logo image serve error:", err);
    return NextResponse.json({ error: "Failed to load logo" }, { status: 500 });
  }
}
