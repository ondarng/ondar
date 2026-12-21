import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const mockSendMerchantAlert = vi.fn();
const mockSendCustomerTracking = vi.fn();

const state = {
  orders: [] as any[],
  stockReserved: 0,
  advisoryLocks: [] as unknown[],
  orderCounter: 100,
};

vi.mock("@/lib/orderEmails", () => ({
  sendOrderStatusEmail: vi.fn(),
  sendMerchantNewOrderEmail: vi.fn(),
  sendMerchantOrderAlertEmail: (...args: unknown[]) => mockSendMerchantAlert(...args),
  sendCustomerOrderTrackingEmail: (...args: unknown[]) => mockSendCustomerTracking(...args),
}));

vi.mock("@/lib/holdExpiry", () => ({
  triggerLazyHoldRelease: vi.fn(async () => {}),
}));

let txQueue = Promise.resolve();

vi.mock("@/lib/prisma", () => ({
  prisma: {
    businessProfile: {
      findUnique: vi.fn(async () => ({
        merchantId: "merch_1",
        slug: "amara",
        businessName: "Amara Studio",
        deliveryEnabled: true,
        pickupEnabled: true,
        merchant: {
          plan: "PRO",
          trialEndsAt: new Date(Date.now() + 86400_000),
          paidUntil: new Date(Date.now() + 86400_000),
          payoutAccount: { bankName: "GTBank", accountNumber: "0123456789", accountName: "Amara", isVerified: true },
        },
      })),
      findFirst: vi.fn(async () => ({
        merchantId: "merch_1",
        slug: "amara",
        businessName: "Amara Studio",
        deliveryEnabled: true,
        pickupEnabled: true,
        merchant: {
          plan: "PRO",
          trialEndsAt: new Date(Date.now() + 86400_000),
          paidUntil: new Date(Date.now() + 86400_000),
          payoutAccount: { bankName: "GTBank", accountNumber: "0123456789", accountName: "Amara", isVerified: true },
        },
      })),
    },
    shippingRate: { findMany: vi.fn(async () => []) },
    product: {
      findMany: vi.fn(async () => [
        {
          id: "prod_1",
          merchantId: "merch_1",
          name: "Red Bag",
          priceKobo: BigInt(500000),
          stockOnHand: 10,
          stockReserved: state.stockReserved,
          trackStock: true,
          status: "ACTIVE",
          variants: [],
        },
      ]),
    },
    order: {
      findFirst: vi.fn(async ({ where }: any) => {
        if (!where?.idempotencyKey) return null;
        return (
          state.orders.find(
            (o) => o.merchantId === where.merchantId && o.idempotencyKey === where.idempotencyKey
          ) || null
        );
      }),
    },
    $transaction: async (fn: (tx: any) => Promise<any>) => {
      const run = txQueue.then(async () => {
        const tx = {
          $executeRaw: vi.fn(async (...args: unknown[]) => {
            state.advisoryLocks.push(args);
            return 1;
          }),
          order: {
            findFirst: vi.fn(async ({ where }: any) => {
              if (!where?.idempotencyKey) return null;
              return (
                state.orders.find(
                  (o) => o.merchantId === where.merchantId && o.idempotencyKey === where.idempotencyKey
                ) || null
              );
            }),
            create: vi.fn(async ({ data }: any) => {
              const created = {
                id: `ord_${state.orders.length + 1}`,
                orderNumber: ++state.orderCounter,
                publicToken: `tok_${state.orders.length + 1}`,
                merchantId: data.merchantId,
                idempotencyKey: data.idempotencyKey ?? null,
                customerPhone: data.customerPhone,
                totalKobo: data.totalKobo,
                paymentStatus: data.paymentStatus,
                orderStatus: data.orderStatus,
                holdExpiresAt: data.holdExpiresAt,
                createdAt: new Date(),
                lines: (data.lines?.create || []).map((l: any, idx: number) => ({
                  id: `line_${idx + 1}`,
                  ...l,
                })),
              };
              state.orders.push(created);
              return created;
            }),
          },
          orderCounter: {
            upsert: vi.fn(async () => ({ nextOrderNumber: state.orderCounter + 2 })),
          },
          product: {
            findFirst: vi.fn(async () => ({
              id: "prod_1",
              merchantId: "merch_1",
              name: "Red Bag",
              priceKobo: BigInt(500000),
              stockOnHand: 10,
              stockReserved: state.stockReserved,
              trackStock: true,
              status: "ACTIVE",
            })),
            findUniqueOrThrow: vi.fn(async () => ({
              id: "prod_1",
              merchantId: "merch_1",
              name: "Red Bag",
              priceKobo: BigInt(500000),
              stockOnHand: 10,
              stockReserved: state.stockReserved,
              trackStock: true,
              status: "ACTIVE",
            })),
            update: vi.fn(async ({ data }: any) => {
              if (typeof data.stockReserved === "number") {
                state.stockReserved = data.stockReserved;
              } else if (data.stockReserved?.increment) {
                state.stockReserved += data.stockReserved.increment;
              }
              return {};
            }),
            updateMany: vi.fn(async ({ data }: any) => {
              state.stockReserved += data.stockReserved?.increment || 0;
              return { count: 1 };
            }),
          },
          stockAudit: { create: vi.fn() },
          customer: { upsert: vi.fn() },
          orderEvent: { create: vi.fn() },
        };
        return fn(tx);
      });
      txQueue = run.then(() => {}, () => {});
      return run;
    },
  },
}));

