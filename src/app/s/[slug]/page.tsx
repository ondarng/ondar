import React, { cache } from "react";
import { notFound } from "next/navigation";
import { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { ShippingStateRate } from "@/lib/shipping";
import {
  getPublicProductImageUrl,
  getPublicStoreBannerUrl,
  getPublicStoreLogoUrl,
} from "@/lib/productImageUrl";
import { computeBillingBannerState } from "@/lib/billingBanner";
import {
  StorefrontCatalogClient,
  type CatalogProduct,
} from "@/components/storefront/customer/StorefrontCatalogClient";
import { FashionStorefrontCatalog } from "@/components/storefront/customer/fashion/FashionStorefrontCatalog";
import { StorefrontBeacon } from "@/components/storefront/StorefrontBeacon";
import { getActiveAutomaticFlashPromoForMerchant } from "@/lib/flashSaleServer";
import { resolveTemplateId } from "@/lib/storefront-templates";

export const dynamic = "force-dynamic";

interface Props {
  params: Promise<{
    slug: string;
  }>;
  searchParams: Promise<{
    previewTemplate?: string;
    search?: string;
  }>;
}

const getStoreProfile = cache(async (slug: string) => {
  const cleanSlug = (slug || "").toLowerCase().trim();
  return prisma.businessProfile.findFirst({
    where: {
      slug: { equals: cleanSlug, mode: "insensitive" },
    },
    include: {
      merchant: {
        include: {
          payoutAccount: true,
          shippingRates: { orderBy: { createdAt: "asc" } },
          products: {
            where: { status: "ACTIVE" },
            include: {
              images: { orderBy: { position: "asc" } },
              variants: { orderBy: { createdAt: "asc" } },
            },
            orderBy: { createdAt: "desc" },
          },
        },
      },
    },
  });
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const profile = await getStoreProfile(slug);

  if (!profile) {
    return { title: "Store Not Found — Ondar" };
  }

  const title = `${profile.businessName} | Ondar`;
  const baseDesc =
    profile.description?.trim() ||
    `Browse and order directly from ${profile.businessName}.`;
  const description = `${baseDesc} | Ondar`;
  const storeUrl = `https://${slug}.ondar.ng`;
  const firstProductImg = profile.merchant.products?.[0]?.images?.[0];
  const imageUrl =
    profile.logoUrl && profile.logoUrl.startsWith("https://")
      ? profile.logoUrl
      : profile.logoUrl
      ? `https://${slug}.ondar.ng/api/images/logo/${encodeURIComponent(slug)}`
      : firstProductImg
      ? getPublicProductImageUrl(firstProductImg)
      : `https://${slug}.ondar.ng/ondar-logo.png`;
  const storeCategories = Array.from(
    new Set(
      (profile.merchant.products || [])
        .map((p) => p.category?.trim())
        .filter((c): c is string => Boolean(c && c !== "General"))
    )
  ).slice(0, 6);
  const keywords = [
    profile.businessName,
    profile.city,
    profile.state,
    ...storeCategories,
  ].filter(Boolean);

  return {
    title,
    description,
    keywords,
    alternates: {
      canonical: storeUrl,
    },
    openGraph: {
      title,
      description,
      url: storeUrl,
      siteName: profile.businessName,
      images: [{ url: imageUrl, alt: profile.businessName }],
      type: "website",
    },
    twitter: {
      card: "summary",
      title,
      description,
      images: [imageUrl],
    },
  };
}

export default async function PublicStorefrontPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const { previewTemplate, search } = await searchParams;

  const profile = await getStoreProfile(slug);

  if (!profile) {
    notFound();
  }

  const billingState = computeBillingBannerState({
    plan: (profile.merchant as any).plan,
    trialEndsAt: (profile.merchant as any).trialEndsAt,
    paidUntil: (profile.merchant as any).paidUntil,
  });

  if (billingState.storefrontBlocked) {
    return (
      <main className="min-h-screen bg-white flex items-center justify-center px-5">
        <div className="max-w-md w-full rounded-3xl border border-neutral-200 bg-[#FAF9F6] p-8 text-center space-y-3">
          <p className="text-xs font-bold uppercase tracking-widest text-amber-700">
            Storefront Paused
          </p>
          <h1 className="text-2xl font-bold text-neutral-950">
            {profile.businessName}
          </h1>
          <p className="text-sm text-neutral-600 leading-relaxed">
            This store is temporarily paused and not accepting new orders right now. Please contact the seller directly.
          </p>
        </div>
      </main>
    );
  }

  const payoutAccount = profile.merchant.payoutAccount;
  const rawRates = profile.merchant.shippingRates || [];
  const bankDetails =
    payoutAccount && payoutAccount.accountNumber
      ? {
          bankName: payoutAccount.bankName,
          accountNumber: payoutAccount.accountNumber,
          accountName: payoutAccount.accountName,
        }
      : null;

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

  const products: CatalogProduct[] = profile.merchant.products.map((p) => ({
    id: p.id,
    name: p.name,
    slug: p.slug,
    priceKobo: p.priceKobo.toString(),
    category: p.category,
    description: p.description,
    stockOnHand: p.stockOnHand,
    stockReserved: p.stockReserved,
    trackStock: p.trackStock,
    isOutOfStockManual: p.isOutOfStockManual,
    isPreorder: p.isPreorder,
    preorderNote: p.preorderNote,
    lowStockThreshold: p.lowStockThreshold,
    images: p.images.map((img) => ({ id: img.id, url: getPublicProductImageUrl(img) })),
    variants: p.variants.map((v) => ({
      id: v.id,
      title: v.title,
      priceKobo: v.priceKobo ? v.priceKobo.toString() : null,
      stockOnHand: v.stockOnHand,
      stockReserved: v.stockReserved,
      imageUrl: v.imageUrl || null,
      options: v.options,
    })),
  }));

  const publicLogoUrl = getPublicStoreLogoUrl(slug, profile.logoUrl, profile.updatedAt);
  const publicBannerUrl = getPublicStoreBannerUrl(
    slug,
    (profile as { bannerImageUrl?: string | null }).bannerImageUrl,
    profile.updatedAt
  );
  const brandColor = (profile as { brandColor?: string | null }).brandColor ?? null;
  const activeTemplate = resolveTemplateId(profile.templateId, previewTemplate);
  const activeFlashPromo = await getActiveAutomaticFlashPromoForMerchant(profile.merchantId);
  const CatalogComponent =
    activeTemplate === "fashion" ? FashionStorefrontCatalog : StorefrontCatalogClient;

  return (
    <>
      <StorefrontBeacon slug={slug} />
      <CatalogComponent
        businessName={profile.businessName}
        storeSlug={slug}
        description={profile.description}
        announcementText={profile.announcementText}
        showOpenStatus={Boolean((profile as any).showOpenStatus)}
        dispatchNote={(profile as any).dispatchNote ?? null}
        logoUrl={publicLogoUrl}
        bannerImageUrl={publicBannerUrl}
        bannerImages={
          Array.isArray((profile as { bannerImages?: string[] }).bannerImages)
            ? (profile as { bannerImages?: string[] }).bannerImages
            : []
        }
        bannerOverlayEnabled={(profile as { bannerOverlayEnabled?: boolean }).bannerOverlayEnabled ?? true}
        bannerMotionStyle={(profile as { bannerMotionStyle?: string | null }).bannerMotionStyle ?? "none"}
        bannerTitle={(profile as { bannerTitle?: string | null }).bannerTitle ?? null}
        bannerSubtitle={(profile as { bannerSubtitle?: string | null }).bannerSubtitle ?? null}
        brandColor={brandColor}
        city={profile.city}
        state={profile.state}
        pickupAddress={profile.address}
        whatsappNumber={profile.whatsappNumber}
        phoneNumber={profile.phoneNumber || undefined}
        instagram={profile.instagram}
        tiktok={profile.tiktok}
        twitter={profile.twitter}
        returnPolicy={profile.returnPolicy}
        deliveryCoverage={profile.deliveryCoverage}
        deliveryEnabled={profile.deliveryEnabled}
        pickupEnabled={profile.pickupEnabled}
        showReviews={profile.showReviews}
        shippingRates={stateRates}
        initialBankDetails={bankDetails}
        products={products}
        activeFlashPromo={activeFlashPromo}
        previewTemplate={previewTemplate}
        {...(activeTemplate === "fashion" ? { initialSearchOpen: search === "1" } : {})}
      />
    </>
  );
}
