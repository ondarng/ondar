import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/apiError";
import { getCurrentMerchant, hashPayoutReauthProof } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { sendPayoutChangedEmail } from "@/lib/payoutEmail";
import { createPaystackSubaccount, resolveBankAccount, updatePaystackSubaccount } from "@/lib/paystack";

export async function GET() {
  const merchant = await getCurrentMerchant();
  if (!merchant) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  const payoutAccount = await prisma.payoutAccount.findUnique({
    where: { merchantId: merchant.id },
  });

  return NextResponse.json({
    success: true,
    payoutAccount: payoutAccount
      ? {
          bankName: payoutAccount.bankName,
          bankCode: payoutAccount.bankCode,
          accountNumber: `••••••${payoutAccount.accountNumber.slice(-4)}`,
          accountName: payoutAccount.accountName,
          isVerified: payoutAccount.isVerified,
          updatedAt: payoutAccount.updatedAt,
        }
      : null,
  });
}

export async function POST(req: NextRequest) {
  const merchant = await getCurrentMerchant();
  if (!merchant) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const { bankName, bankCode, accountNumber } = body;
    const rawProof =
      typeof body.reauthProof === "string"
        ? body.reauthProof
        : req.headers.get("x-payout-reauth-proof") || "";

    if (!rawProof.trim()) {
      return NextResponse.json(
        {
          success: false,
          requiresReauth: true,
          error: "Email verification is required before changing your payout account.",
        },
        { status: 403 }
      );
    }

    if (!bankName || !bankCode || !accountNumber) {
      return NextResponse.json(
        { success: false, error: "Bank name, bank code, and 10-digit account number are required." },
        { status: 400 }
      );
    }

    const cleanAccount = String(accountNumber).trim();
    if (!/^\d{10}$/.test(cleanAccount)) {
      return NextResponse.json(
        { success: false, error: "Account number must be exactly 10 digits." },
        { status: 400 }
      );
    }

    // Verify proof is valid and unexpired before resolving bank account, so a lookup failure doesn't burn the OTP.
    const proofHash = hashPayoutReauthProof(rawProof);
    if (
      !merchant.payoutReauthProofHash ||
      merchant.payoutReauthProofHash !== proofHash ||
      !merchant.payoutReauthExpiresAt ||
      merchant.payoutReauthExpiresAt <= new Date()
    ) {
      return NextResponse.json(
        {
          success: false,
          requiresReauth: true,
          error: "Verification expired or already used. Please verify with a new email code.",
        },
        { status: 403 }
      );
    }

    // Resolve every save on the server. A browser-supplied account name is
    // display-only and must never be accepted as a verification result.
    let resolved;
    try {
      resolved = await resolveBankAccount(cleanAccount, String(bankCode).trim());
    } catch {
      return NextResponse.json(
        {
          success: false,
          error: "Could not verify bank account details. Please check the bank and account number.",
        },
        { status: 400 }
      );
    }

    const business = await prisma.businessProfile.findUnique({ where: { merchantId: merchant.id } });
    const existing = await prisma.payoutAccount.findUnique({ where: { merchantId: merchant.id } });
    const subaccountCode = existing?.paystackSubaccountCode?.startsWith("ACCT_")
      ? (await updatePaystackSubaccount(existing.paystackSubaccountCode, { settlementBank: String(bankCode).trim(), accountNumber: cleanAccount })).subaccount_code
      : (await createPaystackSubaccount({
          businessName: business?.businessName || merchant.email,
          settlementBank: String(bankCode).trim(),
          accountNumber: cleanAccount,
          percentageCharge: 0,
        })).subaccount_code;

    // Atomically consume the single-use 10-minute server-side proof only after verification succeeds
    const consumed = await prisma.merchant.updateMany({
      where: {
        id: merchant.id,
        payoutReauthProofHash: proofHash,
        payoutReauthExpiresAt: { gt: new Date() },
      },
      data: {
        payoutReauthProofHash: null,
        payoutReauthExpiresAt: null,
      },
    });

    if (consumed.count === 0) {
      return NextResponse.json(
        {
          success: false,
          requiresReauth: true,
          error: "Verification expired or already used. Please verify with a new email code.",
        },
        { status: 403 }
      );
    }

    const updated = await prisma.payoutAccount.upsert({
      where: { merchantId: merchant.id },
      create: {
        merchantId: merchant.id,
        bankName: String(bankName).trim(),
        bankCode: String(bankCode).trim(),
        accountNumber: cleanAccount,
        accountName: resolved.account_name,
        paystackSubaccountCode: subaccountCode,
        isVerified: true,
      },
      update: {
        bankName: String(bankName).trim(),
        bankCode: String(bankCode).trim(),
        accountNumber: cleanAccount,
        accountName: resolved.account_name,
        paystackSubaccountCode: subaccountCode,
        isVerified: true,
      },
    });

    const maskedAccount = `••••••${updated.accountNumber.slice(-4)}`;

    await sendPayoutChangedEmail({
      toEmail: merchant.email,
      storeName: business?.businessName || "your Ondar store",
      bankName: updated.bankName,
      maskedAccount,
      accountName: updated.accountName,
    });

    return NextResponse.json({
      success: true,
      payoutAccount: {
        bankName: updated.bankName,
        bankCode: updated.bankCode,
        accountNumber: maskedAccount,
        accountName: updated.accountName,
        isVerified: updated.isVerified,
      },
    });
  } catch (err: unknown) {
    return handleApiError(err, "Payout account update error", "Failed to save bank account.", {
      success: false,
    });
  }
}
