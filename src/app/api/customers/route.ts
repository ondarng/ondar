import { NextRequest, NextResponse } from "next/server";
import { getCurrentMerchant } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { jsonSafe } from "@/lib/json";
import { loadMerchantCustomers, normalizeCustomerPhone } from "@/lib/customers";

export async function GET(req: NextRequest) {
  try {
    const merchant = await getCurrentMerchant();
    if (!merchant) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search")?.trim() || "";
    const customers = await loadMerchantCustomers(merchant.id, search);

    return NextResponse.json({
      success: true,
      customers: jsonSafe(customers),
      totalCount: customers.length,
    });
  } catch (error: unknown) {
    console.error("Customers query error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch customers" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const merchant = await getCurrentMerchant();
    if (!merchant) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const rawPhone = typeof body.phone === "string" ? body.phone.trim() : "";

    if (!name || !rawPhone) {
      return NextResponse.json(
        { success: false, error: "Customer name and phone number are required." },
        { status: 400 }
      );
    }

    const phone = normalizeCustomerPhone(rawPhone);
    const tags = Array.isArray(body.tags)
      ? body.tags
          .filter((t: unknown): t is string => typeof t === "string" && t.trim().length > 0)
          .map((t: string) => t.trim().slice(0, 32))
      : [];

    const created = await prisma.customer.upsert({
      where: {
        merchantId_phone: {
          merchantId: merchant.id,
          phone,
        },
      },
      update: {
        name,
        email: typeof body.email === "string" ? body.email.trim() || null : undefined,
        tags,
        notes: typeof body.notes === "string" ? body.notes.trim() || null : undefined,
        lastState: typeof body.lastState === "string" ? body.lastState.trim() || null : undefined,
        lastArea: typeof body.lastArea === "string" ? body.lastArea.trim() || null : undefined,
        lastAddress: typeof body.lastAddress === "string" ? body.lastAddress.trim() || null : undefined,
        acceptsMarketing:
          typeof body.acceptsMarketing === "boolean" ? body.acceptsMarketing : undefined,
      },
      create: {
        merchantId: merchant.id,
        name,
        phone,
        email: typeof body.email === "string" ? body.email.trim() || null : null,
        tags,
        notes: typeof body.notes === "string" ? body.notes.trim() || null : null,
        lastState: typeof body.lastState === "string" ? body.lastState.trim() || null : null,
        lastArea: typeof body.lastArea === "string" ? body.lastArea.trim() || null : null,
        lastAddress: typeof body.lastAddress === "string" ? body.lastAddress.trim() || null : null,
        acceptsMarketing:
          typeof body.acceptsMarketing === "boolean" ? body.acceptsMarketing : true,
      },
    });

    const all = await loadMerchantCustomers(merchant.id);
    const hydrated = all.find((c) => c.id === created.id);

    return NextResponse.json({ success: true, customer: hydrated }, { status: 201 });
  } catch (error: unknown) {
    console.error("Create customer error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to save customer." },
      { status: 500 }
    );
  }
}
