import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NextRequest } from "next/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
}));

const mockOrderFindUnique = vi.fn();
vi.mock("@/lib/prisma", () => ({
  prisma: {
    order: { findUnique: (...args: any[]) => mockOrderFindUnique(...args) },
  },
}));

vi.mock("@/lib/holdExpiry", () => ({ triggerLazyHoldRelease: vi.fn() }));
vi.mock("@/lib/orderEmails", () => ({
  sendCustomerOrderTrackingEmail: vi.fn(),
  sendMerchantOrderAlertEmail: vi.fn(),
}));

import { maskEmail, maskFirstName, maskPhoneLast3 } from "@/lib/orderPrivacy";
import { GET as trackOrderGet } from "@/app/api/orders/track/[token]/route";
import { POST as createOrderPost } from "@/app/api/orders/route";
import { metadata as loginMetadata } from "@/app/login/layout";
import { metadata as forgotMetadata } from "@/app/forgot-password/layout";
import { metadata as resetMetadata } from "@/app/reset-password/layout";
import { LiveAppDemo } from "@/components/landing/LiveAppDemo";
import PrivacyPage from "@/app/privacy/page";
import TermsPage from "@/app/terms/page";
import { StorefrontCartClient } from "@/components/storefront/customer/StorefrontCartClient";
import { StorefrontCatalogClient } from "@/components/storefront/customer/StorefrontCatalogClient";
import { HELP_ARTICLES } from "@/lib/helpArticles";
import { HelpCenterClient } from "@/components/help/HelpCenterClient";
import { ACADEMY_LESSONS } from "@/lib/academyLessons";

describe("Trust, privacy, and compliance fixes", () => {
  it("masks buyer PII helpers and /api/orders/track/[token] response", async () => {
    expect(maskFirstName("Adaeze Okafor")).toBe("Adaeze");
    expect(maskPhoneLast3("08012345678")).toBe("•••••••678");
    expect(maskEmail("adaeze@example.com")).toBe("a***@example.com");

    mockOrderFindUnique.mockResolvedValue({
      id: "ord_1",
      orderNumber: 1001,
      publicToken: "tok_abc123",
      orderStatus: "TO_FULFIL",
      paymentStatus: "PAID",
      customerName: "Adaeze Okafor",
      customerPhone: "08012345678",
      customerEmail: "adaeze@example.com",
      deliveryType: "delivery",
      deliveryFeeKobo: BigInt(200000),
      deliveryState: "Lagos",
      deliveryArea: "Lekki",
      deliveryAddress: "14 Secret Street, Phase 1",
      subtotalKobo: BigInt(1000000),
      totalKobo: BigInt(1200000),
      processingFeeKobo: BigInt(0),
      paymentRoute: "BANK_TRANSFER",
      holdExpiresAt: null,
      createdAt: new Date("2026-12-12T10:00:00Z"),
      lines: [],
      events: [],
      merchant: { payoutAccount: null, businessProfile: null },
    });

    const res = await trackOrderGet(new NextRequest("http://localhost/api/orders/track/tok_abc123"), {
      params: Promise.resolve({ token: "tok_abc123" }),
    });
    const data = await res.json();
    expect(res.status).toBe(200);
    expect(data.order.customerName).toBe("Adaeze");
    expect(data.order.customerPhone).toBe("•••••••678");
    expect(data.order.customerEmail).toBe("a***@example.com");
    expect(data.order.deliveryAddress).toBeNull();
    expect(data.order.deliveryArea).toBe("Lekki");
  });

  it("sets noindex/nofollow on auth layouts and Log in | Ondar title", () => {
    expect(loginMetadata.title).toBe("Log in | Ondar");
    expect(loginMetadata.robots).toEqual({ index: false, follow: false });
    expect(forgotMetadata.robots).toEqual({ index: false, follow: false });
    expect(resetMetadata.robots).toEqual({ index: false, follow: false });
  });

  it("removes real bank/phone/store details from LiveAppDemo", () => {
    const html = renderToStaticMarkup(React.createElement(LiveAppDemo));
    expect(html).not.toContain("7041402806");
    expect(html).not.toContain("Asiegbu");
    expect(html).not.toContain("/s/kriss");
    expect(html).not.toContain("kriss");
    expect(html).toContain("amara-studio.ondar.ng");
    expect(html).toContain("Sandbox");
    expect(html).toContain("Amara Studio");
  });

  it("renders updated Privacy and Terms pages without Ondar Technologies Ltd", () => {
    const privacyHtml = renderToStaticMarkup(React.createElement(PrivacyPage));
    const termsHtml = renderToStaticMarkup(React.createElement(TermsPage));

    expect(privacyHtml).not.toContain("automated bank settlements");
    expect(privacyHtml).not.toContain("Ondar Technologies");
    expect(privacyHtml).toContain("Supabase");
    expect(privacyHtml).toContain("Vercel");
    expect(privacyHtml).toContain("Resend");
    expect(privacyHtml).toContain("Sentry");
    expect(privacyHtml).toContain("Google");
    expect(privacyHtml).toContain("outside Nigeria");

    expect(termsHtml).not.toContain("Ondar Technologies");
    expect(termsHtml).toContain("14-day free trial");
    expect(termsHtml).toContain("3-day grace period");
    expect(termsHtml).toContain("Federal Republic of Nigeria");
  });

  it("rejects POST /api/orders with zero items", async () => {
    const req = new NextRequest("http://localhost/api/orders", {
      method: "POST",
      body: JSON.stringify({
        storeSlug: "amara-studio",
        customerName: "Ada",
        customerPhone: "08012345678",
        customerEmail: "ada@example.com",
        deliveryType: "pickup",
        items: [],
      }),
    });
    const res = await createOrderPost(req);
    expect(res.status).toBe(400);
  });

  it("omits empty cart placeholder and default Open now / Ready for fast dispatch badges in SSR HTML", () => {
    const cartHtml = renderToStaticMarkup(
      React.createElement(StorefrontCartClient, {
        businessName: "Amara Studio",
        storeSlug: "amara-studio",
      })
    );
    expect(cartHtml).not.toContain("Your bag is empty");

    const catalogHtml = renderToStaticMarkup(
      React.createElement(StorefrontCatalogClient, {
        businessName: "Amara Studio",
        storeSlug: "amara-studio",
        products: [
          {
            id: "p1",
            name: "Item 1",
            slug: "item-1",
            description: null,
            priceKobo: "500000",
            category: "General",
            stockOnHand: 3,
            stockReserved: 0,
            lowStockThreshold: 2,
            trackStock: true,
            isPreorder: false,
            isOutOfStockManual: false,
            images: [],
            variants: [],
          },
        ],
      })
    );
    expect(catalogHtml).not.toContain("Open now");
    expect(catalogHtml).not.toContain("Ready for fast dispatch.");
  });

  it("includes trial/paused Help articles, removes Call/our team, and rewords Academy claims", () => {
    const titles = HELP_ARTICLES.map((a) => a.title);
    expect(titles).toContain("What happens after my 14-day trial?");
    expect(titles).toContain("My store is paused");

    const helpHtml = renderToStaticMarkup(React.createElement(HelpCenterClient));
    expect(helpHtml).not.toContain("Our team");
    expect(helpHtml).not.toContain("our support team");
    expect(helpHtml).not.toContain("tel:");

    const academyText = JSON.stringify(ACADEMY_LESSONS);
    expect(academyText).not.toContain("5x less");
    expect(academyText).not.toContain("never oversell");
  });
});
