import { prisma } from "@/lib/prisma";

export type DebtStatusType = "UNPAID" | "PARTIAL" | "PAID";

export interface DebtPaymentItem {
  id: string;
  amountKobo: string;
  note: string | null;
  paidAt: string;
}

export interface DebtItem {
  id: string;
  customerName: string;
  customerPhone: string | null;
  description: string;
  totalAmountKobo: string;
  paidAmountKobo: string;
  remainingKobo: string;
  dueDate: string | null;
  isOverdue: boolean;
  status: DebtStatusType;
  note: string | null;
  createdAt: string;
  payments: DebtPaymentItem[];
}

export function computeDebtStatus(
  totalAmountKobo: bigint,
  paidAmountKobo: bigint
): DebtStatusType {
  if (paidAmountKobo >= totalAmountKobo) return "PAID";
  if (paidAmountKobo > BigInt(0)) return "PARTIAL";
  return "UNPAID";
}

export function serializeDebtRecord(
  d: {
    id: string;
    customerName: string;
    customerPhone: string | null;
    description: string;
    totalAmountKobo: bigint;
    paidAmountKobo: bigint;
    dueDate: Date | null;
    status: string;
    note: string | null;
    createdAt: Date;
    payments?: Array<{
      id: string;
      amountKobo: bigint;
      note: string | null;
      paidAt: Date;
    }>;
  },
  now: Date = new Date()
): DebtItem {
  const remaining =
    d.totalAmountKobo > d.paidAmountKobo
      ? d.totalAmountKobo - d.paidAmountKobo
      : BigInt(0);
  const status = computeDebtStatus(d.totalAmountKobo, d.paidAmountKobo);
  const isOverdue = Boolean(
    status !== "PAID" && d.dueDate && d.dueDate.getTime() < now.getTime()
  );

  return {
    id: d.id,
    customerName: d.customerName,
    customerPhone: d.customerPhone,
    description: d.description,
    totalAmountKobo: d.totalAmountKobo.toString(),
    paidAmountKobo: d.paidAmountKobo.toString(),
    remainingKobo: remaining.toString(),
    dueDate: d.dueDate ? d.dueDate.toISOString() : null,
    isOverdue,
    status,
    note: d.note,
    createdAt: d.createdAt.toISOString(),
    payments: (d.payments || []).map((p) => ({
      id: p.id,
      amountKobo: p.amountKobo.toString(),
      note: p.note,
      paidAt: p.paidAt.toISOString(),
    })),
  };
}

export async function loadMerchantDebts(merchantId: string): Promise<DebtItem[]> {
  const rows = await prisma.debtRecord.findMany({
    where: { merchantId },
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    include: {
      payments: {
        orderBy: { paidAt: "desc" },
      },
    },
  });

  const now = new Date();
  return rows.map((r) => serializeDebtRecord(r, now));
}
