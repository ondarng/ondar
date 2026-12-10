import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/apiError";
import { getCurrentMerchant } from "@/lib/auth";
import { fetchNigerianBanks } from "@/lib/paystack";

export async function GET() {
  const merchant = await getCurrentMerchant();
  if (!merchant) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const banks = await fetchNigerianBanks();
    return NextResponse.json({ success: true, banks });
  } catch (error: unknown) {
    return handleApiError(error, "Failed to load banks", "Failed to load banks", {
      success: false,
    });
  }
}
