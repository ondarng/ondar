import { describe, it, expect } from "vitest";
import { computeDashboardOrderSummary } from "@/lib/dashboardMetrics";

describe("Day 8 Fix 4: Dashboard metrics, cost-based profit & This month preset", () => {
  it("excludes CANCELLED orders from pending payments", () => {
    const now = new Date("2026-12-11T10:00:00Z");
    const orders = [
      {
        id: "o-pending-active",
        orderStatus: "AWAITING_PAYMENT",
        paymentStatus: "AWAITING_PAYMENT",
        totalKobo: BigInt(500_000), // ₦5,000
        createdAt: now,
        lines: [],
      },
      {
        id: "o-pending-cancelled",
        orderStatus: "CANCELLED",
        paymentStatus: "AWAITING_PAYMENT",
        totalKobo: BigInt(9_000_000), // ₦90,000 cancelled hold
        createdAt: now,
        lines: [],
      },
    ];

    const summary = computeDashboardOrderSummary(orders, [], now);
    expect(summary.pendingOrders).toHaveLength(1);
    expect(summary.pendingOrders[0].id).toBe("o-pending-active");
    expect(summary.pendingNaira).toBe(5000);
  });

  it("computes profit from OrderLine and Product.costKobo and supports 'month' preset", () => {
    const now = new Date("2026-12-11T10:00:00Z");
    const products = [
      { id: "p-1", costKobo: BigInt(600_000) }, // ₦6,000 cost
    ];
    const orders = [
      {
        id: "o-this-month",
        orderStatus: "COMPLETED",
        paymentStatus: "PAID",
        totalKobo: BigInt(2_000_000), // ₦20,000 (qty 2 * 10k)
        createdAt: new Date("2026-12-03T12:00:00Z"),
        lines: [{ productId: "p-1", quantity: 2 }], // cost = ₦12,000 -> profit = ₦8,000
      },
      {
        id: "o-last-month",
        orderStatus: "COMPLETED",
        paymentStatus: "PAID",
        totalKobo: BigInt(1_000_000), // ₦10,000 (qty 1 * 10k)
        createdAt: new Date("2026-11-25T12:00:00Z"), // still within 30d, outside Dec!
        lines: [{ productId: "p-1", quantity: 1 }], // cost = ₦6,000 -> profit = ₦4,000
      },
    ];

    const summary = computeDashboardOrderSummary(orders, products, now);
    expect(summary.totalPaidNaira).toBe(30000);
    expect(summary.estProfitNaira).toBe(12000);
    expect(summary.periodHistory.month.paidSales).toBe(20000);
    expect(summary.periodHistory.month.estProfit).toBe(8000);
    expect(summary.periodHistory["30d"].paidSales).toBe(30000);
    expect(summary.periodHistory["30d"].estProfit).toBe(12000);
  });
});
