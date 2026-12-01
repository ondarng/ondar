import { NextRequest, NextResponse } from "next/server";
import { getCurrentMerchant } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { loadMerchantCustomers } from "@/lib/customers";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const merchant = await getCurrentMerchant();
    if (!merchant) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    const existing = await prisma.customer.findFirst({
      where: { id, merchantId: merchant.id },
    });

    if (!existing) {
      return NextResponse.json({ success: false, error: "Customer not found." }, { status: 404 });
    }

    const body = await req.json().catch(() => ({}));
    const tags = Array.isArray(body.tags)
      ? body.tags
          .filter((t: unknown): t is string => typeof t === "string" && t.trim().length > 0)
          .map((t: string) => t.trim().slice(0, 32))
      : existing.tags;

    await prisma.customer.update({
      where: { id: existing.id },
      data: {
        name: typeof body.name === "string" && body.name.trim() ? body.name.trim() : existing.name,
        email:
          typeof body.email === "string" ? body.email.trim() || null : existing.email,
        tags,
        notes:
          typeof body.notes === "string" ? body.notes.trim() || null : existing.notes,
        lastState:
          typeof body.lastState === "string" ? body.lastState.trim() || null : existing.lastState,
        lastArea:
          typeof body.lastArea === "string" ? body.lastArea.trim() || null : existing.lastArea,
        lastAddress:
          typeof body.lastAddress === "string" ? body.lastAddress.trim() || null : existing.lastAddress,
        acceptsMarketing:
          typeof body.acceptsMarketing === "boolean"
            ? body.acceptsMarketing
            : existing.acceptsMarketing,
      },
    });

    const all = await loadMerchantCustomers(merchant.id);
    const updated = all.find((c) => c.id === existing.id);

    return NextResponse.json({ success: true, customer: updated });
  } catch (error: unknown) {
    console.error("Update customer error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to update customer." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const merchant = await getCurrentMerchant();
    if (!merchant) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    const deleted = await prisma.customer.deleteMany({
      where: { id, merchantId: merchant.id },
    });

    if (deleted.count === 0) {
      return NextResponse.json({ success: false, error: "Customer not found." }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    console.error("Delete customer error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to delete customer." },
      { status: 500 }
    );
  }
}