import { POST as ordersPost } from "@/app/api/orders/route";

describe("Order idempotencyKey + advisory lock (no 2m dedup)", () => {
  beforeEach(() => {
    state.orders = [];
    state.stockReserved = 0;
    state.advisoryLocks = [];
    state.orderCounter = 100;
    vi.clearAllMocks();
  });

  it("two concurrent requests with the same Idempotency-Key create 1 order, reserve stock once, and send 1 email", async () => {
    const makeReq = () =>
      new NextRequest("http://localhost/api/orders", {
        method: "POST",
        headers: { "Idempotency-Key": "idem-key-1" },
        body: JSON.stringify({
          storeSlug: "amara",
          customerName: "Ada",
          customerPhone: "08012345678",
          customerEmail: "ada@example.com",
          deliveryType: "pickup",
          items: [{ productId: "prod_1", quantity: 2 }],
        }),
      });

    const [res1, res2] = await Promise.all([ordersPost(makeReq()), ordersPost(makeReq())]);
    const d1 = await res1.json();
    const d2 = await res2.json();

    expect(res1.status).toBeLessThan(300);
    expect(res2.status).toBeLessThan(300);
    expect(state.advisoryLocks.length).toBeGreaterThanOrEqual(2);
    expect(state.orders.length).toBe(1);
    expect(state.stockReserved).toBe(2);
    expect(d1.publicToken).toBe(d2.publicToken);
    expect(mockSendMerchantAlert).toHaveBeenCalledTimes(1);
    expect(mockSendCustomerTracking).toHaveBeenCalledTimes(1);
  });

  it("identical carts with different Idempotency-Keys create two separate orders", async () => {
    const makeReq = (key: string) =>
      new NextRequest("http://localhost/api/orders", {
        method: "POST",
        headers: { "Idempotency-Key": key },
        body: JSON.stringify({
          storeSlug: "amara",
          customerName: "Ada",
          customerPhone: "08012345678",
          customerEmail: "ada@example.com",
          deliveryType: "pickup",
          items: [{ productId: "prod_1", quantity: 1 }],
        }),
      });

    const res1 = await ordersPost(makeReq("idem-key-A"));
    const res2 = await ordersPost(makeReq("idem-key-B"));

    expect(res1.status).toBeLessThan(300);
    expect(res2.status).toBeLessThan(300);
    expect(state.orders.length).toBe(2);
    expect(state.stockReserved).toBe(2);
  });
});
