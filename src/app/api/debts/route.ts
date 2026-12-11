import { NextRequest, NextResponse } from "next/server";
import { getCurrentMerchant } from "@/lib/auth";
import { extractIdempotencyKey } from "@/lib/idempotency";
import { prisma } from "@/lib/prisma";
import { computeDebtStatus, loadMerchantDebts, serializeDebtRecord } from "@/lib/debts";

export async function GET() {
  try {
    const merchant = await getCurrentMerchant();
    if (!merchant) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const debts = await loadMerchantDebts(merchant.id);
    return NextResponse.json({ debts });
  } catch (err) {
    console.error("Load debts error:", err);
    return NextResponse.json({ error: "Failed to load debts." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const merchant = await getCurrentMerchant();
    if (!merchant) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const idempotencyKey = extractIdempotencyKey(req, body);
    const customerName =
      typeof body.customerName === "string" ? body.customerName.trim() : "";
    const customerPhone =
      typeof body.customerPhone === "string" ? body.customerPhone.trim() || null : null;
    const description =
      typeof body.description === "string" ? body.description.trim() : "";
    const note = typeof body.note === "string" ? body.note.trim() || null : null;

    if (!customerName || !description) {
      return NextResponse.json(
        { error: "Customer name and item/description are required." },
        { status: 400 }
      );
    }

    const totalNum = Number(body.totalAmountKobo);
    const paidNum = Number(body.initialPaidKobo || 0);
    if (!Number.isFinite(totalNum) || totalNum <= 0) {
      return NextResponse.json(
        { error: "Total amount must be greater than zero." },
        { status: 400 }
      );
    }
    if (!Number.isFinite(paidNum) || paidNum < 0) {
      return NextResponse.json(
        { error: "Initial deposit cannot be negative." },
        { status: 400 }
      );
    }

    const totalAmountKobo = BigInt(Math.round(totalNum));
    const paidAmountKobo = BigInt(Math.round(paidNum));
    if (paidAmountKobo > totalAmountKobo) {
      return NextResponse.json(
        { error: "Initial deposit cannot exceed the total debt amount." },
        { status: 400 }
      );
    }
    const status = computeDebtStatus(totalAmountKobo, paidAmountKobo);

    const dueDate =
      typeof body.dueDate === "string" && body.dueDate.trim()
        ? new Date(body.dueDate)
        : null;
    if (dueDate && Number.isNaN(dueDate.getTime())) {
      return NextResponse.json({ error: "Invalid due date." }, { status: 400 });
    }

    if (idempotencyKey && prisma.debtRecord?.findFirst) {
      const existing = await prisma.debtRecord.findFirst({
        where: { merchantId: merchant.id, idempotencyKey },
        include: { payments: { orderBy: { paidAt: "desc" } } },
      });
      if (existing) {
        return NextResponse.json(
          { debt: serializeDebtRecord(existing), deduplicated: true },
          { status: 200 }
        );
      }
    }

    try {
      const created = await prisma.debtRecord.create({
        data: {
          merchantId: merchant.id,
          customerName,
          customerPhone,
          description,
          totalAmountKobo,
          paidAmountKobo,
          dueDate,
          status,
          note,
          idempotencyKey: idempotencyKey || null,
          payments:
            paidAmountKobo > BigInt(0)
              ? {
                  create: {
                    amountKobo: paidAmountKobo,
                    note: "Initial deposit",
                  },
                }
              : undefined,
        },
        include: {
          payments: { orderBy: { paidAt: "desc" } },
        },
      });

      return NextResponse.json({ debt: serializeDebtRecord(created), deduplicated: false }, { status: 201 });
    } catch (createErr: any) {
      if (idempotencyKey && createErr?.code === "P2002" && prisma.debtRecord?.findFirst) {
        const winner = await prisma.debtRecord.findFirst({
          where: { merchantId: merchant.id, idempotencyKey },
          include: { payments: { orderBy: { paidAt: "desc" } } },
        });
        if (winner) {
          return NextResponse.json(
            { debt: serializeDebtRecord(winner), deduplicated: true },
            { status: 200 }
          );
        }
      }
      throw createErr;
    }
  } catch (err) {
    console.error("Create debt error:", err);
    return NextResponse.json({ error: "Failed to record debt." }, { status: 500 });
  }
}
