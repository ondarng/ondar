import React, { cache } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Metadata } from "next";
import { Eye, X } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { ShippingStateRate } from "@/lib/shipping";
import { resolveTemplateId, STOREFRONT_TEMPLATES } from "@/lib/storefront-templates";
import { getPublicProductImageUrl } from "@/lib/productImageUrl";
import { computeBillingBannerState } from "@/lib/billingBanner";
import {
  StorefrontCatalogClient,
  type CatalogProduct,
} from "@/components/storefront/customer/StorefrontCatalogClient";
import { ElectronicsCatalogClient } from "@/components/storefront/customer/ElectronicsCatalogClient";
import { FashionCatalogClient } from "@/components/storefront/customer/FashionCatalogClient";
import { LuxeFashionCatalogClient } from "@/components/storefront/customer/LuxeFashionCatalogClient";
import { FoodCatalogClient } from "@/components/storefront/customer/FoodCatalogClient";
import { StorefrontBeacon } from "@/components/storefront/StorefrontBeacon";
import { StorefrontPromoBanner } from "@/components/storefront/StorefrontPromoBanner";
import { StorefrontReviewsSection } from "@/components/storefront/StorefrontReviewsSection";

interface Props {
  params: Promise<{
    slug: string;
  }>;
  searchParams: Promise<{
    previewTemplate?: string;
    classic?: string;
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

  const title = `${profile.businessName} — Order Online`;
  const description =
    profile.description ||
    `Browse and order directly from ${profile.businessName}. Direct bank transfer with instant stock reservation.`;
  const storeUrl = `https://${slug}.ondar.ng`;
  const imageUrl =
    profile.logoUrl && profile.logoUrl.startsWith("https://")
      ? profile.logoUrl
      : profile.logoUrl
      ? `https://${slug}.ondar.ng/api/images/logo/${encodeURIComponent(slug)}`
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
  const { previewTemplate, classic } = await searchParams;

  const profile = await getStoreProfile(slug);

  if (!profile) {
    notFound();
  }

  const rawProducts = profile.merchant.products;
  const templateId = resolveTemplateId(profile.templateId, previewTemplate);
  const isPreviewing = Boolean(
    previewTemplate && Object.prototype.hasOwnProperty.call(STOREFRONT_TEMPLATES, previewTemplate)
  );
  const activeTemplateConfig = STOREFRONT_TEMPLATES[templateId];
  const isDefaultTemplate =
    templateId !== "food" && templateId !== "fashion" && templateId !== "electronics";

  let stateRates: ShippingStateRate[] = [];
  let bankDetails: { bankName: string; accountNumber: string; accountName: string } | null = null;

  if (isDefaultTemplate) {
    const payoutAccount = profile.merchant.payoutAccount;
    const rawRates = profile.merchant.shippingRates || [];

    if (payoutAccount && payoutAccount.accountNumber) {
      bankDetails = {
        bankName: payoutAccount.bankName,
        accountNumber: payoutAccount.accountNumber,
        accountName: payoutAccount.accountName,
      };
    }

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

    stateRates = Array.from(stateRateMap.values());
  }

  const products: CatalogProduct[] = rawProducts.map((p) => ({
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
      options: v.options,
    })),
  }));

  const previewBanner = isPreviewing ? (
    <div className="sticky top-0 z-50 bg-[#14110F] text-white text-xs px-4 py-2 flex items-center justify-between border-b border-[#2B2622] shadow-md">
      <div className="flex items-center gap-2">
        <Eye className="w-3.5 h-3.5 text-[#E9B44C]" />
        <span>
          Previewing <strong>{activeTemplateConfig.name}</strong> · Not saved
        </span>
      </div>
      <Link
        href={`/s/${slug}`}
        className="text-[11px] font-bold text-white/70 hover:text-white flex items-center gap-1"
      >
        <span>Exit preview</span>
        <X className="w-3.5 h-3.5" />
      </Link>
    </div>
  ) : null;

  const billingState = computeBillingBannerState({
    plan: (profile.merchant as any).plan,
    trialEndsAt: (profile.merchant as any).trialEndsAt,
    paidUntil: (profile.merchant as any).paidUntil,
  });

  if (billingState.storefrontBlocked) {
    return (
      <main className="min-h-screen bg-[#FDFDFD] flex items-center justify-center px-5">
        <div className="max-w-md w-full rounded-3xl border border-neutral-200 bg-white p-8 text-center space-y-3 shadow-xs">
          <p className="text-[11px] font-extrabold uppercase tracking-widest text-amber-700">
            Storefront Paused
          </p>
          <h1 className="text-2xl font-black text-neutral-950">
            {profile.businessName}
          </h1>
          <p className="text-sm text-neutral-600 leading-relaxed">
            This store is temporarily paused and not accepting new orders right now. Please contact the seller directly.
          </p>
        </div>
      </main>
    );
  }

  return (
    <>
      <StorefrontBeacon slug={slug} />
      {!isDefaultTemplate && (
        <StorefrontPromoBanner storeSlug={slug} announcementText={profile.announcementText} />
      )}
      {previewBanner}
      {templateId === "food" ? (
        <FoodCatalogClient
          businessName={profile.businessName}
          storeSlug={slug}
          description={profile.description}
          logoUrl={profile.logoUrl}
          city={profile.city}
          state={profile.state}
          whatsappNumber={profile.whatsappNumber}
          phoneNumber={profile.phoneNumber || undefined}
          instagram={profile.instagram}
          tiktok={profile.tiktok}
          twitter={profile.twitter}
          returnPolicy={profile.returnPolicy}
          products={products}
          previewTemplate={previewTemplate}
        />
      ) : templateId === "fashion" ? (
        classic === "1" || classic === "true" ? (
          <FashionCatalogClient
            businessName={profile.businessName}
            storeSlug={slug}
            description={profile.description}
            logoUrl={profile.logoUrl}
            city={profile.city}
            state={profile.state}
            whatsappNumber={profile.whatsappNumber}
            phoneNumber={profile.phoneNumber || undefined}
            instagram={profile.instagram}
            tiktok={profile.tiktok}
            twitter={profile.twitter}
            returnPolicy={profile.returnPolicy}
            products={products}
            previewTemplate={previewTemplate}
          />
        ) : (
          <LuxeFashionCatalogClient
            businessName={profile.businessName}
            storeSlug={slug}
            description={profile.description}
            logoUrl={profile.logoUrl}
            city={profile.city}
            state={profile.state}
            whatsappNumber={profile.whatsappNumber}
            phoneNumber={profile.phoneNumber || undefined}
            instagram={profile.instagram}
            tiktok={profile.tiktok}
            twitter={profile.twitter}
            returnPolicy={profile.returnPolicy}
            products={products}
            previewTemplate={previewTemplate}
          />
        )
      ) : templateId === "electronics" ? (
        <ElectronicsCatalogClient
          businessName={profile.businessName}
          storeSlug={slug}
          description={profile.description}
          logoUrl={profile.logoUrl}
          city={profile.city}
          state={profile.state}
          whatsappNumber={profile.whatsappNumber}
          phoneNumber={profile.phoneNumber || undefined}
          instagram={profile.instagram}
          tiktok={profile.tiktok}
          twitter={profile.twitter}
          returnPolicy={profile.returnPolicy}
          products={products}
          previewTemplate={previewTemplate}
        />
      ) : (
        <StorefrontCatalogClient
          businessName={profile.businessName}
          storeSlug={slug}
          description={profile.description}
          announcementText={profile.announcementText}
          showOpenStatus={Boolean((profile as any).showOpenStatus)}
          dispatchNote={(profile as any).dispatchNote ?? null}
          logoUrl={profile.logoUrl}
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
          shippingRates={stateRates}
          initialBankDetails={bankDetails}
          products={products}
          previewTemplate={previewTemplate}
        />
      )}
      {!isDefaultTemplate && <StorefrontReviewsSection storeSlug={slug} />}
    </>
  );
}
