import { NextRequest, NextResponse } from "next/server";
import { getCurrentMerchant } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { triggerLazyHoldRelease } from "@/lib/holdExpiry";

export async function GET(req: NextRequest) {
  try {
    triggerLazyHoldRelease();

    const merchant = await getCurrentMerchant();
    if (!merchant) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const tab = searchParams.get("tab") || "all"; // "all" | "needs_attention"
    const search = searchParams.get("search")?.trim() || "";
    const orderStatuses = searchParams.getAll("orderStatus");
    const paymentStatuses = searchParams.getAll("paymentStatus");
    const sources = searchParams.getAll("source");
    const deliveryTypes = searchParams.getAll("deliveryType");
    const dateRange = searchParams.get("dateRange"); // "today" | "last_7_days" | "custom"
    const startDate = searchParams.get("startDate");
    const endDate = searchParams.get("endDate");

    // Base query
    const where: any = {
      merchantId: merchant.id,
    };

    // Needs attention filter
    if (tab === "needs_attention") {
      where.OR = [
        { flag: { not: null } },
        { paymentRoute: "BANK_TRANSFER", paymentStatus: "AWAITING_PAYMENT", paymentSentAt: { not: null } },
        {
          orderStatus: "TO_FULFIL",
          createdAt: { lt: new Date(Date.now() - 24 * 60 * 60 * 1000) },
        },
      ];
    }

    // Search by order number, customer name, phone
    if (search) {
      const isNum = !isNaN(Number(search.replace("#", "")));
      where.AND = where.AND || [];
      const searchConditions: any[] = [
        { customerName: { contains: search, mode: "insensitive" } },
        { customerPhone: { contains: search } },
      ];
      if (isNum) {
        searchConditions.push({ orderNumber: Number(search.replace("#", "")) });
      }
      where.AND.push({ OR: searchConditions });
    }

    // Filters from drawer
    if (orderStatuses.length > 0) {
      where.orderStatus = { in: orderStatuses };
    }

    if (paymentStatuses.length > 0) {
      where.paymentStatus = { in: paymentStatuses };
    }

    if (sources.length > 0) {
      where.source = { in: sources };
    }

    if (deliveryTypes.length > 0) {
      where.deliveryType = { in: deliveryTypes };
    }

    // Date range filter
    if (dateRange === "today") {
      const startOfDay = new Date();
      startOfDay.setHours(0, 0, 0, 0);
      where.createdAt = { gte: startOfDay };
    } else if (dateRange === "last_7_days") {
      const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      where.createdAt = { gte: sevenDaysAgo };
    } else if (dateRange === "custom" && startDate) {
      const start = new Date(startDate);
      const end = endDate ? new Date(endDate) : new Date();
      end.setHours(23, 59, 59, 999);
      where.createdAt = { gte: start, lte: end };
    }

    // Pagination
    const pageParam = searchParams.get("page");
    const limitParam = searchParams.get("limit");
    const isPaginated = pageParam !== null || limitParam !== null;
    const page = Math.max(1, parseInt(pageParam || "1", 10));
    const limit = Math.min(100, Math.max(1, parseInt(limitParam || "25", 10)));
    const skip = (page - 1) * limit;

    const hasExtraFilters =
      Boolean(search) ||
      orderStatuses.length > 0 ||
      paymentStatuses.length > 0 ||
      sources.length > 0 ||
      deliveryTypes.length > 0 ||
      Boolean(dateRange && dateRange !== "any");

    // Fetch orders and counts concurrently (skip redundant count when no extra filters)
    const [orders, totalOrdersCount, needsAttentionCount, extraFilteredCount] = await Promise.all([
      prisma.order.findMany({
        where,
        orderBy: { createdAt: "desc" },
        ...(isPaginated ? { take: limit, skip } : {}),
        include: {
          lines: {
            include: {
              product: {
                select: {
                  id: true,
                  name: true,
                  stockOnHand: true,
                  stockReserved: true,
                },
              },
            },
          },
          events: {
            orderBy: { createdAt: "desc" },
          },
        },
      }),
      prisma.order.count({
        where: { merchantId: merchant.id },
      }),
      prisma.order.count({
        where: {
          merchantId: merchant.id,
          OR: [
            { flag: { not: null } },
            { paymentRoute: "BANK_TRANSFER", paymentStatus: "AWAITING_PAYMENT", paymentSentAt: { not: null } },
            {
              orderStatus: "TO_FULFIL",
              createdAt: { lt: new Date(Date.now() - 24 * 60 * 60 * 1000) },
            },
          ],
        },
      }),
      hasExtraFilters ? prisma.order.count({ where }) : Promise.resolve(null),
    ]);

    const filteredTotal =
      extraFilteredCount !== null
        ? extraFilteredCount
        : tab === "needs_attention"
        ? needsAttentionCount
        : totalOrdersCount;

    return NextResponse.json({
      success: true,
      orders: orders.map((o) => ({
        id: o.id,
        orderNumber: o.orderNumber,
        publicToken: o.publicToken,
        orderStatus: o.orderStatus,
        paymentStatus: o.paymentStatus,
        customerName: o.customerName,
        customerPhone: o.customerPhone,
        customerEmail: o.customerEmail,
        customerNote: o.customerNote,
        deliveryType: o.deliveryType,
        deliveryFeeKobo: o.deliveryFeeKobo ? o.deliveryFeeKobo.toString() : "0",
        deliveryState: o.deliveryState || null,
        deliveryArea: o.deliveryArea || null,
        deliveryAddress: o.deliveryAddress || null,
        deliveryInstructions: o.deliveryInstructions || null,
        subtotalKobo: o.subtotalKobo ? o.subtotalKobo.toString() : "0",
        discountKobo: o.discountKobo ? o.discountKobo.toString() : "0",
        processingFeeKobo: o.processingFeeKobo ? o.processingFeeKobo.toString() : "0",
        totalKobo: o.totalKobo ? o.totalKobo.toString() : "0",
        ondarCutKobo: o.ondarCutKobo ? o.ondarCutKobo.toString() : "0",
        paymentRoute: o.paymentRoute || null,
        source: o.source || "STOREFRONT",
        flag: o.flag || null,
        flagDetails: o.flagDetails || null,
        privateNote: o.privateNote || null,
        paymentReference: o.paymentReference || null,
        refundedKobo: o.refundedKobo ? o.refundedKobo.toString() : "0",
        holdExpiresAt: o.holdExpiresAt?.toISOString() || null,
        paymentSentAt: o.paymentSentAt?.toISOString() || null,
        paymentConfirmedAt: o.paymentConfirmedAt?.toISOString() || null,
        createdAt: o.createdAt ? o.createdAt.toISOString() : new Date().toISOString(),
        updatedAt: o.updatedAt ? o.updatedAt.toISOString() : new Date().toISOString(),
        lines: (o.lines || []).map((l: any) => ({
          id: l.id,
          productId: l.productId,
          name: l.name || "Product",
          priceKobo: l.priceKobo ? l.priceKobo.toString() : "0",
          quantity: l.quantity || 1,
          lineTotal: l.lineTotal ? l.lineTotal.toString() : "0",
        })),
        events: (o.events || []).map((e: any) => ({
          id: e.id,
          fromStatus: e.fromStatus || null,
          toStatus: e.toStatus,
          actor: e.actor || "system",
          note: e.note || null,
          createdAt: e.createdAt ? e.createdAt.toISOString() : new Date().toISOString(),
        })),
      })),
      counts: {
        total: totalOrdersCount,
        needsAttention: needsAttentionCount,
        filtered: filteredTotal,
      },
      pagination: {
        page: isPaginated ? page : 1,
        limit: isPaginated ? limit : orders.length,
        totalOrders: filteredTotal,
        totalPages: isPaginated ? Math.ceil(filteredTotal / limit) : 1,
        hasMore: isPaginated ? skip + orders.length < filteredTotal : false,
      },
    });
  } catch (error: any) {
    console.error("Orders query error:", error);
    return NextResponse.json({ error: error.message || "Failed to load orders" }, { status: 500 });
  }
}
