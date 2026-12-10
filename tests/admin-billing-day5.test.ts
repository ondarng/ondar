import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/adminAuth", () => ({
  isAdminAuthenticated: vi.fn(),
}));

const seededMerchants = [
  {
    id: "m1",
    email: "m1@example.com",
    createdAt: new Date("2026-12-01T10:00:00Z"),
    onboardingStep: 5,
    onboardingState: "COMPLETED",
    plan: "PAID",
    trialEndsAt: new Date("2026-12-15T10:00:00Z"),
    paidUntil: new Date("2027-01-10T23:59:59Z"),
    businessProfile: {
      id: "bp1",
      businessName: "Ada's Edit",
      slug: "adas-edit",
      logoUrl: null,
      whatsappNumber: "+2348031234567",
      phoneNumber: null,
      state: "Lagos",
      city: "Ikeja",
      address: null,
      deliveryEnabled: true,
      pickupEnabled: true,
      templateId: "default",
    },
    payoutAccount: {
      bankName: "GTBank",
      bankCode: "058",
      accountNumber: "0123456789",
      accountName: "Ada Okafor",
      isVerified: true,
    },
    _count: { products: 2, orders: 3, storeVisits: 15 },
    products: [],
    orders: [],
  },
  {
    id: "m2",
    email: "m2@example.com",
    createdAt: new Date("2026-12-05T10:00:00Z"),
    onboardingStep: 4,
    onboardingState: "IN_PROGRESS",
    plan: "TRIAL",
    trialEndsAt: new Date("2026-12-19T10:00:00Z"),
    paidUntil: null,
    businessProfile: null,
    payoutAccount: null,
    _count: { products: 1, orders: 0, storeVisits: 4 },
    products: [],
    orders: [],
  },
  {
    id: "m3",
    email: "m3@example.com",
    createdAt: new Date("2026-12-08T10:00:00Z"),
    onboardingStep: 1,
    onboardingState: "IN_PROGRESS",
    plan: "TRIAL",
    trialEndsAt: new Date("2026-12-22T10:00:00Z"),
    paidUntil: null,
    businessProfile: null,
    payoutAccount: null,
    _count: { products: 0, orders: 0, storeVisits: 0 },
    products: [],
    orders: [],
  },
];

vi.mock("@/lib/prisma", () => ({
  prisma: {
    merchant: {
      findMany: vi.fn(async () => seededMerchants),
      update: vi.fn(async ({ where, data }: any) => {
        const target = seededMerchants.find((m) => m.id === where.id);
        if (!target) throw new Error("Not found");
        if (data.plan !== undefined) target.plan = data.plan;
        if (data.paidUntil !== undefined) target.paidUntil = data.paidUntil;
        return {
          id: target.id,
          plan: target.plan,
          trialEndsAt: target.trialEndsAt,
          paidUntil: target.paidUntil,
        };
      }),
    },
    order: {
      groupBy: vi.fn(async () => [
        { merchantId: "m1", _sum: { totalKobo: BigInt(1500000) } },
      ]),
    },
  },
}));

import { isAdminAuthenticated } from "@/lib/adminAuth";
import { computeBillingBannerState } from "@/lib/billingBanner";
import { GET as adminMerchantsGET } from "@/app/api/admin/merchants/route";
import { PATCH as adminMerchantPATCH } from "@/app/api/admin/merchants/[id]/route";

