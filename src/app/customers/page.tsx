import React from "react";
import { redirect } from "next/navigation";
import { getCurrentMerchant } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { loadMerchantCustomers, type CustomerItem } from "@/lib/customers";
import { formatPromoLabel } from "@/lib/promo";
import { CustomersClient } from "@/components/customers/CustomersClient";

export default async function CustomersPage() {
  const merchant = await getCurrentMerchant();
  if (!merchant) {
    redirect("/login");
  }

  const [profile, promos] = await Promise.all([
    prisma.businessProfile.findUnique({
      where: { merchantId: merchant.id },
      select: { businessName: true, slug: true },
    }),
    prisma.promoCode.findMany({
      where: { merchantId: merchant.id, isActive: true },
      orderBy: { createdAt: "desc" },
      select: { code: true, type: true, value: true },
    }),
  ]);

  const businessName = profile?.businessName || "My Store";
  const storeSlug = profile?.slug || "";

  let customers: CustomerItem[] = [];
  try {
    customers = await loadMerchantCustomers(merchant.id);
  } catch (error) {
    console.error("Customers query notice:", error);
  }

  const activePromos = promos.map((p) => ({
    code: p.code,
    label: formatPromoLabel(p.type, p.value),
  }));

  return (
    <CustomersClient
      businessName={businessName}
      storeSlug={storeSlug}
      activePromos={activePromos}
      initialCustomers={customers}
    />
  );
}
