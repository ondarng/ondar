import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const mockProductImageFindUnique = vi.fn();
const mockBusinessProfileFindFirst = vi.fn();

vi.mock("@/lib/prisma", () => ({
  prisma: {
    productImage: {
      findUnique: (...args: unknown[]) => mockProductImageFindUnique(...args),
    },
    businessProfile: {
      findFirst: (...args: unknown[]) => mockBusinessProfileFindFirst(...args),
    },
  },
}));

import { validateImageInput } from "@/lib/imageValidation";
import { GET as productImgGet } from "@/app/api/images/product/[id]/route";
import { GET as logoImgGet } from "@/app/api/images/logo/[slug]/route";

const TINY_PNG_DATA_URL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
const SVG_DATA_URL =
  "data:image/svg+xml;base64,PHN2ZyBvbmxvYWQ9ImFsZXJ0KDEpIj48L3N2Zz4=";

describe("SEC-01 + SEC-02 image upload & serving security", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("SEC-01: rejects SVG data URLs in validateImageInput", () => {
    const res = validateImageInput(SVG_DATA_URL);
    expect(res.ok).toBe(false);
  });

  it("SEC-01: product image route rejects SVG and sets nosniff + sandbox CSP on raster images", async () => {
    mockProductImageFindUnique.mockResolvedValueOnce({
      id: "img_svg",
      url: SVG_DATA_URL,
      product: { status: "ACTIVE", merchant: { businessProfile: { slug: "amara" } } },
    });

    const svgRes = await productImgGet(new NextRequest("http://localhost/api/images/product/img_svg"), {
      params: Promise.resolve({ id: "img_svg" }),
    });
    expect(svgRes.status).toBeGreaterThanOrEqual(400);
    expect(svgRes.headers.get("content-type") || "").not.toContain("svg");

    mockProductImageFindUnique.mockResolvedValueOnce({
      id: "img_png",
      url: TINY_PNG_DATA_URL,
      product: { status: "ACTIVE", merchant: { businessProfile: { slug: "amara" } } },
    });

    const pngRes = await productImgGet(new NextRequest("http://localhost/api/images/product/img_png"), {
      params: Promise.resolve({ id: "img_png" }),
    });
    expect(pngRes.status).toBe(200);
    expect(pngRes.headers.get("x-content-type-options")).toBe("nosniff");
    expect(pngRes.headers.get("content-security-policy") || "").toContain("sandbox");
  });

  it("SEC-02: logo route never fetches external URLs, rejects SVG, and sets nosniff + sandbox CSP", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    mockBusinessProfileFindFirst.mockResolvedValueOnce({
      logoUrl: "http://127.0.0.1:9999/internal",
    });
    const ssrfRes = await logoImgGet(new NextRequest("http://localhost/api/images/logo/amara"), {
      params: Promise.resolve({ slug: "amara" }),
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(ssrfRes.status).toBe(404);

    mockBusinessProfileFindFirst.mockResolvedValueOnce({
      logoUrl: SVG_DATA_URL,
    });
    const svgRes = await logoImgGet(new NextRequest("http://localhost/api/images/logo/amara"), {
      params: Promise.resolve({ slug: "amara" }),
    });
    expect(svgRes.status).toBe(404);

    mockBusinessProfileFindFirst.mockResolvedValueOnce({
      logoUrl: TINY_PNG_DATA_URL,
    });
    const pngRes = await logoImgGet(new NextRequest("http://localhost/api/images/logo/amara"), {
      params: Promise.resolve({ slug: "amara" }),
    });
    expect(pngRes.status).toBe(200);
    expect(pngRes.headers.get("x-content-type-options")).toBe("nosniff");
    expect(pngRes.headers.get("content-security-policy") || "").toContain("sandbox");

    fetchSpy.mockRestore();
  });
});
