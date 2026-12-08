import React, { cache } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Metadata } from "next";
import { Eye, X } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { resolveTemplateId, STOREFRONT_TEMPLATES } from "@/lib/storefront-templates";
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
  const description = profile.description || `Browse and order directly from ${profile.businessName}. Direct bank transfer with instant stock reservation.`;
  const storeUrl = `https://${slug}.ondar.ng`;
  const imageUrl = profile.logoUrl || `https://${slug}.ondar.ng/ondar-logo.png`;

  return {
    title,
    description,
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
  // Non-destructive preview: presentation-only, never persists to merchant profile
  const templateId = resolveTemplateId(profile.templateId, previewTemplate);
  const isPreviewing = Boolean(previewTemplate && Object.prototype.hasOwnProperty.call(STOREFRONT_TEMPLATES, previewTemplate));
  const activeTemplateConfig = STOREFRONT_TEMPLATES[templateId];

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
    images: p.images.map((img) => ({ url: img.url })),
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
    <div className="sticky top-0 z-50 bg-neutral-900 text-white text-xs px-4 py-2 flex items-center justify-between border-b border-neutral-800 shadow-md">
      <div className="flex items-center gap-2">
        <Eye className="w-3.5 h-3.5 text-[#00A859]" />
        <span>
          Previewing <strong>{activeTemplateConfig.name}</strong> · Not saved
        </span>
      </div>
      <Link
        href={`/s/${slug}`}
        className="text-[11px] font-bold text-neutral-400 hover:text-white flex items-center gap-1"
      >
        <span>Exit preview</span>
        <X className="w-3.5 h-3.5" />
      </Link>
    </div>
  ) : null;

  return (
    <>
      <StorefrontBeacon slug={slug} />
      <StorefrontPromoBanner storeSlug={slug} announcementText={profile.announcementText} />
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
          logoUrl={profile.logoUrl}
          city={profile.city}
          state={profile.state}
          whatsappNumber={profile.whatsappNumber}
          phoneNumber={profile.phoneNumber || undefined}
          instagram={profile.instagram}
          tiktok={profile.tiktok}
          twitter={profile.twitter}
          returnPolicy={profile.returnPolicy}
          deliveryCoverage={profile.deliveryCoverage}
          products={products}
          previewTemplate={previewTemplate}
        />
      )}
      <StorefrontReviewsSection storeSlug={slug} />
    </>
  );
}
