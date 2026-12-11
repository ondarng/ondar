import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { Prisma } from "@prisma/client";

const {
  mockGetCurrentMerchant,
  state,
  mockTransaction,
} = vi.hoisted(() => {
  const sharedState = {
    stockOnHand: 1,
    stockReserved: 0,
    variantOnHand: 1,
    variantReserved: 0,
    nextOrderNumber: 1001,
    ordersCreated: 0,
    isolationLevels: [] as Array<string | undefined>,
  };

  let txQueue = Promise.resolve();

  const txFn = vi.fn(async (cb: (tx: any) => Promise<any>, options?: { isolationLevel?: string }) => {
    sharedState.isolationLevels.push(options?.isolationLevel);

    // Only serialize if Serializable isolation is requested; otherwise allow race!
    const run = async () => {
      const tx = {
        product: {
          findFirst: async () => ({
            id: "prod-last",
            merchantId: "merchant-1",
            name: "Red Bag",
            category: "Bags",
            priceKobo: BigInt(1_500_000),
            status: "ACTIVE",
            trackStock: true,
            stockOnHand: sharedState.stockOnHand,
            stockReserved: sharedState.stockReserved,
            variants: [
              {
                id: "var-red",
                title: "Red",
                priceKobo: BigInt(1_500_000),
                stockOnHand: sharedState.variantOnHand,
                stockReserved: sharedState.variantReserved,
              },
            ],
          }),
          findUniqueOrThrow: async () => ({
            id: "prod-last",
            trackStock: true,
            stockOnHand: sharedState.stockOnHand,
            stockReserved: sharedState.stockReserved,
          }),
          update: async ({ data }: any) => {
            if (typeof data.stockOnHand === "number") {
              sharedState.stockOnHand = data.stockOnHand;
            }
            if (typeof data.stockReserved === "number") {
              sharedState.stockReserved = data.stockReserved;
            } else if (data.stockReserved?.increment) {
              sharedState.stockReserved += data.stockReserved.increment;
            }
          },
        },
        productVariant: {
          update: async ({ data }: any) => {
            if (data.stockReserved?.increment) {
              sharedState.variantReserved += data.stockReserved.increment;
            }
          },
        },
        stockAudit: { create: async () => ({}) },
        orderCounter: {
          upsert: async () => {
            const next = sharedState.nextOrderNumber + 1;
            sharedState.nextOrderNumber = next;
            return { nextOrderNumber: next };
          },
        },
        order: {
          findFirst: async () => null,
          create: async ({ data }: any) => {
            sharedState.ordersCreated += 1;
            return {
              id: `ord-${sharedState.ordersCreated}`,
              orderNumber: data.orderNumber,
              publicToken: `tok-${sharedState.ordersCreated}`,
              totalKobo: data.totalKobo,
              holdExpiresAt: data.holdExpiresAt ?? new Date(),
              ...data,
            };
          },
        },
        customer: { upsert: async () => ({}) },
        orderEvent: { create: async () => ({}) },
        customCheckoutLink: {
          create: async ({ data }: any) => ({
            id: "ccl-1",
            token: "ccl-tok-1",
            ...data,
          }),
        },
      };

      // Yield microtask to expose non-serialized read-then-write races
      await Promise.resolve();
      return cb(tx);
    };

    if (options?.isolationLevel === Prisma.TransactionIsolationLevel.Serializable) {
      const result = txQueue.then(run);
      txQueue = result.catch(() => undefined);
      return result;
    }

    return run();
  });

  return {
    mockGetCurrentMerchant: vi.fn(),
    state: sharedState,
    mockTransaction: txFn,
  };
});

vi.mock("@/lib/auth", () => ({
  getCurrentMerchant: mockGetCurrentMerchant,
}));

vi.mock("@/lib/rateLimit", () => ({
  checkRateLimit: vi.fn(() => ({ allowed: true })),
  getClientIp: vi.fn(() => "127.0.0.1"),
}));

vi.mock("@/lib/orderEmails", () => ({
  sendMerchantOrderAlertEmail: vi.fn(async () => {}),
  sendCustomerOrderTrackingEmail: vi.fn(async () => {}),
}));

vi.mock("@/lib/holdExpiry", () => ({
  triggerLazyHoldRelease: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    businessProfile: {
      findUnique: vi.fn(async () => ({
        merchantId: "merchant-1",
        slug: "test-shop",
        businessName: "Test Shop",
        pickupEnabled: true,
        merchant: {
          email: "merchant@test.com",
          payoutAccount: {
            isVerified: true,
            bankName: "Test Bank",
            accountNumber: "0123456789",
            accountName: "Test Shop",
          },
          paymentConfig: { feeBearer: "MERCHANT" },
        },
      })),
    },
    shippingRate: { findMany: vi.fn(async () => []) },
    $transaction: mockTransaction,
  },
}));

import { POST as postStorefrontOrder } from "@/app/api/orders/route";
import { POST as postRecordOrder } from "@/app/api/orders/record/route";
import { POST as postCustomCheckout } from "@/app/api/custom-checkout/route";

describe("Day 8 Fix 2: Serializable isolation & variant reservation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.stockOnHand = 1;
    state.stockReserved = 0;
    state.variantOnHand = 1;
    state.variantReserved = 0;
    state.nextOrderNumber = 1001;
    state.ordersCreated = 0;
    state.isolationLevels = [];
    mockGetCurrentMerchant.mockResolvedValue({ id: "merchant-1" });
  });

  it("prevents oversell when storefront buyer and DM buyer race on the last unit", async () => {
    const storefrontReq = new NextRequest("http://localhost/api/orders", {
      method: "POST",
      body: JSON.stringify({
        storeSlug: "test-shop",
        customerName: "Storefront Buyer",
        customerPhone: "08011111111",
        customerEmail: "buyer@example.com",
        deliveryType: "pickup",
        items: [{ productId: "prod-last", quantity: 1 }],
      }),
    });

    const dmReq = new NextRequest("http://localhost/api/orders/record", {
      method: "POST",
      body: JSON.stringify({
        items: [{ productId: "prod-last", quantity: 1 }],
        customerName: "DM Buyer",
        customerPhone: "08022222222",
        paymentStatus: "PAID",
      }),
    });

    const [storefrontRes, dmRes] = await Promise.all([
      postStorefrontOrder(storefrontReq),
      postRecordOrder(dmReq),
    ]);

    const statuses = [storefrontRes.status, dmRes.status].sort();
    expect(statuses[0]).toBe(200);
    expect(statuses[1]).toBeGreaterThanOrEqual(400);
    expect(state.ordersCreated).toBe(1);
    expect(state.stockOnHand - state.stockReserved).toBe(0);
    expect(state.isolationLevels).toEqual([
      Prisma.TransactionIsolationLevel.Serializable,
      Prisma.TransactionIsolationLevel.Serializable,
    ]);
  });

  it("reserves variant stock and uses Serializable isolation in POST /api/custom-checkout", async () => {
    const req = new NextRequest("http://localhost/api/custom-checkout", {
      method: "POST",
      body: JSON.stringify({
        items: [
          {
            productId: "prod-last",
            variantId: "var-red",
            name: "Red Bag",
            agreedPriceKobo: 1_500_000,
            quantity: 1,
          },
        ],
      }),
    });

    const res = await postCustomCheckout(req);
    expect(res.status).toBe(200);
    expect(state.variantReserved).toBe(1);
    expect(state.stockReserved).toBe(1);
    expect(state.isolationLevels).toContain(Prisma.TransactionIsolationLevel.Serializable);
  });
});
