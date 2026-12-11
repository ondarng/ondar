import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const {
  mockGetCurrentMerchant,
  mockTransaction,
  mockProductFindFirst,
  mockProductUpdate,
  mockStockAuditCreate,
  mockOrderCounterUpsert,
  mockOrderCreate,
  mockCustomerUpsert,
  mockOrderEventCreate,
} = vi.hoisted(() => ({
  mockGetCurrentMerchant: vi.fn(),
  mockTransaction: vi.fn(),
  mockProductFindFirst: vi.fn(),
  mockProductUpdate: vi.fn(),
  mockStockAuditCreate: vi.fn(),
  mockOrderCounterUpsert: vi.fn(),
  mockOrderCreate: vi.fn(),
  mockCustomerUpsert: vi.fn(),
  mockOrderEventCreate: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({
  getCurrentMerchant: mockGetCurrentMerchant,
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    $transaction: mockTransaction,
  },
}));

import { POST as postRecordOrder } from "@/app/api/orders/record/route";

describe("Day 8 Fix 1: POST /api/orders/record paid/unpaid & Customer upsert", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetCurrentMerchant.mockResolvedValue({ id: "merchant-1" });
    mockOrderCounterUpsert.mockResolvedValue({ nextOrderNumber: 1002 });
    mockOrderCreate.mockImplementation(async ({ data }: any) => ({
      id: "order-rec-1",
      orderNumber: data.orderNumber,
      ...data,
    }));

    mockTransaction.mockImplementation(async (cb: (tx: any) => Promise<any>) => {
      return cb({
        product: {
          findFirst: mockProductFindFirst,
          update: mockProductUpdate,
        },
        stockAudit: { create: mockStockAuditCreate },
        orderCounter: { upsert: mockOrderCounterUpsert },
        order: { create: mockOrderCreate },
        customer: { upsert: mockCustomerUpsert },
        orderEvent: { create: mockOrderEventCreate },
      });
    });
  });

  it("unpaid DM sale reserves stock (does not deduct stockOnHand), sets 6h hold, and creates customer as lead", async () => {
    mockProductFindFirst.mockResolvedValue({
      id: "prod-1",
      merchantId: "merchant-1",
      name: "Red Bag",
      priceKobo: BigInt(1_500_000),
      trackStock: true,
      stockOnHand: 5,
      stockReserved: 1,
    });

    const req = new NextRequest("http://localhost/api/orders/record", {
      method: "POST",
      body: JSON.stringify({
        items: [{ productId: "prod-1", quantity: 2 }],
        customerName: "Adaeze",
        customerPhone: "0803 111 2222",
        paymentStatus: "AWAITING_PAYMENT",
        paymentMethod: "Bank transfer",
      }),
    });

    const res = await postRecordOrder(req);
    expect(res.status).toBe(200);

    expect(mockProductUpdate).toHaveBeenCalledWith({
      where: { id: "prod-1" },
      data: { stockReserved: 3 },
    });

    expect(mockStockAuditCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          reason: "RESERVE_HOLD",
          beforeOnHand: 5,
          afterOnHand: 5,
          beforeReserved: 1,
          afterReserved: 3,
        }),
      })
    );

    const orderData = mockOrderCreate.mock.calls[0][0].data;
    expect(orderData.orderStatus).toBe("AWAITING_PAYMENT");
    expect(orderData.paymentStatus).toBe("AWAITING_PAYMENT");
    expect(orderData.paymentRoute).toBe("BANK_TRANSFER");
    expect(orderData.holdExpiresAt).toBeInstanceOf(Date);
    expect(orderData.paymentConfirmedAt).toBeNull();

    expect(mockCustomerUpsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          merchantId_phone: { merchantId: "merchant-1", phone: "08031112222" },
        },
        create: expect.objectContaining({
          name: "Adaeze",
          totalOrders: 0,
          totalSpentKobo: BigInt(0),
        }),
      })
    );
  });

  it("paid DM sale deducts stockOnHand and increments Customer totals", async () => {
    mockProductFindFirst.mockResolvedValue({
      id: "prod-1",
      merchantId: "merchant-1",
      name: "Red Bag",
      priceKobo: BigInt(1_000_000),
      trackStock: true,
      stockOnHand: 5,
      stockReserved: 0,
    });

    const req = new NextRequest("http://localhost/api/orders/record", {
      method: "POST",
      body: JSON.stringify({
        items: [{ productId: "prod-1", quantity: 2 }],
        customerName: "Chidi",
        customerPhone: "0802-555-0199",
        paymentStatus: "PAID",
        paymentMethod: "Cash",
      }),
    });

    const res = await postRecordOrder(req);
    expect(res.status).toBe(200);

    expect(mockProductUpdate).toHaveBeenCalledWith({
      where: { id: "prod-1" },
      data: { stockOnHand: 3 },
    });

    expect(mockCustomerUpsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          merchantId_phone: { merchantId: "merchant-1", phone: "08025550199" },
        },
        create: expect.objectContaining({
          totalOrders: 1,
          totalSpentKobo: BigInt(2_000_000),
        }),
        update: expect.objectContaining({
          totalOrders: { increment: 1 },
          totalSpentKobo: { increment: BigInt(2_000_000) },
        }),
      })
    );
  });
});
