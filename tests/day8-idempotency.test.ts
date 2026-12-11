import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const {
  mockGetCurrentMerchant,
  state,
  mockTransaction,
  mockDebtFindFirst,
  mockDebtCreate,
} = vi.hoisted(() => {
  const s = {
    orders: [] as any[],
    debts: [] as any[],
    stockOnHand: 10,
  };

  return {
    mockGetCurrentMerchant: vi.fn(),
    state: s,
    mockDebtFindFirst: vi.fn(async ({ where }: any) => {
      return (
        s.debts.find(
          (d) => d.merchantId === where.merchantId && d.idempotencyKey === where.idempotencyKey
        ) || null
      );
    }),
    mockDebtCreate: vi.fn(async ({ data }: any) => {
      const created = {
        id: `debt-${s.debts.length + 1}`,
        ...data,
        createdAt: new Date(),
        payments: [],
      };
      s.debts.push(created);
      return created;
    }),
    mockTransaction: vi.fn(async (cb: (tx: any) => Promise<any>) =>
      cb({
        order: {
          findFirst: async ({ where }: any) =>
            s.orders.find(
              (o) =>
                o.merchantId === where.merchantId &&
                o.idempotencyKey === where.idempotencyKey
            ) || null,
          create: async ({ data }: any) => {
            const ord = { id: `ord-${s.orders.length + 1}`, ...data };
            s.orders.push(ord);
            return ord;
          },
        },
        product: {
          findFirst: async () => ({
            id: "prod-1",
            merchantId: "merchant-1",
            name: "Red Bag",
            priceKobo: BigInt(500_000),
            trackStock: true,
            stockOnHand: s.stockOnHand,
            stockReserved: 0,
          }),
          update: async ({ data }: any) => {
            if (typeof data.stockOnHand === "number") {
              s.stockOnHand = data.stockOnHand;
            }
          },
        },
        stockAudit: { create: async () => ({}) },
        orderCounter: { upsert: async () => ({ nextOrderNumber: 1002 }) },
        customer: { upsert: async () => ({}) },
        orderEvent: { create: async () => ({}) },
      })
    ),
  };
});

vi.mock("@/lib/auth", () => ({
  getCurrentMerchant: mockGetCurrentMerchant,
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    $transaction: mockTransaction,
    debtRecord: {
      findFirst: mockDebtFindFirst,
      create: mockDebtCreate,
    },
  },
}));

import { POST as postRecordOrder } from "@/app/api/orders/record/route";
import { POST as postDebt } from "@/app/api/debts/route";

describe("Day 8 Fix 3: Idempotent record-sale & debt creation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.orders = [];
    state.debts = [];
    state.stockOnHand = 10;
    mockGetCurrentMerchant.mockResolvedValue({ id: "merchant-1" });
  });

  it("deduplicates repeated POST /api/orders/record with same idempotencyKey without double-deducting stock", async () => {
    const payload = {
      idempotencyKey: "key-rec-123",
      items: [{ productId: "prod-1", quantity: 2 }],
      customerName: "Bola",
      customerPhone: "08012345678",
      paymentStatus: "PAID",
    };

    const res1 = await postRecordOrder(
      new NextRequest("http://localhost/api/orders/record", {
        method: "POST",
        body: JSON.stringify(payload),
      })
    );
    const body1 = await res1.json();
    expect(res1.status).toBe(200);
    expect(body1.deduplicated).toBe(false);
    expect(state.stockOnHand).toBe(8);

    const res2 = await postRecordOrder(
      new NextRequest("http://localhost/api/orders/record", {
        method: "POST",
        body: JSON.stringify(payload),
      })
    );
    const body2 = await res2.json();
    expect(res2.status).toBe(200);
    expect(body2.deduplicated).toBe(true);
    expect(body2.orderId).toBe(body1.orderId);
    expect(state.orders).toHaveLength(1);
    expect(state.stockOnHand).toBe(8);
  });

  it("deduplicates repeated POST /api/debts with same idempotencyKey", async () => {
    const payload = {
      idempotencyKey: "key-debt-456",
      customerName: "Tunde",
      description: "2 Sneakers",
      totalAmountKobo: 2_000_000,
    };

    const res1 = await postDebt(
      new NextRequest("http://localhost/api/debts", {
        method: "POST",
        body: JSON.stringify(payload),
      })
    );
    const body1 = await res1.json();
    expect(res1.status).toBe(201);
    expect(body1.deduplicated).toBe(false);

    const res2 = await postDebt(
      new NextRequest("http://localhost/api/debts", {
        method: "POST",
        body: JSON.stringify(payload),
      })
    );
    const body2 = await res2.json();
    expect(res2.status).toBe(200);
    expect(body2.deduplicated).toBe(true);
    expect(body2.debt.id).toBe(body1.debt.id);
    expect(state.debts).toHaveLength(1);
  });
});
