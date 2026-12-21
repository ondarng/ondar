import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NextRequest } from "next/server";

const mockPromoFindMany = vi.fn();
const mockBusinessProfileFindFirst = vi.fn();
const mockOrderFindUnique = vi.fn();
const mockOrderUpdateMany = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/s/amara/checkout",
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("@/lib/auth", () => ({
  getCurrentMerchant: vi.fn(async () => ({
    id: "merch_1",
    email: "m@ondar.ng",
    onboardingStep: 1,
    onboardingState: "IN_PROGRESS",
  })),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    businessProfile: {
      findFirst: (...args: unknown[]) => mockBusinessProfileFindFirst(...args),
    },
    promoCode: {
      findMany: (...args: unknown[]) => mockPromoFindMany(...args),
    },
    order: {
      findUnique: (...args: unknown[]) => mockOrderFindUnique(...args),
    },
    $transaction: async (fn: (tx: any) => Promise<any>) =>
      fn({
        order: { updateMany: (...args: unknown[]) => mockOrderUpdateMany(...args) },
        orderEvent: { create: vi.fn() },
      }),
  },
}));

import { proxy } from "@/proxy";
import { GET as promosActiveGet } from "@/app/api/promos/active/route";
import { POST as onboardingPost } from "@/app/api/onboarding/route";
import { GET as slugCheckGet } from "@/app/api/slug/check/route";
import { POST as paymentSentPost } from "@/app/api/orders/[id]/payment-sent/route";
import { StorefrontCheckoutClient } from "@/components/storefront/customer/StorefrontCheckoutClient";

describe("Item 8 Quick Wins (SEC-05, SEC-11, SEC-07, HLD-01, MON-02)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("SEC-05: proxy does not redirect /s/<untrusted-host-like-slug> to an external host", () => {
    const req = new NextRequest("https://ondar.ng/s/evil.com@ondar.ng/cart", {
      headers: { host: "ondar.ng" },
    });
    const res = proxy(req);
    const location = res.headers.get("location");
    expect(location).toBeNull();
  });

  it("SEC-11: /api/promos/active only queries public promos (isAutomatic or showTimer), not private promos with expiresAt", async () => {
    mockBusinessProfileFindFirst.mockResolvedValueOnce({ merchantId: "merch_1" });
    mockPromoFindMany.mockResolvedValueOnce([]);

    const req = new NextRequest("http://localhost/api/promos/active?storeSlug=amara");
    await promosActiveGet(req);

    expect(mockPromoFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          OR: [{ isAutomatic: true }, { showTimer: true }],
        }),
      })
    );
  });

  it("SEC-07: reserved slugs (mail, orders, webhooks, admin, api, etc.) are rejected in onboarding and slug/check", async () => {
    for (const slug of ["mail", "orders", "webhooks", "admin", "api", "app", "www", "support", "login"]) {
      const onbRes = await onboardingPost(
        new NextRequest("http://localhost/api/onboarding", {
          method: "POST",
          body: JSON.stringify({ step: 1, businessName: "Test", slug }),
        })
      );
      expect(onbRes.status).toBe(400);

      const checkRes = await slugCheckGet(
        new NextRequest(`http://localhost/api/slug/check?slug=${slug}`)
      );
      const checkData = await checkRes.json();
      expect(checkData.available).toBe(false);
    }
  });

  it("HLD-01: payment-sent rejects orders whose holdExpiresAt has already passed (409)", async () => {
    mockOrderFindUnique.mockResolvedValueOnce({
      id: "ord_1",
      publicToken: "tok_123",
      orderStatus: "AWAITING_PAYMENT",
      holdExpiresAt: new Date(Date.now() - 60_000),
      orderNumber: 101,
      customerName: "Ada",
      totalKobo: BigInt(500000),
      merchant: {
        email: "m@ondar.ng",
        businessProfile: { businessName: "Amara Studio", slug: "amara" },
      },
    });

    const req = new NextRequest("http://localhost/api/orders/ord_1/payment-sent", {
      method: "POST",
      body: JSON.stringify({ publicToken: "tok_123", senderName: "Ada" }),
    });

    const res = await paymentSentPost(req, { params: Promise.resolve({ id: "ord_1" }) });
    expect(res.status).toBe(409);
    expect(mockOrderUpdateMany).not.toHaveBeenCalled();
  });

  it("MON-02: checkout does not show fake ₦2,000/₦3,500 delivery fees when store has no shippingRates", () => {
    const html = renderToStaticMarkup(
      React.createElement(StorefrontCheckoutClient, {
        businessName: "Amara Studio",
        storeSlug: "amara",
        city: "Enugu",
        state: "Enugu",
        shippingRates: [],
        pickupEnabled: false,
        deliveryEnabled: true,
      })
    );

    expect(html).not.toContain("2,000");
    expect(html).not.toContain("3,500");
    expect(html).toContain("Ask the seller");
  });
});
