import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { extractClaimMerchantId, verifyStoreClaimToken } from "@/lib/claimToken";
import { prisma } from "@/lib/prisma";
import { ClaimStoreClient } from "./ClaimStoreClient";

export const metadata: Metadata = {
  title: "Claim Your Store — Ondar",
  robots: { index: false, follow: false },
};

export default async function ClaimStorePage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token = "" } = await searchParams;
  const merchantId = extractClaimMerchantId(token);

  const merchant = merchantId
    ? await prisma.merchant.findUnique({
        where: { id: merchantId },
        select: {
          id: true,
          email: true,
          businessProfile: {
            select: {
              businessName: true,
              slug: true,
              whatsappNumber: true,
            },
          },
          _count: {
            select: { products: true },
          },
        },
      })
    : null;

  const isValid = Boolean(merchant && verifyStoreClaimToken(token, merchant.email));

  if (!isValid || !merchant) {
    return (
      <main className="min-h-screen bg-[#FAF9F6] text-neutral-950 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white rounded-3xl border border-neutral-200 p-8 text-center space-y-3 shadow-sm">
          <h1 className="text-xl font-bold text-neutral-950">Claim link invalid or expired</h1>
          <p className="text-xs text-neutral-600 leading-relaxed">
            This store may have already been claimed, or the link has expired. Ask Ondar support for a fresh claim link or log in with your email.
          </p>
          <div className="pt-2">
            <Link
              href="/login"
              className="inline-flex h-11 px-5 rounded-xl bg-neutral-950 text-white text-xs font-bold items-center justify-center"
            >
              Go to Log in
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <ClaimStoreClient
      token={token}
      businessName={merchant.businessProfile?.businessName || "Your Ondar Store"}
      storeSlug={merchant.businessProfile?.slug || null}
      productCount={merchant._count.products}
      currentWhatsapp={merchant.businessProfile?.whatsappNumber || ""}
    />
  );
}
