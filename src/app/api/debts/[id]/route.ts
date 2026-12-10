import { NextRequest, NextResponse } from "next/server";
import { getCurrentMerchant } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { computeDebtStatus, serializeDebtRecord } from "@/lib/debts";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const merchant = await getCurrentMerchant();
    if (!merchant) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    const body = await req.json().catch(() => ({}));

    const existing = await prisma.debtRecord.findFirst({
      where: { id, merchantId: merchant.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Debt record not found." }, { status: 404 });
    }

    const remaining =
      existing.totalAmountKobo > existing.paidAmountKobo
        ? existing.totalAmountKobo - existing.paidAmountKobo
        : BigInt(0);

    let paymentToAdd = BigInt(0);
    if (body.markPaid === true) {
      paymentToAdd = remaining;
    } else if (body.paymentAmountKobo !== undefined) {
      const amt = Number(body.paymentAmountKobo);
      if (!Number.isFinite(amt) || amt <= 0) {
        return NextResponse.json(
          { error: "Payment amount must be greater than zero." },
          { status: 400 }
        );
      }
      const amtBigInt = BigInt(Math.round(amt));
      if (amtBigInt > remaining) {
        return NextResponse.json(
          { error: "Payment amount cannot exceed remaining balance." },
          { status: 400 }
        );
      }
      paymentToAdd = amtBigInt;
    }

    if (paymentToAdd <= BigInt(0)) {
      return NextResponse.json(
        { error: "This debt is already fully paid." },
        { status: 400 }
      );
    }

    const nextPaid = existing.paidAmountKobo + paymentToAdd;
    const nextStatus = computeDebtStatus(existing.totalAmountKobo, nextPaid);
    const paymentNote =
      typeof body.paymentNote === "string" && body.paymentNote.trim()
        ? body.paymentNote.trim().slice(0, 200)
        : body.markPaid
        ? "Marked fully paid"
        : null;

    const updated = await prisma.$transaction(async (tx) => {
      await tx.debtPayment.create({
        data: {
          debtId: existing.id,
          amountKobo: paymentToAdd,
          note: paymentNote,
        },
      });
      return tx.debtRecord.update({
        where: { id: existing.id },
        data: {
          paidAmountKobo: nextPaid,
          status: nextStatus,
        },
        include: {
          payments: { orderBy: { paidAt: "desc" } },
        },
      });
    });

    return NextResponse.json({ debt: serializeDebtRecord(updated) });
  } catch (err) {
    console.error("Update debt error:", err);
    return NextResponse.json({ error: "Failed to record payment." }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const merchant = await getCurrentMerchant();
    if (!merchant) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    const deleted = await prisma.debtRecord.deleteMany({
      where: { id, merchantId: merchant.id },
    });

    if (deleted.count === 0) {
      return NextResponse.json({ error: "Debt record not found." }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Delete debt error:", err);
    return NextResponse.json({ error: "Failed to delete debt record." }, { status: 500 });
  }
}
