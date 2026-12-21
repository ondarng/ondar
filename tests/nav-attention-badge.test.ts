import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/dashboard",
  useSearchParams: () => new URLSearchParams(),
}));

import { buildNeedsAttentionOrderOr, isOrderNeedingAttention } from "@/lib/orderAttention";
import {
  MerchantBottomNav,
  resetMerchantNavBadgeCache,
  setMerchantNavBadgeCache,
} from "@/components/merchant/MerchantBottomNav";
import { DashboardClient } from "@/app/dashboard/DashboardClient";

describe("Merchant bottom-nav unattended-orders badge consistency", () => {
  beforeEach(() => {
    resetMerchantNavBadgeCache();
  });

  it("isOrderNeedingAttention excludes COMPLETED and CANCELLED orders (even when paymentStatus is AWAITING_PAYMENT)", () => {
    expect(
      isOrderNeedingAttention({
        orderStatus: "COMPLETED",
        paymentStatus: "PAID",
        flag: null,
      })
    ).toBe(false);

    expect(
      isOrderNeedingAttention({
        orderStatus: "CANCELLED",
        paymentStatus: "AWAITING_PAYMENT",
        flag: null,
      })
    ).toBe(false);

    expect(
      isOrderNeedingAttention({
        orderStatus: "OUT_FOR_DELIVERY",
        paymentStatus: "PAID",
        flag: null,
      })
    ).toBe(false);

    expect(
      isOrderNeedingAttention({
        orderStatus: "AWAITING_PAYMENT",
        paymentStatus: "AWAITING_PAYMENT",
        flag: null,
      })
    ).toBe(true);

    expect(
      isOrderNeedingAttention({
        orderStatus: "TO_FULFIL",
        paymentStatus: "PAID",
        flag: null,
      })
    ).toBe(true);

    expect(
      isOrderNeedingAttention({
        orderStatus: "COMPLETED",
        paymentStatus: "PAID",
        flag: "DISPUTED",
      })
    ).toBe(true);
  });

  it("buildNeedsAttentionOrderOr matches the exact Prisma OR clauses across pages and API", () => {
    expect(buildNeedsAttentionOrderOr()).toEqual([
      { flag: { not: null } },
      { paymentStatus: "AWAITING_PAYMENT", orderStatus: { not: "CANCELLED" } },
      { orderStatus: "TO_FULFIL" },
    ]);
  });

  it("MerchantBottomNav renders no badge when count is 0 and formats 99+ cleanly", () => {
    const htmlZero = renderToStaticMarkup(
      React.createElement(MerchantBottomNav, { active: "home", pendingBadgeCount: 0 })
    );
    expect(htmlZero).not.toContain("bg-red-500");

    const htmlThree = renderToStaticMarkup(
      React.createElement(MerchantBottomNav, { active: "home", pendingBadgeCount: 3 })
    );
    expect(htmlThree).toContain("bg-red-500");
    expect(htmlThree).toContain(">3<");

    const htmlHundred = renderToStaticMarkup(
      React.createElement(MerchantBottomNav, { active: "home", pendingBadgeCount: 120 })
    );
    expect(htmlHundred).toContain(">99+<");
  });

  it("preserves live 0 count across tab switches so prefetched Home prop (1) never flashes a stale badge", () => {
    // Merchant attends to last order on /orders -> counts.needsAttention becomes 0
    const ordersNavHtml = renderToStaticMarkup(
      React.createElement(MerchantBottomNav, { active: "orders", pendingBadgeCount: 0 })
    );
    expect(ordersNavHtml).not.toContain("bg-red-500");

    // Merchant taps Home -> Next.js Router Cache passes stale pendingBadgeCount=1
    const homeNavHtml = renderToStaticMarkup(
      React.createElement(MerchantBottomNav, { active: "home", pendingBadgeCount: 1 })
    );
    expect(homeNavHtml).not.toContain("bg-red-500");

    // And if live API updates cache to 2, Home renders 2 (not stale prop 1!)
    setMerchantNavBadgeCache(2);
    const updatedHomeHtml = renderToStaticMarkup(
      React.createElement(MerchantBottomNav, { active: "home", pendingBadgeCount: 1 })
    );
    expect(updatedHomeHtml).toContain(">2<");
    expect(updatedHomeHtml).not.toContain(">1<");
  });

  it("DashboardClient does NOT count completed orders from today (newOrdersTodayCount) in the bottom-nav badge", () => {
    const html = renderToStaticMarkup(
      React.createElement(DashboardClient, {
        merchantName: "Caleb",
        merchantInitial: "C",
        merchantEmail: "merchant@example.com",
        businessName: "VRSE",
        logoUrl: null,
        slug: "vrse",
        fullStoreUrl: "https://vrse.ondar.ng",
        displayStoreUrl: "vrse.ondar.ng",
        formattedDate: "Mon, 21 Dec",
        metrics: {
          paidSales: 15000,
          paidOrdersCount: 1,
          salesGrowthPct: 0,
          ordersGrowthPct: 0,
          estProfit: 5000,
          pendingPayments: 0,
          pendingOrdersCount: 0,
          needsAttentionOrdersCount: 0,
          todaySales: 15000,
          todayTransactionsCount: 1,
          newOrdersTodayCount: 1, // 1 order placed today, already completed!
          lowStockCount: 0,
        },
        charts: {
          chart7D: [{ label: "Mon", value: 15000 }],
          chart30D: [{ label: "W1", value: 15000 }],
          chart90D: [{ label: "Dec", value: 15000 }],
        },
        attentionItems: [],
        attentionTotalCount: 0,
        products: [],
        totalProductsCount: 1,
      })
    );

    // Extract the bottom <nav> markup and verify NO red badge is rendered
    const navMatch = html.match(/<nav[\s\S]*?<\/nav>/);
    expect(navMatch).not.toBeNull();
    expect(navMatch![0]).not.toContain("bg-red-500");
  });
});
