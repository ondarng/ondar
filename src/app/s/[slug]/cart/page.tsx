import React, { cache } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getPublicStoreLogoUrl } from "@/lib/productImageUrl";
import { generateShopperDeliverySummary, ShippingStateRate } from "@/lib/shipping";
import { StorefrontCartClient } from "@/components/storefront/customer/StorefrontCartClient";
import { FashionStorefrontCart } from "@/components/storefront/customer/fashion/FashionStorefrontCart";
import { StorefrontPromoBanner } from "@/components/storefront/StorefrontPromoBanner";
import { getActiveAutomaticFlashPromoForMerchant } from "@/lib/flashSaleServer";
import { resolveTemplateId } from "@/lib/storefront-templates";

interface Props {
  params: Promise<{
    slug: string;
  }>;
  searchParams: Promise<{
    previewTemplate?: string;
  }>;
}

const getCartProfile = cache(async (slug: string) => {
  const cleanSlug = (slug || "").toLowerCase().trim();
  return prisma.businessProfile.findFirst({
    where: {
      slug: { equals: cleanSlug, mode: "insensitive" },
    },
  });
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const profile = await getCartProfile(slug);
  return {
    title: profile ? `Your Bag — ${profile.businessName}` : "Your Bag — Ondar",
    robots: { index: false, follow: false },
  };
}

export default async function PublicCartPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const { previewTemplate } = await searchParams;

  const profile = await getCartProfile(slug);

  if (!profile) {
    notFound();
  }

  const rawRates = await prisma.shippingRate.findMany({
    where: { merchantId: profile.merchantId },
    orderBy: { createdAt: "asc" },
  });

  const stateRateMap = new Map<string, ShippingStateRate>();
  rawRates
    .filter((r) => !r.parentId)
    .forEach((r) => {
      stateRateMap.set(r.id, {
        id: r.id,
        state: r.state,
        deliveryName: r.deliveryName,
        isFree: r.isFree,
        feeKobo: Number(r.feeKobo),
        feeNaira: Number(r.feeKobo) / 100,
        estimatedDelivery: r.estimatedDelivery,
        overrides: [],
      });
    });

  rawRates
    .filter((r) => r.parentId)
    .forEach((r) => {
      const parent = stateRateMap.get(r.parentId!);
      if (parent) {
        parent.overrides.push({
          id: r.id,
          parentId: r.parentId!,
          state: r.state,
          area: r.area || "",
          deliveryName: r.deliveryName,
          isFree: r.isFree,
          feeKobo: Number(r.feeKobo),
          feeNaira: Number(r.feeKobo) / 100,
          estimatedDelivery: r.estimatedDelivery,
        });
      }
    });

  const stateRates = Array.from(stateRateMap.values());
  const coveragePreview = generateShopperDeliverySummary(
    profile.deliveryEnabled,
    profile.pickupEnabled,
    stateRates,
    profile.city,
    profile.state
  );

  const publicLogoUrl = getPublicStoreLogoUrl(slug, profile.logoUrl, profile.updatedAt);
  const brandColor = (profile as { brandColor?: string | null }).brandColor ?? null;
  const activeTemplate = resolveTemplateId(profile.templateId, previewTemplate);
  const activeFlashPromo = await getActiveAutomaticFlashPromoForMerchant(profile.merchantId);
  const productCategoryById: Record<string, string | null> = {};
  if (activeFlashPromo?.appliesToCategory) {
    const prodCats = await prisma.product.findMany({
      where: { merchantId: profile.merchantId, status: "ACTIVE" },
      select: { id: true, category: true },
    });
    for (const p of prodCats) {
      productCategoryById[p.id] = p.category;
    }
  }
  const CartComponent =
    activeTemplate === "fashion" ? FashionStorefrontCart : StorefrontCartClient;

  return (
    <>
      <StorefrontPromoBanner storeSlug={slug} />
      <CartComponent
        businessName={profile.businessName}
        storeSlug={slug}
        logoUrl={publicLogoUrl}
        brandColor={brandColor}
        city={profile.city}
        state={profile.state}
        tagline={profile.description}
        whatsappNumber={profile.whatsappNumber}
        phoneNumber={profile.phoneNumber || undefined}
        instagram={profile.instagram}
        tiktok={profile.tiktok}
        twitter={profile.twitter}
        returnPolicy={profile.returnPolicy}
        coveragePreview={coveragePreview}
        previewTemplate={previewTemplate}
        activeFlashPromo={activeFlashPromo}
        productCategoryById={productCategoryById}
      />
    </>
  );
}
