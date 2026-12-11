import { Metadata } from "next";
import { isAdminAuthenticated } from "@/lib/adminAuth";
import { prisma } from "@/lib/prisma";
import { AdminEmailPageClient } from "@/components/admin/AdminEmailPageClient";
import type { AdminEmailMerchantOption } from "@/components/admin/AdminEmailSection";

export const metadata: Metadata = {
  title: "Admin Email Studio — Ondar",
  description: "Send support and broadcast emails to Ondar merchants",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AdminEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ merchantId?: string }>;
}) {
  const isAuth = await isAdminAuthenticated();
  const { merchantId } = await searchParams;

  let merchants: AdminEmailMerchantOption[] = [];
  if (isAuth) {
    const rows = await prisma.merchant.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        email: true,
        onboardingState: true,
        plan: true,
        trialEndsAt: true,
        paidUntil: true,
        businessProfile: {
          select: {
            businessName: true,
            slug: true,
          },
        },
      },
    });

    merchants = rows.map((m) => ({
      id: m.id,
      email: m.email,
      onboardingState: m.onboardingState,
      plan: m.plan || "TRIAL",
      trialEndsAt: m.trialEndsAt ? m.trialEndsAt.toISOString() : null,
      paidUntil: m.paidUntil ? m.paidUntil.toISOString() : null,
      business: m.businessProfile
        ? {
            name: m.businessProfile.businessName,
            slug: m.businessProfile.slug,
          }
        : null,
    }));
  }

  return (
    <AdminEmailPageClient
      initialAuthenticated={isAuth}
      merchants={merchants}
      initialMerchantId={merchantId || null}
    />
  );
}
