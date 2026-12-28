import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const { mockProfileFindFirst, mockProfileUpsert, mockGetCurrentMerchant } = vi.hoisted(() => ({
  mockProfileFindFirst: vi.fn(),
  mockProfileUpsert: vi.fn(),
  mockGetCurrentMerchant: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    businessProfile: {
      findFirst: mockProfileFindFirst,
      upsert: mockProfileUpsert,
    },
  },
}));

vi.mock("@/lib/auth", () => ({
  getCurrentMerchant: mockGetCurrentMerchant,
}));

import { GET as getBanner } from "@/app/api/images/banner/[slug]/route";
import { POST as updateProfile } from "@/app/api/settings/profile/route";
import { getPublicStoreBannerUrl, getPublicStoreLogoUrl } from "@/lib/productImageUrl";

describe("Storefront v2 appearance: banner image route & brandColor settings", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("resolves data:image store logos and banners to /api/images/* public URLs with optional version cache-buster", () => {
    expect(getPublicStoreLogoUrl("Amara-Studio", "data:image/png;base64,AAAA")).toBe(
      "/api/images/logo/amara-studio"
    );
    expect(
      getPublicStoreBannerUrl(
        "Amara-Studio",
        "data:image/jpeg;base64,BBBB",
        new Date("2026-12-28T16:00:00Z")
      )
    ).toBe(`/api/images/banner/amara-studio?v=${new Date("2026-12-28T16:00:00Z").getTime()}`);
    expect(getPublicStoreBannerUrl("amara", "https://cdn.example.com/b.jpg")).toBe(
      "https://cdn.example.com/b.jpg"
    );
    expect(getPublicStoreBannerUrl("amara", null)).toBeNull();
  });

  it("serves raster banner image with nosniff + sandbox CSP and blocks SVG / external URLs", async () => {
    const pngBytes = Buffer.from("banner-png-bytes");
    mockProfileFindFirst.mockResolvedValueOnce({
      bannerImageUrl: `data:image/png;base64,${pngBytes.toString("base64")}`,
    });

    const res = await getBanner(new NextRequest("http://localhost/api/images/banner/amara"), {
      params: Promise.resolve({ slug: "amara" }),
    });
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/png");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(res.headers.get("content-security-policy")).toBe("sandbox; default-src 'none'");

    // Reject SVG or external URL stored in DB
    mockProfileFindFirst.mockResolvedValueOnce({
      bannerImageUrl: "data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=",
    });
    const svgRes = await getBanner(new NextRequest("http://localhost/api/images/banner/amara"), {
      params: Promise.resolve({ slug: "amara" }),
    });
    expect(svgRes.status).toBe(404);
  });

  it("validates brandColor hex and rejects SVG bannerImageUrl in POST /api/settings/profile", async () => {
    mockGetCurrentMerchant.mockResolvedValue({
      id: "m_1",
      email: "amara@example.com",
      businessProfile: { slug: "amara" },
    });

    const badColorRes = await updateProfile(
      new NextRequest("http://localhost/api/settings/profile", {
        method: "POST",
        body: JSON.stringify({ brandColor: "not-a-hex" }),
      })
    );
    expect(badColorRes.status).toBe(400);

    const svgBannerRes = await updateProfile(
      new NextRequest("http://localhost/api/settings/profile", {
        method: "POST",
        body: JSON.stringify({
          brandColor: "#008751",
          bannerImageUrl: "data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=",
        }),
      })
    );
    expect(svgBannerRes.status).toBe(400);

    mockProfileUpsert.mockResolvedValueOnce({
      id: "bp_1",
      slug: "amara",
      brandColor: "#008751",
      bannerImageUrl: "data:image/png;base64,AAAA",
    });

    const okRes = await updateProfile(
      new NextRequest("http://localhost/api/settings/profile", {
        method: "POST",
        body: JSON.stringify({
          brandColor: "#008751",
          bannerImageUrl: "data:image/png;base64,AAAA",
        }),
      })
    );
    expect(okRes.status).toBe(200);
    expect(mockProfileUpsert).toHaveBeenCalledTimes(1);
  });
});
