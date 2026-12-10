import { NextRequest, NextResponse } from "next/server";
import { getCurrentMerchant, hashPayoutReauthProof } from "@/lib/auth";
import { escapeHtml } from "@/lib/htmlEscape";
import { prisma } from "@/lib/prisma";
import { createPaystackSubaccount, resolveBankAccount, updatePaystackSubaccount } from "@/lib/paystack";

async function sendPayoutChangedEmail(params: {
  toEmail: string;
  storeName: string;
  bankName: string;
  maskedAccount: string;
  accountName: string;
}) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey || !params.toEmail) return;

  const fromEmail = process.env.RESEND_FROM_EMAIL || "Ondar <noreply@ondar.ng>";
  const safeStore = escapeHtml(params.storeName);
  const safeBank = escapeHtml(params.bankName);
  const safeAccount = escapeHtml(params.maskedAccount);
  const safeName = escapeHtml(params.accountName);

  try {
    await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(2500),
      body: JSON.stringify({
        from: fromEmail,
        to: [params.toEmail],
        subject: "Your Ondar payout bank account was updated",
        html: `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; color: #171717;">
            <h2 style="margin: 0 0 12px; font-size: 20px; font-weight: 800;">Payout account updated</h2>
            <p style="margin: 0 0 14px; font-size: 14px; line-height: 1.6; color: #525252;">
              The payout bank account for <strong>${safeStore}</strong> was just updated to:
            </p>
            <div style="background: #F5F5F5; border-radius: 12px; padding: 14px 16px; margin-bottom: 16px; font-size: 13px;">
              <div><strong>Bank:</strong> ${safeBank}</div>
              <div><strong>Account:</strong> ${safeAccount}</div>
              <div><strong>Account Name:</strong> ${safeName}</div>
            </div>
            <p style="margin: 0; font-size: 12px; line-height: 1.5; color: #737373;">
              If you did not make this change, log in and reset your password immediately.
            </p>
          </div>
        `,
        text: `The payout bank account for ${params.storeName} was updated to ${params.bankName} (${params.maskedAccount}) - ${params.accountName}. If you did not make this change, reset your password immediately.`,
      }),
    });
  } catch (err) {
    console.warn("[Payout Alert] Non-fatal notification email error:", err);
  }
}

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

    // Atomically verify and consume the single-use 10-minute server-side proof
    const proofHash = hashPayoutReauthProof(rawProof);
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

    // Resolve every save on the server. A browser-supplied account name is
    // display-only and must never be accepted as a verification result.
    const resolved = await resolveBankAccount(cleanAccount, String(bankCode).trim());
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
  } catch (err: any) {
    console.error("Payout account update error:", err);
    return NextResponse.json(
      { success: false, error: err.message || "Failed to save bank account." },
      { status: 500 }
    );
  }
}
