import { prisma } from "@/lib/prisma";
import { formatToWhatsappNumber } from "@/lib/phone";

export type CustomerSegment = "vip" | "repeat" | "at_risk" | "new" | "lead";

export interface CustomerOrderSummary {
  id: string;
  orderNumber: number;
  orderStatus: string;
  paymentStatus: string;
  totalKobo: string;
  createdAt: string;
  deliveryType: string;
  deliveryArea: string | null;
  deliveryState: string | null;
}

export interface CustomerItem {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  tags: string[];
  notes: string | null;
  lastState: string | null;
  lastArea: string | null;
  lastAddress: string | null;
  acceptsMarketing: boolean;
  totalOrders: number;
  totalSpentKobo: string;
  avgOrderKobo: string;
  isRepeat: boolean;
  segment: CustomerSegment;
  daysSinceLastOrder: number | null;
  lastOrderAt: string;
  topItems: Array<{ name: string; count: number }>;
  recentOrders: CustomerOrderSummary[];
}

export function computeCustomerSegment(
  totalOrders: number,
  totalSpentKobo: bigint,
  daysSinceLastOrder: number | null
): CustomerSegment {
  if (totalOrders <= 0) return "lead";
  if (daysSinceLastOrder !== null && daysSinceLastOrder >= 45) return "at_risk";
  if (totalOrders >= 3 || totalSpentKobo >= BigInt(10_000_000)) return "vip"; // 3+ orders or >= ₦100,000
  if (totalOrders >= 2) return "repeat";
  return "new";
}

export function normalizeCustomerPhone(rawPhone: string): string {
  const wa = formatToWhatsappNumber(rawPhone);
  if (wa && wa.startsWith("234") && wa.length >= 13) {
    return `+${wa}`;
  }
  return rawPhone.trim();
}

export async function loadMerchantCustomers(
  merchantId: string,
  search: string = ""
): Promise<CustomerItem[]> {
  const where: Record<string, unknown> = { merchantId };
  const cleanSearch = search.trim();
  if (cleanSearch) {
    where.OR = [
      { name: { contains: cleanSearch, mode: "insensitive" } },
      { phone: { contains: cleanSearch } },
    ];
  }

  const customers = await prisma.customer.findMany({
    where,
    orderBy: [{ totalSpentKobo: "desc" }, { updatedAt: "desc" }],
  });

  if (customers.length === 0) return [];

  const customerPhones = customers.map((c) => c.phone);
  const waPhones = customerPhones
    .map((p) => formatToWhatsappNumber(p))
    .filter(Boolean);
  const phoneVariants = Array.from(
    new Set([
      ...customerPhones,
      ...waPhones,
      ...waPhones.map((w) => `+${w}`),
      ...waPhones.map((w) => (w.startsWith("234") ? `0${w.slice(3)}` : w)),
    ])
  );

  const orders = await prisma.order.findMany({
    where: {
      merchantId,
      customerPhone: { in: phoneVariants },
    },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      orderNumber: true,
      orderStatus: true,
      paymentStatus: true,
      totalKobo: true,
      createdAt: true,
      deliveryType: true,
      deliveryArea: true,
      deliveryState: true,
      deliveryAddress: true,
      customerPhone: true,
      lines: {
        select: { name: true, quantity: true },
      },
    },
  });

  const ordersByNormPhone = new Map<string, typeof orders>();
  for (const order of orders) {
    const norm = formatToWhatsappNumber(order.customerPhone) || order.customerPhone;
    const list = ordersByNormPhone.get(norm);
    if (!list) {
      ordersByNormPhone.set(norm, [order]);
    } else {
      list.push(order);
    }
  }

  const nowMs = Date.now();

  return customers.map((c) => {
    const norm = formatToWhatsappNumber(c.phone) || c.phone;
    const matchedOrders = ordersByNormPhone.get(norm) || [];
    const totalOrders = c.totalOrders || 0;
    const totalSpent = typeof c.totalSpentKobo === "bigint" ? c.totalSpentKobo : BigInt(c.totalSpentKobo || 0);
    const avgOrderKobo = totalOrders > 0 ? totalSpent / BigInt(totalOrders) : BigInt(0);

    const latestOrderDate = matchedOrders[0]?.createdAt ? new Date(matchedOrders[0].createdAt) : null;
    const fallbackUpdated = c.updatedAt ? new Date(c.updatedAt) : new Date();
    const lastOrderAtDate = latestOrderDate || fallbackUpdated;
    const daysSinceLastOrder =
      totalOrders > 0 && latestOrderDate
        ? Math.max(0, Math.floor((nowMs - latestOrderDate.getTime()) / (1000 * 60 * 60 * 24)))
        : null;

    // Aggregate top purchased items
    const itemCounts = new Map<string, number>();
    let latestDelivery: (typeof matchedOrders)[0] | undefined;
    for (const o of matchedOrders) {
      if (!latestDelivery && (o.deliveryState || o.deliveryArea || o.deliveryAddress)) {
        latestDelivery = o;
      }
      if (Array.isArray(o.lines)) {
        for (const l of o.lines) {
          if (l?.name) {
            itemCounts.set(l.name, (itemCounts.get(l.name) || 0) + (l.quantity || 1));
          }
        }
      }
    }

    const topItems = Array.from(itemCounts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 3);

    return {
      id: c.id,
      name: c.name || "Customer",
      phone: c.phone,
      email: c.email || null,
      tags: Array.isArray(c.tags) ? c.tags : [],
      notes: c.notes || null,
      lastState: c.lastState || latestDelivery?.deliveryState || null,
      lastArea: c.lastArea || latestDelivery?.deliveryArea || null,
      lastAddress: c.lastAddress || latestDelivery?.deliveryAddress || null,
      acceptsMarketing: c.acceptsMarketing ?? true,
      totalOrders,
      totalSpentKobo: totalSpent.toString(),
      avgOrderKobo: avgOrderKobo.toString(),
      isRepeat: totalOrders >= 2,
      segment: computeCustomerSegment(totalOrders, totalSpent, daysSinceLastOrder),
      daysSinceLastOrder,
      lastOrderAt: lastOrderAtDate.toISOString(),
      topItems,
      recentOrders: matchedOrders.slice(0, 5).map((o) => ({
        id: o.id,
        orderNumber: o.orderNumber,
        orderStatus: o.orderStatus,
        paymentStatus: o.paymentStatus,
        totalKobo: o.totalKobo ? o.totalKobo.toString() : "0",
        createdAt: o.createdAt ? new Date(o.createdAt).toISOString() : new Date().toISOString(),
        deliveryType: o.deliveryType,
        deliveryArea: o.deliveryArea || null,
        deliveryState: o.deliveryState || null,
      })),
    };
  });
}
