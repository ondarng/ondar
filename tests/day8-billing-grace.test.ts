import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const {
  mockIsAdminAuth,
  mockMerchantFindUnique,
  mockMerchantUpdate,
  mockProfileFindUnique,
  mockLoadMerchantDebts,
} = vi.hoisted(() => ({
  mockIsAdminAuth: vi.fn(),
  mockMerchantFindUnique: vi.fn(),
  mockMerchantUpdate: vi.fn(),
  mockProfileFindUnique: vi.fn(),
  mockLoadMerchantDebts: vi.fn(),
}));

vi.mock("@/lib/adminAuth", () => ({
  isAdminAuthenticated: mockIsAdminAuth,
}));

vi.mock("@/lib/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth")>();
  return {
    ...actual,
    getCurrentMerchant: vi.fn(async () => ({
      id: "m-expired",
      email: "expired@example.com",
      plan: "TRIAL",
      trialEndsAt: new Date("2026-12-01T00:00:00Z"),
      paidUntil: null,
    })),
  };
});

vi.mock("@/lib/debts", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/debts")>();
  return {
    ...actual,
    loadMerchantDebts: mockLoadMerchantDebts,
  };
});

vi.mock("@/lib/holdExpiry", () => ({
  triggerLazyHoldRelease: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    merchant: {
      findUnique: mockMerchantFindUnique,
      update: mockMerchantUpdate,
    },
    businessProfile: {
      findUnique: mockProfileFindUnique,
    },
  },
}));

import { computeBillingBannerState } from "@/lib/billingBanner";
import { POST as postStorefrontOrder } from "@/app/api/orders/route";
import { GET as getDebts } from "@/app/api/debts/route";
import { PATCH as patchAdminMerchant } from "@/app/api/admin/merchants/[id]/route";

describe("Day 8 Billing: Trial, 3-day Grace, Storefront Block & Admin +30d", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockIsAdminAuth.mockResolvedValue(true);
    mockLoadMerchantDebts.mockResolvedValue([
      {
        id: "debt-1",
        customerName: "Ada",
        remainingKobo: "500000",
      },
    ]);
  });

  it("computes TRIAL, GRACE (<= 3 days), and EXPIRED (> 3 days) states accurately", () => {
    const now = new Date("2026-12-10T00:00:00.000Z");

    const trial = computeBillingBannerState(
      { plan: "TRIAL", trialEndsAt: "2026-12-15T00:00:00.000Z", paidUntil: null },
      now
    );
    expect(trial.status).toBe("TRIAL");
    expect(trial.inGrace).toBe(false);
    expect(trial.storefrontBlocked).toBe(false);

    const grace = computeBillingBannerState(
      { plan: "TRIAL", trialEndsAt: "2026-12-08T12:00:00.000Z", paidUntil: null },
      now
    );
    expect(grace.status).toBe("GRACE");
    expect(grace.expired).toBe(true);
    expect(grace.inGrace).toBe(true);
    expect(grace.graceDaysLeft).toBe(2);
    expect(grace.storefrontBlocked).toBe(false);
    expect(grace.actionText).toContain("Pay ₦1,500");

    const expired = computeBillingBannerState(
      { plan: "TRIAL", trialEndsAt: "2026-12-06T23:59:00.000Z", paidUntil: null },
      now
    );
    expect(expired.status).toBe("EXPIRED");
    expect(expired.expired).toBe(true);
    expect(expired.inGrace).toBe(false);
    expect(expired.graceDaysLeft).toBe(0);
    expect(expired.storefrontBlocked).toBe(true);
  });

  it("blocks new storefront orders after grace period expires (403)", async () => {
    mockProfileFindUnique.mockResolvedValue({
      merchantId: "m-expired",
      slug: "expired-shop",
      businessName: "Expired Shop",
      pickupEnabled: true,
      merchant: {
        email: "expired@example.com",
        plan: "TRIAL",
        trialEndsAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000), // 5 days past trial (>3d grace)
        paidUntil: null,
        payoutAccount: { isVerified: true },
        paymentConfig: { feeBearer: "MERCHANT" },
      },
    });

    const res = await postStorefrontOrder(
      new NextRequest("http://localhost/api/orders", {
        method: "POST",
        body: JSON.stringify({
          storeSlug: "expired-shop",
          customerName: "Buyer",
          customerPhone: "08011112222",
          customerEmail: "buyer@example.com",
          deliveryType: "pickup",
          items: [{ productId: "p1", quantity: 1 }],
        }),
      })
    );

    expect(res.status).toBe(403);
    const data = await res.json();
    expect(data.error).toMatch(/not accepting new orders/i);
  });

  it("keeps merchant data accessible for viewing/export even when expired", async () => {
    const res = await getDebts();
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.debts).toHaveLength(1);
    expect(data.debts[0].customerName).toBe("Ada");
  });

  it("admin PATCH MARK_PAID_30_DAYS marks merchant PAID and extends paidUntil by 30 days", async () => {
    const futureBase = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000);
    mockMerchantFindUnique.mockResolvedValue({ paidUntil: futureBase });
    mockMerchantUpdate.mockImplementation(async ({ data }: any) => ({
      id: "m-1",
      plan: data.plan,
      trialEndsAt: new Date("2026-12-01T00:00:00Z"),
      paidUntil: data.paidUntil,
    }));

    const res = await patchAdminMerchant(
      new NextRequest("http://localhost/api/admin/merchants/m-1", {
        method: "PATCH",
        body: JSON.stringify({ action: "MARK_PAID_30_DAYS" }),
      }),
      { params: Promise.resolve({ id: "m-1" }) }
    );

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.merchant.plan).toBe("PAID");
    const expectedMin = futureBase.getTime() + 29 * 24 * 60 * 60 * 1000;
    expect(new Date(data.merchant.paidUntil).getTime()).toBeGreaterThan(expectedMin);
  });
});
