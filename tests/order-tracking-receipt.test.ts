import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => "/s/test-store/order/tok_1",
  useSearchParams: () => new URLSearchParams(),
}));

import { StorefrontOrderClient } from "@/components/storefront/customer/StorefrontOrderClient";
import { FashionStorefrontOrder } from "@/components/storefront/customer/fashion/FashionStorefrontOrder";

const baseOrder = {
  id: "ord_1",
  orderNumber: 1042,
  publicToken: "tok_1",
  orderStatus: "COMPLETED",
  paymentStatus: "PAID",
  customerName: "Adaeze Okafor",
  customerPhone: "08012345678",
  customerEmail: "ada@example.com",
  deliveryType: "delivery",
  deliveryFeeKobo: "250000",
  deliveryArea: "Lekki",
  deliveryState: "Lagos",
  deliveryAddress: "12 Admiralty Way",
  subtotalKobo: "1500000",
  processingFeeKobo: "0",
  totalKobo: "1750000",
  paymentRoute: "BANK_TRANSFER",
  holdExpiresAt: null,
  createdAt: "2026-12-12T10:00:00.000Z",
  items: [
    {
      id: "line_1",
      name: "White Tee",
      priceKobo: "1500000",
      quantity: 1,
      lineTotal: "1500000",
    },
  ],
  events: [],
  bankDetails: null,
};

describe("Order tracking page logo & post-delivery receipt", () => {
  it("renders the merchant logo in the top header and official receipt when COMPLETED and PAID", () => {
    const html = renderToStaticMarkup(
      React.createElement(StorefrontOrderClient, {
        businessName: "Caleb Store",
        storeSlug: "caleb-store",
        city: "Lagos",
        state: "Lagos",
        logoUrl: "data:image/png;base64,AAAA",
        initialOrder: baseOrder,
      })
    );

    expect(html).toContain('src="data:image/png;base64,AAAA"');
    expect(html).toContain("Official Store Receipt");
    expect(html).toContain("#OND-1042");
    expect(html).toContain("Save Receipt Image");
    expect(html).toContain("Print / PDF");
  });

  it("hides the official receipt when the order is not yet delivered/completed", () => {
    const html = renderToStaticMarkup(
      React.createElement(StorefrontOrderClient, {
        businessName: "Caleb Store",
        storeSlug: "caleb-store",
        city: "Lagos",
        state: "Lagos",
        logoUrl: null,
        initialOrder: {
          ...baseOrder,
          orderStatus: "TO_FULFIL",
        },
      })
    );

    expect(html).not.toContain("Official Store Receipt");
    expect(html).not.toContain("Save Receipt Image");
  });

  it("renders strikethrough original total and discount line on discounted orders in Base and Fashion order views", () => {
    const discountedOrder = {
      ...baseOrder,
      subtotalKobo: "2000000",
      discountKobo: "200000",
      promoCode: "SAVE10",
      deliveryFeeKobo: "250000",
      totalKobo: "2050000",
    };

    const baseHtml = renderToStaticMarkup(
      React.createElement(StorefrontOrderClient, {
        businessName: "Caleb Store",
        storeSlug: "caleb-store",
        city: "Lagos",
        state: "Lagos",
        initialOrder: discountedOrder,
      })
    );
    expect(baseHtml).toContain("Discount (SAVE10)");
    expect(baseHtml).toContain("22,500");
    expect(baseHtml).toContain("line-through");

    const fashionHtml = renderToStaticMarkup(
      React.createElement(FashionStorefrontOrder, {
        businessName: "Amara Studio",
        storeSlug: "amara",
        city: "Lagos",
        state: "Lagos",
        initialOrder: discountedOrder,
      })
    );
    expect(fashionHtml).toContain("Discount (SAVE10)");
    expect(fashionHtml).toContain("22,500");
    expect(fashionHtml).toContain("line-through");
  });
});
