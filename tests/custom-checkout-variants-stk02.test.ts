import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const mockProductFindFirst = vi.fn();

vi.mock("@/lib/auth", () => ({
  getCurrentMerchant: vi.fn(async () => ({ id: "merch_1", email: "m@ondar.ng" })),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    $transaction: async (fn: (tx: any) => Promise<any>) => {
      const tx = {
        customCheckoutLink: {
          findFirst: vi.fn(async () => null),
          create: vi.fn(async ({ data }: any) => ({ id: "link_1", ...data })),
        },
        product: {
          findFirst: (...args: unknown[]) => mockProductFindFirst(...args),
          update: vi.fn(),
        },
        productVariant: { update: vi.fn() },
        stockAudit: { create: vi.fn() },
      };
      return fn(tx);
    },
  },
}));

import { POST as customCheckoutPost } from "@/app/api/custom-checkout/route";

describe("STK-02 mitigation: block custom checkout links for products with variants", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects custom checkout creation when a selected product has variants", async () => {
    mockProductFindFirst.mockResolvedValueOnce({
      id: "prod_1",
      merchantId: "merch_1",
      name: "T-Shirt",
      priceKobo: BigInt(500000),
      stockOnHand: 10,
      stockReserved: 0,
      trackStock: true,
      variants: [{ id: "var_1", title: "M", stockOnHand: 5, stockReserved: 0 }],
    });

    const req = new NextRequest("http://localhost/api/custom-checkout", {
      method: "POST",
      body: JSON.stringify({
        customerName: "Ada",
        customerPhone: "08012345678",
        items: [{ productId: "prod_1", name: "T-Shirt", quantity: 1, agreedPriceKobo: 500000 }],
      }),
    });

    const res = await customCheckoutPost(req);
    const data = await res.json();
    expect(res.status).toBe(400);
    expect(data.error).toBe("Custom links aren't available for products with sizes or options yet.");
  });
});
