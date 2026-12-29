import React, { cache } from "react";
import { notFound } from "next/navigation";
import { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { getPublicProductImageUrl, getPublicStoreLogoUrl } from "@/lib/productImageUrl";
import { StorefrontProductClient } from "@/components/storefront/customer/StorefrontProductClient";
import { FashionStorefrontProduct } from "@/components/storefront/customer/fashion/FashionStorefrontProduct";
import { StorefrontBeacon } from "@/components/storefront/StorefrontBeacon";
import { StorefrontPromoBanner } from "@/components/storefront/StorefrontPromoBanner";
import { getActiveAutomaticFlashPromoForMerchant } from "@/lib/flashSaleServer";
import { resolveTemplateId } from "@/lib/storefront-templates";

export const dynamic = "force-dynamic";

interface Props {
  params: Promise<{
    slug: string;
    productSlug: string;
  }>;
  searchParams: Promise<{
    previewTemplate?: string;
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
  const { previewTemplate } = await searchParams;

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
      imageUrl: v.imageUrl || null,
      options: v.options,
    })),
  };

  const publicLogoUrl = getPublicStoreLogoUrl(slug, profile.logoUrl, profile.updatedAt);
  const brandColor = (profile as { brandColor?: string | null }).brandColor ?? null;
  const activeTemplate = resolveTemplateId(profile.templateId, previewTemplate);
  const activeFlashPromo = await getActiveAutomaticFlashPromoForMerchant(profile.merchantId);
  const ProductComponent =
    activeTemplate === "fashion" ? FashionStorefrontProduct : StorefrontProductClient;

  return (
    <>
      <StorefrontBeacon slug={slug} />
      <StorefrontPromoBanner storeSlug={slug} />
      <ProductComponent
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
        product={product}
        activeFlashPromo={activeFlashPromo}
        previewTemplate={previewTemplate}
      />
    </>
  );
}
