import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const state = {
  orders: [] as any[],
  stockReserved: 0,
  advisoryLocks: [] as unknown[],
  orderCounter: 100,
};

vi.mock("@/lib/orderEmails", () => ({
  sendOrderStatusEmail: vi.fn(),
  sendMerchantNewOrderEmail: vi.fn(),
  sendMerchantOrderAlertEmail: vi.fn(),
  sendCustomerOrderTrackingEmail: vi.fn(),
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
          variants: [
            { id: "var_1", title: "Red", stockOnHand: 5, stockReserved: 0, priceKobo: null },
            { id: "var_2", title: "Blue", stockOnHand: 5, stockReserved: 0, priceKobo: null },
          ],
        },
      ]),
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
            if (!where?.createdAt?.gte) return null;
            return (
              state.orders.find(
                (o) =>
                  o.merchantId === where.merchantId &&
                  o.customerPhone === where.customerPhone &&
                  (where.deliveryAddress === undefined || o.deliveryAddress === where.deliveryAddress) &&
                  (where.paymentRoute === undefined || o.paymentRoute === where.paymentRoute) &&
                  (where.totalKobo === undefined || o.totalKobo === where.totalKobo) &&
                  o.paymentStatus === "AWAITING_PAYMENT" &&
                  o.createdAt >= where.createdAt.gte
              ) || null
            );
          }),
          create: vi.fn(async ({ data }: any) => {
            const created = {
              id: `ord_${state.orders.length + 1}`,
              orderNumber: ++state.orderCounter,
              publicToken: `tok_${state.orders.length + 1}`,
              merchantId: data.merchantId,
              customerPhone: data.customerPhone,
              deliveryAddress: data.deliveryAddress ?? null,
              paymentRoute: data.paymentRoute,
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
          upsert: vi.fn(async () => ({ lastNumber: state.orderCounter + 1 })),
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
        productVariant: {
          findUnique: vi.fn(async () => ({ id: "var_1", stockOnHand: 5, stockReserved: 0 })),
          update: vi.fn(),
        },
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

describe("Order deduplication with advisory lock (no schema change)", () => {
  beforeEach(() => {
    state.orders = [];
    state.stockReserved = 0;
    state.advisoryLocks = [];
    state.orderCounter = 100;
  });

  it("returns existing pending order and reserves stock once for duplicate/concurrent submissions within 2 minutes", async () => {
    const makeReq = () =>
      new NextRequest("http://localhost/api/orders", {
        method: "POST",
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

    expect(d1.error || res1.status).toBe(res1.status < 300 ? res1.status : "NO_ERROR");
    expect(res1.status).toBeLessThan(300);
    expect(d2.error || res2.status).toBe(res2.status < 300 ? res2.status : "NO_ERROR");
    expect(res2.status).toBeLessThan(300);
    expect(state.advisoryLocks.length).toBeGreaterThanOrEqual(2);
    expect(state.orders.length).toBe(1);
    expect(state.stockReserved).toBe(2);
    expect(d1.publicToken).toBe(d2.publicToken);
    expect(d1.orderNumber).toBe(d2.orderNumber);
  });

  it("creates SEPARATE orders for different variant, quantity, delivery address, or buyer phone", async () => {
    const postOrder = (overrides: Record<string, unknown> = {}) =>
      ordersPost(
        new NextRequest("http://localhost/api/orders", {
          method: "POST",
          body: JSON.stringify({
            storeSlug: "amara",
            customerName: "Ada",
            customerPhone: "08012345678",
            customerEmail: "ada@example.com",
            deliveryType: "delivery",
            deliveryState: "Enugu",
            deliveryArea: "Independence Layout",
            deliveryAddress: "14 Aina Street",
            items: [{ productId: "prod_1", variantId: "var_1", quantity: 1 }],
            ...overrides,
          }),
        })
      );

    const r1 = await postOrder();
    const r2 = await postOrder({ items: [{ productId: "prod_1", variantId: "var_2", quantity: 1 }] }); // different variant
    const r3 = await postOrder({ items: [{ productId: "prod_1", variantId: "var_1", quantity: 2 }] }); // different quantity
    const r4 = await postOrder({ deliveryAddress: "99 Market Road" }); // different delivery address
    const r5 = await postOrder({ customerPhone: "08099998888" }); // different buyer phone

    expect(r1.status).toBeLessThan(300);
    expect(r2.status).toBeLessThan(300);
    expect(r3.status).toBeLessThan(300);
    expect(r4.status).toBeLessThan(300);
    expect(r5.status).toBeLessThan(300);
    expect(state.orders.length).toBe(5);
  });
});
