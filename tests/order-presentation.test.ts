import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NextRequest } from "next/server";

const mockFindUnique = vi.fn();

vi.mock("@/lib/prisma", () => ({
  prisma: {
    order: {
      findUnique: (...args: unknown[]) => mockFindUnique(...args),
    },
  },
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/s/test-store/order/tok-123",
  useSearchParams: () => new URLSearchParams(),
}));

import { GET as trackOrderGet } from "@/app/api/orders/track/[token]/route";
import { StorefrontOrderClient } from "@/components/storefront/customer/StorefrontOrderClient";

function makeDbOrder(overrides: Record<string, unknown> = {}) {
  return {
    id: "ord_1",
    orderNumber: 101,
    publicToken: "tok_1234567890",
    orderStatus: "CANCELLED",
    paymentStatus: "AWAITING_PAYMENT",
    customerName: "Adaeze Okafor",
    customerPhone: "08012345678",
    customerEmail: "ada@example.com",
    deliveryType: "delivery",
    deliveryFeeKobo: BigInt(150000),
    deliveryState: "Enugu",
    deliveryArea: "Independence Layout",
    subtotalKobo: BigInt(1000000),
    totalKobo: BigInt(1150000),
    processingFeeKobo: BigInt(0),
    paymentRoute: "BANK_TRANSFER",
    holdExpiresAt: new Date(Date.now() + 3600_000),
    createdAt: new Date(),
    lines: [
      {
        id: "line_1",
        name: "Red Bag",
        priceKobo: BigInt(1000000),
        quantity: 1,
        lineTotal: BigInt(1000000),
      },
    ],
    events: [],
    merchant: {
      payoutAccount: {
        bankName: "GTBank",
        accountNumber: "0123456789",
        accountName: "Amara Studio",
      },
      businessProfile: {
        slug: "amara",
      },
    },
    ...overrides,
  };
}

describe("Order presentation & cancelled/expired bank details gating (Problem B / OSM-02 / SEC-10)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("GET /api/orders/track/[token] omits bankDetails for CANCELLED orders", async () => {
    mockFindUnique.mockResolvedValueOnce(makeDbOrder({ orderStatus: "CANCELLED" }));
    const req = new NextRequest("http://localhost:3000/api/orders/track/tok_1234567890");
    const res = await trackOrderGet(req, { params: Promise.resolve({ token: "tok_1234567890" }) });
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.order.bankDetails).toBeNull();
  });

  it("GET /api/orders/track/[token] omits bankDetails for expired holds", async () => {
    mockFindUnique.mockResolvedValueOnce(
      makeDbOrder({
        orderStatus: "AWAITING_PAYMENT",
        paymentStatus: "AWAITING_PAYMENT",
        holdExpiresAt: new Date(Date.now() - 60_000),
      })
    );
    const req = new NextRequest("http://localhost:3000/api/orders/track/tok_1234567890");
    const res = await trackOrderGet(req, { params: Promise.resolve({ token: "tok_1234567890" }) });
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.order.bankDetails).toBeNull();
  });

  it("StorefrontOrderClient shows cancelled state, hides bankDetails & payment button, and renders Order again + Chat with seller", () => {
    const html = renderToStaticMarkup(
      React.createElement(StorefrontOrderClient, {
        businessName: "Amara Studio",
        storeSlug: "amara",
        whatsappNumber: "08012345678",
        initialOrder: {
          id: "ord_1",
          orderNumber: 101,
          publicToken: "tok_1234567890",
          orderStatus: "CANCELLED",
          paymentStatus: "AWAITING_PAYMENT",
          customerName: "Adaeze",
          customerPhone: "***678",
          customerEmail: "a***@example.com",
          deliveryType: "delivery",
          deliveryFeeKobo: "150000",
          deliveryArea: "Independence Layout",
          deliveryState: "Enugu",
          deliveryAddress: null,
          subtotalKobo: "1000000",
          processingFeeKobo: "0",
          totalKobo: "1150000",
          paymentRoute: "BANK_TRANSFER",
          holdExpiresAt: new Date(Date.now() + 3600_000).toISOString(),
          createdAt: new Date().toISOString(),
          items: [
            {
              id: "line_1",
              name: "Red Bag",
              priceKobo: "1000000",
              quantity: 1,
              lineTotal: "1000000",
            },
          ],
          events: [],
          bankDetails: {
            bankName: "GTBank",
            accountNumber: "0123456789",
            accountName: "Amara Studio",
          },
        },
      })
    );

    expect(html).toContain("cancelled");
    expect(html).not.toContain("Awaiting payment confirmation");
    expect(html).not.toContain("I have sent the payment");
    expect(html).not.toContain("0123456789");
    expect(html).toContain("Order again");
    expect(html).toContain("Chat with seller");
  });
});
