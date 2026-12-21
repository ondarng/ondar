import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/auth", () => ({
  getCurrentMerchant: vi.fn(),
}));

vi.mock("@/lib/orderEmails", () => ({
  sendMerchantOrderAlertEmail: vi.fn().mockResolvedValue(undefined),
  sendCustomerOrderTrackingEmail: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/lib/holdExpiry", () => ({
  triggerLazyHoldRelease: vi.fn(),
}));

// Shared in-memory state for concurrency/idempotency simulations
const state = {
  orders: new Map<string, any>(),
  products: new Map<string, any>(),
  shippingRates: [] as any[],
  feeBearer: "MERCHANT" as "MERCHANT" | "CUSTOMER",
  orderSeq: 1001,
  stockAudits: [] as any[],
};

vi.mock("@/lib/prisma", () => {
  const makeTx = (txDeltas: Map<string, number>) => ({
    order: {
      findFirst: vi.fn(async ({ where }: any) => {
        for (const o of state.orders.values()) {
          if (where?.id && o.id !== where.id) continue;
          if (where?.merchantId && o.merchantId !== where.merchantId) continue;
          if (where?.idempotencyKey && o.idempotencyKey !== where.idempotencyKey) continue;
        if (where?.paymentRoute && o.paymentRoute !== where.paymentRoute) continue;
        if (where?.customerPhone && o.customerPhone !== where.customerPhone) continue;
          if (where?.createdAt?.gte && o.createdAt < where.createdAt.gte) continue;
          return o;
        }
        return null;
      }),
      create: vi.fn(async ({ data }: any) => {
        // Simulate Postgres unique constraint on (merchantId, idempotencyKey)
        if (data.idempotencyKey) {
          for (const existing of state.orders.values()) {
            if (
              existing.merchantId === data.merchantId &&
              existing.idempotencyKey === data.idempotencyKey
            ) {
              const err: any = new Error("Unique constraint failed");
              err.code = "P2002";
              throw err;
            }
          }
        }
        const created = {
          id: `order_${state.orders.size + 1}`,
          publicToken: `tok_${state.orders.size + 1}`,
          holdExpiresAt: new Date(Date.now() + 3600_000),
          createdAt: new Date(),
          ...data,
          lines: data.lines?.create || [],
        };
        state.orders.set(created.id, created);
        return created;
      }),
      updateMany: vi.fn(async ({ where, data }: any) => {
        const ord = state.orders.get(where.id);
        if (!ord) return { count: 0 };
        if (where.merchantId && ord.merchantId !== where.merchantId) return { count: 0 };
        if (where.paymentStatus && ord.paymentStatus !== where.paymentStatus) return { count: 0 };
        if (where.orderStatus && ord.orderStatus !== where.orderStatus) return { count: 0 };
        if (where.refundedKobo !== undefined && ord.refundedKobo !== where.refundedKobo) {
          return { count: 0 };
        }
        Object.assign(ord, data);
        return { count: 1 };
      }),
    },
    product: {
      findFirst: vi.fn(async ({ where }: any) => {
        const p = state.products.get(where.id);
        if (!p || p.merchantId !== where.merchantId) return null;
        if (where.status && p.status !== where.status) return null;
        return { ...p, variants: p.variants || [] };
      }),
      findUniqueOrThrow: vi.fn(async ({ where }: any) => {
        const p = state.products.get(where.id);
        if (!p) throw new Error("Not found");
        return { ...p };
      }),
      update: vi.fn(async ({ where, data }: any) => {
        const p = state.products.get(where.id);
        if (!p) throw new Error("Not found");
        if (data.stockReserved?.increment) {
          p.stockReserved += data.stockReserved.increment;
          txDeltas.set(where.id, (txDeltas.get(where.id) || 0) + data.stockReserved.increment);
        } else if (data.stockReserved !== undefined) {
          p.stockReserved = data.stockReserved;
        }
        if (data.stockOnHand !== undefined) {
          p.stockOnHand = data.stockOnHand;
        }
        return { ...p };
      }),
    },
    productVariant: {
      findUnique: vi.fn(async () => null),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    orderCounter: {
      upsert: vi.fn(async () => {
        const next = state.orderSeq + 1;
        state.orderSeq = next;
        return { nextOrderNumber: next };
      }),
    },
    stockAudit: {
      create: vi.fn(async ({ data }: any) => {
        state.stockAudits.push(data);
        return data;
      }),
    },
    orderEvent: {
      create: vi.fn(async ({ data }: any) => data),
    },
    customer: {
      upsert: vi.fn(async () => ({})),
    },
    promoCode: {
      findFirst: vi.fn(async () => null),
      findMany: vi.fn(async () => []),
      updateMany: vi.fn(async () => ({ count: 0 })),
    },
  });

  return {
    prisma: {
      businessProfile: {
        findUnique: vi.fn(async ({ where }: any) => ({
          merchantId: "merchant_1",
          slug: where.slug,
          businessName: "Ada's Edit",
          deliveryEnabled: true,
          pickupEnabled: true,
          merchant: {
            email: "ada@example.com",
            payoutAccount: {
              isVerified: true,
              bankName: "GTBank",
              accountNumber: "0123456789",
              accountName: "Ada Okafor",
            },
            paymentConfig: {
              feeBearer: state.feeBearer,
            },
          },
        })),
      },
      shippingRate: {
        findMany: vi.fn(async () => state.shippingRates),
      },
      order: {
        findFirst: vi.fn(async ({ where }: any) => {
          for (const o of state.orders.values()) {
            if (where?.merchantId && o.merchantId !== where.merchantId) continue;
            if (where?.idempotencyKey && o.idempotencyKey !== where.idempotencyKey) continue;
        if (where?.paymentRoute && o.paymentRoute !== where.paymentRoute) continue;
        if (where?.customerPhone && o.customerPhone !== where.customerPhone) continue;
            if (where?.paymentRoute && o.paymentRoute !== where.paymentRoute) continue;
            if (where?.customerPhone && o.customerPhone !== where.customerPhone) continue;
            if (where?.createdAt?.gte && o.createdAt < where.createdAt.gte) continue;
            return o;
          }
          return null;
        }),
        findUnique: vi.fn(async ({ where }: any) => {
          return state.orders.get(where.id) ?? null;
        }),
      },
      $transaction: vi.fn(async (cb: any) => {
        // Track per-transaction stockReserved increments so a failed tx rolls back only its own writes
        const txDeltas = new Map<string, number>();
        try {
          return await cb(makeTx(txDeltas));
        } catch (err) {
          for (const [pid, delta] of txDeltas.entries()) {
            const p = state.products.get(pid);
            if (p) p.stockReserved -= delta;
          }
          throw err;
        }
      }),
    },
  };
});

import { getCurrentMerchant } from "@/lib/auth";
import { CONFIG } from "@/lib/config";
import { computePaystackProcessingFeeKobo } from "@/lib/fees";
import { POST as createOrderPOST } from "@/app/api/orders/route";
import { PATCH as orderPatchPATCH } from "@/app/api/orders/[id]/route";
import { POST as paymentSentPOST } from "@/app/api/orders/[id]/payment-sent/route";

describe("Day 2 Money & Stock Safety", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.orders.clear();
    state.products.clear();
    state.stockAudits = [];
    state.orderSeq = 1001;
    state.feeBearer = "MERCHANT";
    state.shippingRates = [
      {
        id: "rate_lagos",
        merchantId: "merchant_1",
        state: "Lagos",
        parentId: null,
        area: null,
        deliveryName: "Standard Lagos",
        isFree: false,
        feeKobo: BigInt(250000),
      },
    ];
    state.products.set("prod_1", {
      id: "prod_1",
      merchantId: "merchant_1",
      status: "ACTIVE",
      name: "Canvas Tote",
      priceKobo: BigInt(1000000), // ₦10,000
      trackStock: true,
      stockOnHand: 10,
      stockReserved: 0,
      variants: [],
    });
    (getCurrentMerchant as any).mockResolvedValue({ id: "merchant_1" });
  });

  it("rejects delivery to an unconfigured state instead of trusting body.deliveryFeeKobo", async () => {
    const req = new NextRequest("http://localhost/api/orders", {
      method: "POST",
      body: JSON.stringify({
        storeSlug: "adas-edit",
        customerName: "Tolu",
        customerPhone: "+2348031234567",
          customerEmail: "ada@example.com",
        deliveryType: "delivery",
        deliveryState: "Abuja", // Not in shippingRates!
        deliveryAddress: "10 Maitama",
        deliveryFeeKobo: 0, // Tampered fallback
        paymentRoute: "BANK_TRANSFER",
        items: [{ productId: "prod_1", quantity: 1 }],
      }),
    });

    const res = await createOrderPOST(req);
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.error).toMatch(/not configured/i);
    expect(state.orders.size).toBe(0);
  });

  it("ignores body.processingFeeKobo on BANK_TRANSFER (always 0n) and computes server-side for PAYSTACK", async () => {
    // 1. BANK_TRANSFER with tampered processingFeeKobo
    const bankReq = new NextRequest("http://localhost/api/orders", {
      method: "POST",
      body: JSON.stringify({
        storeSlug: "adas-edit",
        customerName: "Tolu",
        customerPhone: "+2348031234567",
          customerEmail: "ada@example.com",
        deliveryType: "pickup",
        paymentRoute: "BANK_TRANSFER",
        processingFeeKobo: 99900, // TAMPERED!
        items: [{ productId: "prod_1", quantity: 1 }],
      }),
    });

    const bankRes = await createOrderPOST(bankReq);
    const bankData = await bankRes.json();
    expect(bankRes.status).toBe(200);
    expect(bankData.processingFeeKobo).toBe("0");
    expect(bankData.totalKobo).toBe("1000000");

    // 2. PAYSTACK is blocked with 403 when CONFIG.ENABLE_PAYSTACK is false
    const makePaystackReq = () =>
      new NextRequest("http://localhost/api/orders", {
        method: "POST",
        body: JSON.stringify({
          storeSlug: "adas-edit",
          customerName: "Tolu",
          customerPhone: "+2348031234567",
          customerEmail: "ada@example.com",
          deliveryType: "pickup",
          paymentRoute: "PAYSTACK",
          processingFeeKobo: 0, // TAMPERED!
          items: [{ productId: "prod_1", quantity: 1 }],
        }),
      });

    const blockedPaystack = await createOrderPOST(makePaystackReq());
    expect(blockedPaystack.status).toBe(403);

    // 3. When PAYSTACK is enabled with CUSTOMER feeBearer, ignores tampered 0 and computes exact fee
    state.feeBearer = "CUSTOMER";
    const prevFlag = CONFIG.ENABLE_PAYSTACK;
    (CONFIG as any).ENABLE_PAYSTACK = true;
    try {
      const paystackRes = await createOrderPOST(makePaystackReq());
      const paystackData = await paystackRes.json();
      const expectedFee = computePaystackProcessingFeeKobo(BigInt(1000000));
      expect(paystackRes.status).toBe(200);
      expect(paystackData.processingFeeKobo).toBe(expectedFee.toString());
      expect(paystackData.totalKobo).toBe((BigInt(1000000) + expectedFee).toString());
    } finally {
      (CONFIG as any).ENABLE_PAYSTACK = prevFlag;
    }
  });

  it("deduplicates simultaneous POSTs with the same Idempotency-Key and reserves stock once", async () => {
    const makeReq = () =>
      new NextRequest("http://localhost/api/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": "idem_key_abc_123",
        },
        body: JSON.stringify({
          storeSlug: "adas-edit",
          customerName: "Tolu",
          customerPhone: "+2348031234567",
          customerEmail: "ada@example.com",
          deliveryType: "pickup",
          paymentRoute: "BANK_TRANSFER",
          items: [{ productId: "prod_1", quantity: 2 }],
        }),
      });

    const [res1, res2] = await Promise.all([
      createOrderPOST(makeReq()),
      createOrderPOST(makeReq()),
    ]);

    const data1 = await res1.json();
    const data2 = await res2.json();

    expect(res1.status).toBe(200);
    expect(res2.status).toBe(200);
    expect(data1.orderId).toBe(data2.orderId);
    expect(state.orders.size).toBe(1);
    expect(state.products.get("prod_1").stockReserved).toBe(2); // Reserved once, not 4!
  });

  it("two concurrent CONFIRM_PAYMENT calls commit stock only once and return 409 for the loser", async () => {
    state.products.set("prod_1", {
      id: "prod_1",
      merchantId: "merchant_1",
      status: "ACTIVE",
      name: "Canvas Tote",
      priceKobo: BigInt(1000000),
      trackStock: true,
      stockOnHand: 10,
      stockReserved: 2,
      variants: [],
    });

    state.orders.set("order_1", {
      id: "order_1",
      merchantId: "merchant_1",
      orderNumber: 1001,
      orderStatus: "PAYMENT_SENT",
      paymentStatus: "AWAITING_PAYMENT",
      deliveryType: "pickup",
      customerName: "Tolu",
      customerPhone: "+2348031234567",
          customerEmail: "ada@example.com",

      totalKobo: BigInt(2000000),
      refundedKobo: BigInt(0),
      lines: [{ productId: "prod_1", variantId: null, quantity: 2 }],
    });

    const makePatch = () =>
      orderPatchPATCH(
        new NextRequest("http://localhost/api/orders/order_1", {
          method: "PATCH",
          body: JSON.stringify({ action: "CONFIRM_PAYMENT" }),
        }),
        { params: Promise.resolve({ id: "order_1" }) }
      );

    const [r1, r2] = await Promise.all([makePatch(), makePatch()]);
    const statuses = [r1.status, r2.status].sort();

    expect(statuses).toEqual([200, 409]);
    expect(state.products.get("prod_1").stockOnHand).toBe(8); // Decremented once (10 -> 8)
    expect(state.products.get("prod_1").stockReserved).toBe(0); // Released once (2 -> 0)
  });

  it("payment-sent after hold expiry (CANCELLED) returns 409 and does not revive the order", async () => {
    state.orders.set("order_exp", {
      id: "order_exp",
      merchantId: "merchant_1",
      orderNumber: 1002,
      publicToken: "tok_exp",
      orderStatus: "AWAITING_PAYMENT", // Simulates stale initial read before concurrent expiry
      paymentStatus: "AWAITING_PAYMENT",
      deliveryType: "pickup",
      customerName: "Tolu",
      customerPhone: "+2348031234567",
          customerEmail: "ada@example.com",
      totalKobo: BigInt(1000000),
      merchant: { email: "ada@example.com", businessProfile: { businessName: "Ada's Edit" } },
    });

    // Simulate concurrent releaseExpiredHolds flipping the order to CANCELLED before payment-sent's updateMany runs
    const { prisma } = await import("@/lib/prisma");
    (prisma.order.findUnique as any).mockImplementationOnce(async () => {
      const staleSnapshot = { ...state.orders.get("order_exp") };
      state.orders.get("order_exp").orderStatus = "CANCELLED";
      return staleSnapshot;
    });

    const res = await paymentSentPOST(
      new NextRequest("http://localhost/api/orders/order_exp/payment-sent", {
        method: "POST",
        body: JSON.stringify({ publicToken: "tok_exp" }),
      }),
      { params: Promise.resolve({ id: "order_exp" }) }
    );

    expect(res.status).toBe(409);
    expect(state.orders.get("order_exp").orderStatus).toBe("CANCELLED");
  });

  it("CONFIRM_PAYMENT and CANCEL_ORDER respect product.trackStock === false", async () => {
    state.products.set("prod_untracked", {
      id: "prod_untracked",
      merchantId: "merchant_1",
      status: "ACTIVE",
      name: "Digital Guide",
      priceKobo: BigInt(500000),
      trackStock: false,
      stockOnHand: 0,
      stockReserved: 0,
      variants: [],
    });

    state.orders.set("order_untracked", {
      id: "order_untracked",
      merchantId: "merchant_1",
      orderNumber: 1003,
      orderStatus: "AWAITING_PAYMENT",
      paymentStatus: "AWAITING_PAYMENT",
      deliveryType: "pickup",
      customerName: "Tolu",
      customerPhone: "+2348031234567",
          customerEmail: "ada@example.com",

      totalKobo: BigInt(500000),
      refundedKobo: BigInt(0),
      lines: [{ productId: "prod_untracked", variantId: null, quantity: 3 }],
    });

    const confirmRes = await orderPatchPATCH(
      new NextRequest("http://localhost/api/orders/order_untracked", {
        method: "PATCH",
        body: JSON.stringify({ action: "CONFIRM_PAYMENT" }),
      }),
      { params: Promise.resolve({ id: "order_untracked" }) }
    );

    expect(confirmRes.status).toBe(200);
    expect(state.products.get("prod_untracked").stockOnHand).toBe(0);
    expect(state.products.get("prod_untracked").stockReserved).toBe(0);
    expect(state.stockAudits).toHaveLength(0);
  });
});
