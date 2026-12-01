import React from "react";
import { redirect } from "next/navigation";
import { getCurrentMerchant } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { loadMerchantDebts } from "@/lib/debts";
import { DebtsClient } from "@/components/debts/DebtsClient";

export default async function DebtsPage() {
  const merchant = await getCurrentMerchant();
  if (!merchant) {
    redirect("/login");
  }

  const [profile, payout, debts] = await Promise.all([
    prisma.businessProfile.findUnique({
      where: { merchantId: merchant.id },
      select: { businessName: true },
    }),
    prisma.payoutAccount.findUnique({
      where: { merchantId: merchant.id },
      select: { bankName: true, accountNumber: true, accountName: true },
    }),
    loadMerchantDebts(merchant.id),
  ]);

  return (
    <DebtsClient
      businessName={profile?.businessName || "My Store"}
      bankDetails={payout}
      initialDebts={debts}
    />
  );
}