describe("Day 5 Admin Metrics & Manual Billing", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (isAdminAuthenticated as any).mockResolvedValue(true);
  });

  describe("GET /api/admin/merchants summary & storeVisits", () => {
    it("computes merchantsWithProducts, merchantsWithOrders, and storeVisits accurately", async () => {
      const res = await adminMerchantsGET(
        new NextRequest("http://localhost/api/admin/merchants")
      );
      const data = await res.json();

      expect(res.status).toBe(200);
      expect(data.summary.totalMerchants).toBe(3);
      expect(data.summary.merchantsWithProducts).toBe(2);
      expect(data.summary.merchantsWithOrders).toBe(1);
      expect(data.summary.storeVisits).toBe(19);
      expect(data.summary.totalProducts).toBe(3);
      expect(data.summary.totalOrders).toBe(3);

      const m1 = data.merchants.find((m: any) => m.id === "m1");
      const m2 = data.merchants.find((m: any) => m.id === "m2");
      const m3 = data.merchants.find((m: any) => m.id === "m3");
      expect(m1.stats.storeVisits).toBe(15);
      expect(m2.stats.storeVisits).toBe(4);
      expect(m3.stats.storeVisits).toBe(0);
      expect(m1.plan).toBe("PAID");
    });
  });

  describe("PATCH /api/admin/merchants/[id] manual billing", () => {
    it("rejects unauthenticated requests with 401", async () => {
      (isAdminAuthenticated as any).mockResolvedValue(false);
      const res = await adminMerchantPATCH(
        new NextRequest("http://localhost/api/admin/merchants/m2", {
          method: "PATCH",
          body: JSON.stringify({ plan: "PAID", paidUntil: "2027-01-31T23:59:59Z" }),
        }),
        { params: Promise.resolve({ id: "m2" }) }
      );
      expect(res.status).toBe(401);
    });

    it("updates merchant plan and paidUntil", async () => {
      const res = await adminMerchantPATCH(
        new NextRequest("http://localhost/api/admin/merchants/m2", {
          method: "PATCH",
          body: JSON.stringify({ plan: "PAID", paidUntil: "2027-01-31T23:59:59.000Z" }),
        }),
        { params: Promise.resolve({ id: "m2" }) }
      );
      const data = await res.json();

      expect(res.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.merchant.plan).toBe("PAID");
      expect(data.merchant.paidUntil).toBe("2027-01-31T23:59:59.000Z");
    });
  });

  describe("computeBillingBannerState", () => {
    const now = new Date("2026-12-10T00:00:00.000Z");

    it("shows exact days left in trial", () => {
      const tenDays = computeBillingBannerState(
        { plan: "TRIAL", trialEndsAt: "2026-12-20T00:00:00.000Z", paidUntil: null },
        now
      );
      expect(tenDays.daysLeft).toBe(10);
      expect(tenDays.expired).toBe(false);
      expect(tenDays.label).toBe("Free trial · 10 days left");

      const oneDay = computeBillingBannerState(
        { plan: "TRIAL", trialEndsAt: "2026-12-10T12:00:00.000Z", paidUntil: null },
        now
      );
      expect(oneDay.daysLeft).toBe(1);
      expect(oneDay.label).toBe("Free trial · 1 day left");
    });

    it("shows expired trial message when trialEndsAt is in the past", () => {
      const ended = computeBillingBannerState(
        { plan: "TRIAL", trialEndsAt: "2026-12-09T23:59:00.000Z", paidUntil: null },
        now
      );
      expect(ended.daysLeft).toBe(0);
      expect(ended.expired).toBe(true);
      expect(ended.label).toMatch(/trial ended/i);
    });

    it("shows days left until paidUntil and handles expired paid period", () => {
      const paid = computeBillingBannerState(
        { plan: "PAID", trialEndsAt: "2026-12-01T00:00:00.000Z", paidUntil: "2027-01-04T00:00:00.000Z" },
        now
      );
      expect(paid.daysLeft).toBe(25);
      expect(paid.expired).toBe(false);
      expect(paid.label).toBe("Paid plan · 25 days left");

      const paidEnded = computeBillingBannerState(
        { plan: "PAID", trialEndsAt: "2026-12-01T00:00:00.000Z", paidUntil: "2026-12-05T00:00:00.000Z" },
        now
      );
      expect(paidEnded.daysLeft).toBe(0);
      expect(paidEnded.expired).toBe(true);
      expect(paidEnded.label).toMatch(/paid period ended/i);
    });
  });
});
