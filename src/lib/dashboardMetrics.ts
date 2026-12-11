export function toSafeBigInt(val: unknown): bigint {
  if (val === null || val === undefined) return BigInt(0);
  if (typeof val === "bigint") return val;
  if (typeof val === "number") return BigInt(Math.round(val));
  if (typeof val === "string") {
    try {
      return BigInt(val);
    } catch {
      return BigInt(0);
    }
  }
  if (typeof val === "object" && "toString" in val) {
    try {
      return BigInt(val.toString());
    } catch {
      return BigInt(0);
    }
  }
  return BigInt(0);
}

export interface DashboardOrderInput {
  id: string;
  orderNumber?: number;
  orderStatus: string;
  paymentStatus: string;
  totalKobo: unknown;
  createdAt?: Date | string | null;
  customerName?: string;
  lines?: Array<{
    productId: string | null;
    quantity: number;
  }>;
}

export interface DashboardProductInput {
  id: string;
  costKobo?: unknown;
}

export interface PeriodStatsResult {
  paidSales: number;
  paidOrdersCount: number;
  estProfit: number;
  transactionsCount: number;
  growthPct: number;
}

export function computeStatsForOrders(
  orderList: DashboardOrderInput[],
  productCostMap: Map<string, bigint>,
  growth = 0
): PeriodStatsResult {
  const totalSalesKobo: bigint = orderList.reduce(
    (acc, o) => acc + toSafeBigInt(o.totalKobo),
    BigInt(0)
  );
  const paidSales = Math.round(Number(totalSalesKobo) / 100);
  const paidOrdersCount = orderList.length;

  let totalCostKobo = BigInt(0);
  for (const order of orderList) {
    for (const line of order.lines || []) {
      if (!line.productId) continue;
      const cost = productCostMap.get(line.productId);
      if (cost !== undefined) {
        totalCostKobo += cost * BigInt(line.quantity);
      }
    }
  }

  // Same logic as AnalyticsClient: subtract cost when cost data exists
  const estProfitKobo =
    totalSalesKobo > totalCostKobo && totalCostKobo > BigInt(0)
      ? totalSalesKobo - totalCostKobo
      : totalSalesKobo;

  return {
    paidSales,
    paidOrdersCount,
    estProfit: Math.round(Number(estProfitKobo) / 100),
    transactionsCount: paidOrdersCount,
    growthPct: growth,
  };
}

export function computeDashboardOrderSummary(
  orders: DashboardOrderInput[],
  products: DashboardProductInput[],
  now: Date = new Date()
) {
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfYesterday = new Date(startOfToday.getTime() - 24 * 60 * 60 * 1000);
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const fourteenDaysAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  const productCostMap = new Map<string, bigint>();
  for (const p of products) {
    if (p.costKobo !== null && p.costKobo !== undefined) {
      productCostMap.set(p.id, toSafeBigInt(p.costKobo));
    }
  }

  const paidOrders = orders.filter((o) => o.paymentStatus === "PAID");
  const allStats = computeStatsForOrders(paidOrders, productCostMap, 0);

  const paidLast7 = paidOrders.filter((o) =>
    o.createdAt ? new Date(o.createdAt) >= sevenDaysAgo : false
  );
  const paidPrev7 = paidOrders.filter((o) => {
    if (!o.createdAt) return false;
    const d = new Date(o.createdAt);
    return d >= fourteenDaysAgo && d < sevenDaysAgo;
  });

  const salesLast7 = paidLast7.reduce((acc, o) => acc + toSafeBigInt(o.totalKobo), BigInt(0));
  const salesPrev7 = paidPrev7.reduce((acc, o) => acc + toSafeBigInt(o.totalKobo), BigInt(0));

  let salesGrowthPct = 0;
  if (salesPrev7 > BigInt(0)) {
    salesGrowthPct = Math.round(Number(((salesLast7 - salesPrev7) * BigInt(100)) / salesPrev7));
  } else if (salesLast7 > BigInt(0)) {
    salesGrowthPct = 100;
  }

  let ordersGrowthPct = 0;
  if (paidPrev7.length > 0) {
    ordersGrowthPct = Math.round(((paidLast7.length - paidPrev7.length) / paidPrev7.length) * 100);
  } else if (paidLast7.length > 0) {
    ordersGrowthPct = 100;
  }

  // Exclude CANCELLED orders from pending payments
  const pendingOrders = orders.filter(
    (o) => o.paymentStatus === "AWAITING_PAYMENT" && o.orderStatus !== "CANCELLED"
  );
  const pendingKobo = pendingOrders.reduce((acc, o) => acc + toSafeBigInt(o.totalKobo), BigInt(0));
  const pendingNaira = Math.round(Number(pendingKobo) / 100);

  const todayPaid = paidOrders.filter((o) =>
    o.createdAt ? new Date(o.createdAt) >= startOfToday : false
  );
  const yesterdayPaid = paidOrders.filter((o) => {
    if (!o.createdAt) return false;
    const d = new Date(o.createdAt);
    return d >= startOfYesterday && d < startOfToday;
  });
  const monthPaid = paidOrders.filter((o) =>
    o.createdAt ? new Date(o.createdAt) >= startOfMonth : false
  );
  const thirtyDaysPaid = paidOrders.filter((o) =>
    o.createdAt ? new Date(o.createdAt) >= thirtyDaysAgo : false
  );

  const periodHistory = {
    today: computeStatsForOrders(todayPaid, productCostMap, salesGrowthPct),
    yesterday: computeStatsForOrders(yesterdayPaid, productCostMap, 0),
    "7d": computeStatsForOrders(paidLast7, productCostMap, salesGrowthPct),
    month: computeStatsForOrders(monthPaid, productCostMap, 0),
    "30d": computeStatsForOrders(thirtyDaysPaid, productCostMap, 0),
    all: allStats,
  };

  return {
    paidOrders,
    pendingOrders,
    pendingNaira,
    totalPaidNaira: allStats.paidSales,
    estProfitNaira: allStats.estProfit,
    salesGrowthPct,
    ordersGrowthPct,
    todayPaidNaira: periodHistory.today.paidSales,
    periodHistory,
  };
}
