import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const mockTxOrderFindFirst = vi.fn();
const mockTxOrderUpdateMany = vi.fn();
const mockTxProductFindFirst = vi.fn();
const mockTxProductUpdate = vi.fn();

const mockTxVariantFindMany = vi.fn();
const mockTxVariantDeleteMany = vi.fn();
const mockTxVariantCreateMany = vi.fn();
const mockTxVariantUpdate = vi.fn();
const mockTxVariantCreate = vi.fn();
const mockProductFindFirst = vi.fn();
const mockProductUpdate = vi.fn();

vi.mock("@/lib/auth", () => ({
  getCurrentMerchant: vi.fn(async () => ({ id: "merch_1", email: "m@ondar.ng" })),
}));

vi.mock("@/lib/orderEmails", () => ({
  sendOrderStatusEmail: vi.fn(),
  sendMerchantNewOrderEmail: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    order: {
      findFirst: (...args: unknown[]) => mockTxOrderFindFirst(...args),
      findUnique: (...args: unknown[]) => mockTxOrderFindFirst(...args),
    },
    product: {
      findFirst: (...args: unknown[]) => mockProductFindFirst(...args),
    },
    $transaction: async (fn: (tx: any) => Promise<any>) => {
      const tx = {
        order: {
          findFirst: (...args: unknown[]) => mockTxOrderFindFirst(...args),
          updateMany: (...args: unknown[]) => mockTxOrderUpdateMany(...args),
        },
        product: {
          findFirst: (...args: unknown[]) => mockTxProductFindFirst(...args),
          update: (...args: unknown[]) => mockTxProductUpdate(...args),
        },
        productVariant: {
          findMany: (...args: unknown[]) => mockTxVariantFindMany(...args),
          deleteMany: (...args: unknown[]) => mockTxVariantDeleteMany(...args),
          createMany: (...args: unknown[]) => mockTxVariantCreateMany(...args),
          update: (...args: unknown[]) => mockTxVariantUpdate(...args),
          create: (...args: unknown[]) => mockTxVariantCreate(...args),
          findUnique: vi.fn(),
        },
        stockAudit: { create: vi.fn() },
        customer: { upsert: vi.fn() },
        orderEvent: { create: vi.fn() },
      };
      return fn(tx);
    },
  },
}));

import { PATCH as orderPatch } from "@/app/api/orders/[id]/route";
import { PATCH as productPatch } from "@/app/api/products/[id]/route";

describe("OSM-01 + STK-01 stock & variant integrity", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("OSM-01: CONFIRM_PAYMENT on a CANCELLED order returns 409 when available stock is insufficient", async () => {
    const cancelledOrder = {
      id: "ord_cancelled",
      merchantId: "merch_1",
      orderNumber: 101,
      orderStatus: "CANCELLED",
      paymentStatus: "AWAITING_PAYMENT",
      customerName: "Ada",
      customerPhone: "08012345678",
      customerEmail: "ada@example.com",
      totalKobo: BigInt(500000),
      lines: [
        {
          id: "line_1",
          productId: "prod_1",
          variantId: null,
          quantity: 5,
          name: "Red Bag",
        },
      ],
    };

    mockTxOrderFindFirst.mockResolvedValue(cancelledOrder);
    mockTxOrderUpdateMany.mockResolvedValue({ count: 1 });
    // 5 on hand, 5 reserved by another active order -> 0 available
    mockTxProductFindFirst.mockResolvedValue({
      id: "prod_1",
      merchantId: "merch_1",
      trackStock: true,
      stockOnHand: 5,
      stockReserved: 5,
    });

    const req = new NextRequest("http://localhost/api/orders/ord_cancelled", {
      method: "PATCH",
      body: JSON.stringify({ action: "CONFIRM_PAYMENT" }),
    });

    const res = await orderPatch(req, { params: Promise.resolve({ id: "ord_cancelled" }) });
    expect(res.status).toBe(409);
    expect(mockTxProductUpdate).not.toHaveBeenCalled();
  });

  it("STK-01: PATCH /api/products/[id] updates existing variants in place without deleting/recreating", async () => {
    mockProductFindFirst.mockResolvedValue({
      id: "prod_1",
      merchantId: "merch_1",
      name: "Shirt",
      priceKobo: BigInt(500000),
      trackStock: true,
      images: [],
    });

    mockTxVariantFindMany.mockResolvedValue([
      { id: "var_m", title: "M", stockReserved: 2 },
    ]);
    mockTxVariantUpdate.mockResolvedValue({ id: "var_m", title: "M", stockOnHand: 8, stockReserved: 2 });
    mockTxProductUpdate.mockResolvedValue({
      id: "prod_1",
      name: "Shirt",
      priceKobo: BigInt(500000),
      costKobo: null,
      compareAtPriceKobo: null,
      images: [],
      variants: [{ id: "var_m", title: "M", stockOnHand: 8, stockReserved: 2, priceKobo: null, costKobo: null }],
    });

    const req = new NextRequest("http://localhost/api/products/prod_1", {
      method: "PATCH",
      body: JSON.stringify({
        variants: [{ id: "var_m", title: "M", stockOnHand: 8 }],
      }),
    });

    const res = await productPatch(req, { params: Promise.resolve({ id: "prod_1" }) });
    expect(res.status).toBe(200);
    expect(mockTxVariantDeleteMany).not.toHaveBeenCalled();
    expect(mockTxVariantCreateMany).not.toHaveBeenCalled();
    expect(mockTxVariantUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "var_m" },
      })
    );
  });
});
