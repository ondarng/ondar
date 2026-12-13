import React, { cache } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Metadata } from "next";
import { Eye, X } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { resolveTemplateId, STOREFRONT_TEMPLATES } from "@/lib/storefront-templates";
import { getPublicProductImageUrl } from "@/lib/productImageUrl";
import { StorefrontProductClient } from "@/components/storefront/customer/StorefrontProductClient";
import { FashionProductClient } from "@/components/storefront/customer/FashionProductClient";
import { LuxeFashionProductClient } from "@/components/storefront/customer/LuxeFashionProductClient";
import { FoodProductClient } from "@/components/storefront/customer/FoodProductClient";
import { ElectronicsProductClient } from "@/components/storefront/customer/ElectronicsProductClient";
import { StorefrontBeacon } from "@/components/storefront/StorefrontBeacon";
import { StorefrontPromoBanner } from "@/components/storefront/StorefrontPromoBanner";

interface Props {
  params: Promise<{
    slug: string;
    productSlug: string;
  }>;
  searchParams: Promise<{
    previewTemplate?: string;
    classic?: string;
  }>;
}

const getProductPageData = cache(async (slug: string, productSlug: string) => {
  const cleanSlug = decodeURIComponent(slug || "").toLowerCase().trim();
  const cleanProductSlug = decodeURIComponent(productSlug || "").trim();

  const profile = await prisma.businessProfile.findFirst({
    where: {
      slug: { equals: cleanSlug, mode: "insensitive" },
    },
  });

  if (!profile) {
    return { profile: null, rawProduct: null };
  }

  const rawProduct = await prisma.product.findFirst({
    where: {
      merchantId: profile.merchantId,
      slug: { equals: cleanProductSlug, mode: "insensitive" },
      status: "ACTIVE",
    },
    include: {
      images: { orderBy: { position: "asc" } },
      variants: { orderBy: { createdAt: "asc" } },
    },
  });

  return { profile, rawProduct };
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, productSlug } = await params;
  const { profile, rawProduct } = await getProductPageData(slug, productSlug);

  if (!profile || !rawProduct) {
    return { title: "Product Not Found — Ondar" };
  }

  const nairaPrice = (Number(rawProduct.priceKobo) / 100).toLocaleString("en-NG");
  const title = `${rawProduct.name} (₦${nairaPrice}) — ${profile.businessName}`;
  const description =
    rawProduct.description?.slice(0, 160) ||
    `Order ${rawProduct.name} for ₦${nairaPrice} from ${profile.businessName} on Ondar. Direct bank transfer & fast checkout.`;
  const productUrl = `https://${slug}.ondar.ng/p/${rawProduct.slug}`;
  const firstImageUrl = rawProduct.images[0]
    ? getPublicProductImageUrl(rawProduct.images[0])
    : null;
  const resolvedProductImg =
    firstImageUrl && firstImageUrl.startsWith("/")
      ? `https://${slug}.ondar.ng${firstImageUrl}`
      : firstImageUrl && firstImageUrl.startsWith("https://")
      ? firstImageUrl
      : null;
  const resolvedLogoImg =
    profile.logoUrl && profile.logoUrl.startsWith("https://")
      ? profile.logoUrl
      : profile.logoUrl
      ? `https://${slug}.ondar.ng/api/images/logo/${encodeURIComponent(slug)}`
      : null;
  const imageUrl =
    resolvedProductImg ||
    resolvedLogoImg ||
    `https://${slug}.ondar.ng/sample-product.png`;

  return {
    title,
    description,
    alternates: {
      canonical: productUrl,
    },
    openGraph: {
      title,
      description,
      url: productUrl,
      siteName: profile.businessName,
      type: "website",
      images: [
        {
          url: imageUrl,
          width: 800,
          height: 800,
          alt: rawProduct.name,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [imageUrl],
    },
  };
}

export default async function PublicProductPage({ params, searchParams }: Props) {
  const { slug, productSlug } = await params;
  const { previewTemplate, classic } = await searchParams;

  const { profile, rawProduct } = await getProductPageData(slug, productSlug);

  if (!profile || !rawProduct) {
    notFound();
  }

  const product = {
    id: rawProduct.id,
    name: rawProduct.name,
    slug: rawProduct.slug,
    priceKobo: rawProduct.priceKobo.toString(),
    category: rawProduct.category,
    description: rawProduct.description,
    stockOnHand: rawProduct.stockOnHand,
    stockReserved: rawProduct.stockReserved,
    trackStock: rawProduct.trackStock,
    isOutOfStockManual: rawProduct.isOutOfStockManual,
    isPreorder: rawProduct.isPreorder,
    preorderNote: rawProduct.preorderNote,
    lowStockThreshold: rawProduct.lowStockThreshold,
    images: rawProduct.images.map((img) => ({ url: getPublicProductImageUrl(img) })),
    variants: rawProduct.variants.map((v) => ({
      id: v.id,
      title: v.title,
      priceKobo: v.priceKobo ? v.priceKobo.toString() : null,
      stockOnHand: v.stockOnHand,
      stockReserved: v.stockReserved,
      options: v.options,
    })),
  };

  const templateId = resolveTemplateId(profile.templateId, previewTemplate);
  const isPreviewing = Boolean(previewTemplate && previewTemplate in STOREFRONT_TEMPLATES);
  const activeTemplateConfig = STOREFRONT_TEMPLATES[templateId];

  const previewBanner = isPreviewing ? (
    <div className="sticky top-0 z-50 bg-neutral-900 text-white text-xs px-4 py-2 flex items-center justify-between border-b border-neutral-800 shadow-md">
      <div className="flex items-center gap-2">
        <Eye className="w-3.5 h-3.5 text-[#00A859]" />
        <span>
          Previewing <strong>{activeTemplateConfig.name}</strong> · Not saved
        </span>
      </div>
      <Link
        href={`/s/${slug}/p/${productSlug}`}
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
      <StorefrontPromoBanner storeSlug={slug} />
      {previewBanner}
      {templateId === "food" ? (
        <FoodProductClient
          businessName={profile.businessName}
          storeSlug={slug}
          city={profile.city}
          state={profile.state}
          tagline={profile.description}
          whatsappNumber={profile.whatsappNumber}
          phoneNumber={profile.phoneNumber || undefined}
          instagram={profile.instagram}
          tiktok={profile.tiktok}
          returnPolicy={profile.returnPolicy}
          product={product}
          previewTemplate={previewTemplate}
        />
      ) : templateId === "fashion" ? (
        classic === "1" || classic === "true" ? (
          <FashionProductClient
            businessName={profile.businessName}
            storeSlug={slug}
            city={profile.city}
            state={profile.state}
            tagline={profile.description}
            whatsappNumber={profile.whatsappNumber}
            phoneNumber={profile.phoneNumber || undefined}
            instagram={profile.instagram}
            tiktok={profile.tiktok}
            returnPolicy={profile.returnPolicy}
            product={product}
            previewTemplate={previewTemplate}
          />
        ) : (
          <LuxeFashionProductClient
            businessName={profile.businessName}
            storeSlug={slug}
            city={profile.city}
            state={profile.state}
            tagline={profile.description}
            whatsappNumber={profile.whatsappNumber}
            phoneNumber={profile.phoneNumber || undefined}
            instagram={profile.instagram}
            tiktok={profile.tiktok}
            returnPolicy={profile.returnPolicy}
            product={product}
            previewTemplate={previewTemplate}
          />
        )
      ) : templateId === "electronics" ? (
        <ElectronicsProductClient
          businessName={profile.businessName}
          storeSlug={slug}
          city={profile.city}
          state={profile.state}
          tagline={profile.description}
          whatsappNumber={profile.whatsappNumber}
          phoneNumber={profile.phoneNumber || undefined}
          instagram={profile.instagram}
          tiktok={profile.tiktok}
          returnPolicy={profile.returnPolicy}
          product={product}
          previewTemplate={previewTemplate}
        />
      ) : (
        <StorefrontProductClient
          businessName={profile.businessName}
          logoUrl={profile.logoUrl}
          storeSlug={slug}
          city={profile.city}
          state={profile.state}
          tagline={profile.description}
          whatsappNumber={profile.whatsappNumber}
          phoneNumber={profile.phoneNumber || undefined}
          instagram={profile.instagram}
          tiktok={profile.tiktok}
          returnPolicy={profile.returnPolicy}
          product={product}
          previewTemplate={previewTemplate}
        />
      )}
    </>
  );
}
