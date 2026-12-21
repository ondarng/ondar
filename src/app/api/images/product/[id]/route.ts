import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";



const CACHE_CONTROL = "public, max-age=31536000, s-maxage=31536000, immutable";

const DATA_URL_RE = /^data:(image\/(?:png|jpe?g|webp|gif));base64,([A-Za-z0-9+/=\s]+)$/i;



export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (!id || !id.trim()) {
      return NextResponse.json({ error: "Image not found" }, { status: 404 });
    }

    const image = await prisma.productImage.findUnique({
      where: { id },
      select: {
        id: true,
        url: true,
        product: {
          select: {
            status: true,
            merchant: {
              select: {
                businessProfile: {
                  select: { slug: true },
                },
              },
            },
          },
        },
      },
    });

    if (
      !image ||
      !image.product ||
      image.product.status !== "ACTIVE" ||
      !image.product.merchant?.businessProfile?.slug
    ) {
      return NextResponse.json({ error: "Image not found" }, { status: 404 });
    }

    if (/^https?:\/\//i.test(image.url)) {
      return NextResponse.redirect(image.url, 302);
    }

    const match = DATA_URL_RE.exec(image.url.trim());
    if (!match) {
      return NextResponse.json({ error: "Invalid image data" }, { status: 404 });
    }

    const contentType = match[1].toLowerCase();
    const buffer = Buffer.from(match[2].replace(/\s+/g, ""), "base64");
    const etag = `"${crypto.createHash("sha256").update(buffer).digest("hex").slice(0, 32)}"`;

    const ifNoneMatch = req.headers.get("if-none-match");
    if (ifNoneMatch && ifNoneMatch === etag) {
      return new NextResponse(null, {
        status: 304,
        headers: {
          "Cache-Control": CACHE_CONTROL,
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "sandbox; default-src 'none'",
          ETag: etag,
        },
      });
    }

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Length": String(buffer.length),
        "Cache-Control": CACHE_CONTROL,
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "sandbox; default-src 'none'",
        ETag: etag,
      },
    });
  } catch (error) {
    console.error("Product image serve error:", error);
    return NextResponse.json({ error: "Failed to load image" }, { status: 500 });
  }
}
