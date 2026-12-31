import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const {
  mockGetCurrentMerchant,
  mockProfileFindFirst,
  mockProfileFindUnique,
  mockProfileUpdate,
} = vi.hoisted(() => ({
  mockGetCurrentMerchant: vi.fn(),
  mockProfileFindFirst: vi.fn(),
  mockProfileFindUnique: vi.fn(),
  mockProfileUpdate: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({
  getCurrentMerchant: mockGetCurrentMerchant,
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    businessProfile: {
      findFirst: mockProfileFindFirst,
      findUnique: mockProfileFindUnique,
      update: mockProfileUpdate,
    },
  },
}));

import {
  buildDefaultDnsRecords,
  normalizeCustomDomain,
} from "@/lib/customDomains";
import { proxy } from "@/proxy";
import {
  getCustomCheckoutUrl,
  getOrderTrackingUrl,
  getStoreUrls,
} from "@/lib/urls";
import {
  DELETE as deleteDomain,
  POST as postDomain,
} from "@/app/api/settings/domain/route";

describe("Custom Domain Connection (Level 1)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("normalizes valid domains and rejects platform/invalid domains", () => {
    expect(normalizeCustomDomain("https://www.AmaraStudio.com/shop")).toEqual({
      ok: true,
      domain: "amarastudio.com",
    });
    expect(normalizeCustomDomain("shop.amarastudio.com.ng")).toEqual({
      ok: true,
      domain: "shop.amarastudio.com.ng",
    });

    expect(normalizeCustomDomain("amara.ondar.ng").ok).toBe(false);
    expect(normalizeCustomDomain("ondar.ng").ok).toBe(false);
    expect(normalizeCustomDomain("my-app.vercel.app").ok).toBe(false);
    expect(normalizeCustomDomain("127.0.0.1").ok).toBe(false);
    expect(normalizeCustomDomain("not a domain").ok).toBe(false);
  });

  it("builds apex A+CNAME DNS records and subdomain CNAME records", () => {
    const apex = buildDefaultDnsRecords("amarastudio.com");
    expect(apex.map((r) => `${r.type}:${r.name}:${r.value}`)).toEqual([
      "A:@:76.76.21.21",
      "CNAME:www:cname.vercel-dns.com",
    ]);

    const sub = buildDefaultDnsRecords("shop.amarastudio.com");
    expect(sub.map((r) => `${r.type}:${r.name}:${r.value}`)).toEqual([
      "CNAME:shop:cname.vercel-dns.com",
    ]);
  });

  it("routes custom domain hosts in proxy.ts without breaking ondar.ng or /s/* paths", () => {
    const homeReq = new NextRequest("https://www.amarastudio.com/", {
      headers: { host: "www.amarastudio.com" },
    });
    const homeRes = proxy(homeReq);
    expect(homeRes.headers.get("x-middleware-rewrite")).toBe(
      "https://www.amarastudio.com/domain/amarastudio.com"
    );

    const productReq = new NextRequest("https://amarastudio.com/p/adire-dress?ref=ig", {
      headers: { host: "amarastudio.com" },
    });
    const productRes = proxy(productReq);
    expect(productRes.headers.get("x-middleware-rewrite")).toBe(
      "https://amarastudio.com/domain/amarastudio.com/p/adire-dress?ref=ig"
    );

    const internalStoreReq = new NextRequest("https://amarastudio.com/s/amara/cart", {
      headers: { host: "amarastudio.com" },
    });
    const internalRes = proxy(internalStoreReq);
    expect(internalRes.headers.get("x-middleware-rewrite")).toBeNull();

    const adminRedirectReq = new NextRequest("https://amarastudio.com/dashboard", {
      headers: { host: "amarastudio.com" },
    });
    const adminRes = proxy(adminRedirectReq);
    expect(adminRes.headers.get("location")).toBe("https://ondar.ng/dashboard");
  });

  it("generates canonical custom domain URLs when customDomain is provided", () => {
    const store = getStoreUrls("amara", "adire-dress", undefined, undefined, "amarastudio.com");
    expect(store.fullStore).toBe("https://amarastudio.com");
    expect(store.fullProduct).toBe("https://amarastudio.com/p/adire-dress");

    const custom = getCustomCheckoutUrl("amara", "tok_1", undefined, undefined, "amarastudio.com");
    expect(custom.fullUrl).toBe("https://amarastudio.com/checkout?custom=tok_1");

    const track = getOrderTrackingUrl("amara", "ord_1", undefined, undefined, "amarastudio.com");
    expect(track.fullUrl).toBe("https://amarastudio.com/order/ord_1");
  });

  it("validates uniqueness, saves customDomain, and disconnects in /api/settings/domain", async () => {
    mockGetCurrentMerchant.mockResolvedValue({ id: "m_1" });
    mockProfileFindFirst.mockResolvedValueOnce({ id: "bp_other" });

    const dupRes = await postDomain(
      new NextRequest("http://localhost/api/settings/domain", {
        method: "POST",
        body: JSON.stringify({ domain: "taken.com" }),
      })
    );
    expect(dupRes.status).toBe(409);

    mockProfileFindFirst.mockResolvedValueOnce(null);
    mockProfileFindUnique.mockResolvedValueOnce({ customDomain: null });
    mockProfileUpdate.mockResolvedValueOnce({
      customDomain: "amarastudio.com",
      customDomainVerified: false,
    });

    const okRes = await postDomain(
      new NextRequest("http://localhost/api/settings/domain", {
        method: "POST",
        body: JSON.stringify({ domain: "https://www.amarastudio.com" }),
      })
    );
    expect(okRes.status).toBe(200);
    const okJson = await okRes.json();
    expect(okJson.customDomain).toBe("amarastudio.com");
    expect(okJson.dnsRecords.length).toBeGreaterThanOrEqual(2);

    mockProfileFindUnique.mockResolvedValueOnce({ customDomain: "amarastudio.com" });
    mockProfileUpdate.mockResolvedValueOnce({ customDomain: null, customDomainVerified: false });
    const delRes = await deleteDomain();
    expect(delRes.status).toBe(200);
    expect(mockProfileUpdate).toHaveBeenLastCalledWith({
      where: { merchantId: "m_1" },
      data: { customDomain: null, customDomainVerified: false },
    });
  });
});
