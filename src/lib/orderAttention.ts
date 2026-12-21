import type { Prisma } from "@prisma/client";

export function buildNeedsAttentionOrderOr(): Prisma.OrderWhereInput[] {
  return [
    { flag: { not: null } },
    { paymentStatus: "AWAITING_PAYMENT", orderStatus: { not: "CANCELLED" } },
    { orderStatus: "TO_FULFIL" },
  ];
}

export function isOrderNeedingAttention(order: {
  flag?: string | null;
  paymentStatus: string;
  orderStatus: string;
}): boolean {
  if (order.flag) return true;
  if (order.paymentStatus === "AWAITING_PAYMENT" && order.orderStatus !== "CANCELLED") {
    return true;
  }
  if (order.orderStatus === "TO_FULFIL") return true;
  return false;
}
