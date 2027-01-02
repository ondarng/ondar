import React, { cache } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { ShippingStateRate } from "@/lib/shipping";
import { getPublicProductImageUrl, getPublicStoreLogoUrl } from "@/lib/productImageUrl";
import { StorefrontCheckoutClient } from "@/components/storefront/customer/StorefrontCheckoutClient";
import { FashionStorefrontCheckout } from "@/components/storefront/customer/fashion/FashionStorefrontCheckout";
import { StorefrontPromoBanner } from "@/components/storefront/StorefrontPromoBanner";
import { getActiveAutomaticFlashPromoForMerchant } from "@/lib/flashSaleServer";
import { resolveTemplateId } from "@/lib/storefront-templates";

interface Props {
  params: Promise<{
    slug: string;
  }>;
  searchParams: Promise<{
    custom?: string;
    token?: string;
    product?: string;
    buy?: string;
    qty?: string;
    variant?: string;
    previewTemplate?: string;
  }>;
}

const getCheckoutProfile = cache(async (slug: string) => {
  const cleanSlug = (slug || "").toLowerCase().trim();
  return prisma.businessProfile.findFirst({
    where: {
      slug: { equals: cleanSlug, mode: "insensitive" },
    },
  });
});

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { slug } = await params;
  const { custom, token } = await searchParams;
  const customToken = custom || token;
  const profile = await getCheckoutProfile(slug);
  if (!profile) {
    return {
      title: "Checkout | Ondar",
      robots: { index: false, follow: false },
    };
  }

  let title = `${profile.businessName} — Checkout | Ondar`;
  let baseDesc =
    profile.description?.trim() ||
    `Complete your order with ${profile.businessName}.`;
  let imageUrl =
    profile.logoUrl && profile.logoUrl.startsWith("https://")
      ? profile.logoUrl
      : profile.logoUrl
      ? `https://${slug}.ondar.ng/api/images/logo/${encodeURIComponent(slug)}`
      : `https://${slug}.ondar.ng/ondar-logo.png`;

  if (customToken) {
    try {
      const link = await prisma.customCheckoutLink.findUnique({
        where: { token: customToken },
        select: { merchantId: true, totalKobo: true, items: true },
      });
      if (link && link.merchantId === profile.merchantId && Array.isArray(link.items) && link.items.length > 0) {
        const firstItem = link.items[0] as { productId?: string; variantId?: string; name?: string; quantity?: number };
        const totalNaira = Math.round(Number(link.totalKobo) / 100).toLocaleString("en-NG");
        const itemName = firstItem?.name || "Agreed Order";
        title = `${itemName} — ₦${totalNaira} | Ondar`;
        baseDesc =
          link.items.length > 1
            ? `${itemName} + ${link.items.length - 1} more item(s) · ₦${totalNaira}`
            : `${firstItem.quantity || 1}x ${itemName} · ₦${totalNaira}`;

        if (firstItem?.productId) {
          const prod = await prisma.product.findUnique({
            where: { id: firstItem.productId },
            include: {
              images: { orderBy: { position: "asc" }, take: 1 },
              variants: firstItem.variantId
                ? { where: { id: firstItem.variantId }, select: { imageUrl: true }, take: 1 }
                : false,
            },
          });
          const variantImg = Array.isArray(prod?.variants) ? prod.variants[0]?.imageUrl : null;
          if (variantImg && variantImg.startsWith("https://")) {
            imageUrl = variantImg;
          } else if (prod?.images?.[0]) {
            const pubImg = getPublicProductImageUrl(prod.images[0]);
            imageUrl = pubImg.startsWith("http") ? pubImg : `https://${slug}.ondar.ng${pubImg}`;
          }
        }
      }
    } catch {
      // Fall back to merchant logo/description
    }
  }

  const description = `${baseDesc} | Ondar`;

  return {
    title,
    description,
    robots: { index: false, follow: false },
    openGraph: {
      title,
      description,
      siteName: profile.businessName,
      images: [{ url: imageUrl, alt: title }],
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [imageUrl],
    },
  };
}

export default async function PublicCheckoutPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const { custom, token, product, buy, qty, variant, previewTemplate } = await searchParams;
  const customToken = custom || token;

  const profile = await getCheckoutProfile(slug);

  if (!profile) {
    notFound();
  }

  // PRD v2 Section 7.1: Query vendor's verified bank account
  const payoutAccount = await prisma.payoutAccount.findUnique({
    where: { merchantId: profile.merchantId },
  });

  const paymentConfig = await prisma.merchantPaymentConfig.findUnique({
    where: { merchantId: profile.merchantId },
  });

  // BYOK is coming soon - no active card checkout
  const hasPaystack = false;

  const bankDetails =
    payoutAccount && payoutAccount.accountNumber
      ? {
          bankName: payoutAccount.bankName,
          accountNumber: payoutAccount.accountNumber,
          accountName: payoutAccount.accountName,
        }
      : null;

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

  let customCheckoutData: {
    token: string;
    note: string | null;
    status: "ACTIVE" | "EXPIRED" | "USED" | "NOT_FOUND";
    expiresAt: string;
    totalKobo: string;
    items: Array<{
      productId: string;
      variantId?: string;
      name: string;
      priceKobo: number;
      priceNaira: number;
      quantity: number;
      imageUrl?: string;
      slug?: string;
    }>;
    customerConfig?: {
      showContact?: boolean;
      showEmail?: boolean;
      showAddress?: boolean;
      prefillName?: string;
      prefillPhone?: string;
      prefillEmail?: string;
      prefillAddress?: string;
    } | null;
  } | null = null;

  if (customToken) {
    try {
      const link = await prisma.customCheckoutLink.findUnique({
        where: { token: customToken },
      });

      if (!link || link.merchantId !== profile.merchantId) {
        customCheckoutData = {
          token: customToken,
          note: null,
          status: "NOT_FOUND",
          expiresAt: new Date().toISOString(),
          totalKobo: "0",
          items: [],
        };
      } else if (link.status !== "ACTIVE" || link.expiresAt <= new Date()) {
        customCheckoutData = {
          token: link.token,
          note: link.note,
          status: link.status === "USED" ? "USED" : "EXPIRED",
          expiresAt: link.expiresAt.toISOString(),
          totalKobo: link.totalKobo.toString(),
          items: [],
        };
      } else {
        // Active custom checkout link!
        const rawItems = (Array.isArray(link.items) ? link.items : []) as Array<{
          productId: string;
          variantId?: string;
          name?: string;
          agreedPriceKobo?: string | number;
          quantity?: number;
        }>;

        const productIds = rawItems.map((it) => it.productId).filter(Boolean);
        const dbProducts = await prisma.product.findMany({
          where: { id: { in: productIds } },
          include: {
            images: { orderBy: { position: "asc" }, take: 1 },
            variants: { select: { id: true, title: true, priceKobo: true, imageUrl: true } },
          },
        });
        const productMap = new Map(dbProducts.map((p) => [p.id, p]));

        const resolvedItems = rawItems.map((it) => {
          const prod = productMap.get(it.productId);
          const variant = it.variantId ? prod?.variants?.find((v) => v.id === it.variantId) : undefined;
          const priceKoboNum = Number(it.agreedPriceKobo ?? variant?.priceKobo ?? prod?.priceKobo ?? 0);
          return {
            productId: it.productId,
            variantId: it.variantId || undefined,
            name: it.name || (variant ? `${prod?.name || "Product"} (${variant.title})` : prod?.name || "Product"),
            priceKobo: priceKoboNum,
            priceNaira: Math.round(priceKoboNum / 100),
            quantity: Number(it.quantity) || 1,
            imageUrl: variant?.imageUrl || (prod?.images[0] ? getPublicProductImageUrl(prod.images[0]) : undefined),
            slug: prod?.slug || undefined,
          };
        });

        customCheckoutData = {
          token: link.token,
          note: link.note,
          status: "ACTIVE",
          expiresAt: link.expiresAt.toISOString(),
          totalKobo: link.totalKobo.toString(),
          items: resolvedItems,
          customerConfig: (link as any).customerConfig || null,
        };
      }
    } catch (err) {
      console.error("Error fetching custom checkout link:", err);
    }
  }

  // Resolve direct buy/product query parameter fallback
  let directCheckoutItem: {
    productId: string;
    variantId?: string;
    name: string;
    priceKobo: number;
    priceNaira: number;
    quantity: number;
    imageUrl?: string;
    slug?: string;
    variantTitle?: string;
  } | null = null;

  const directProductTarget = buy || product;
  if (!customToken && directProductTarget) {
    try {
      const dbProduct = await prisma.product.findFirst({
        where: {
          merchantId: profile.merchantId,
          status: "ACTIVE",
          OR: [
            { id: directProductTarget },
            { slug: directProductTarget },
          ],
        },
        include: {
          images: { orderBy: { position: "asc" }, take: 1 },
          variants: true,
        },
      });

      if (dbProduct) {
        let matchedVariant = null;
        if (variant) {
          matchedVariant = dbProduct.variants.find((v) => v.id === variant) || null;
        }
        const effectivePriceKobo = Number(
          matchedVariant?.priceKobo ?? dbProduct.priceKobo
        );
        const effectiveQty = Math.max(1, Number(qty) || 1);

        directCheckoutItem = {
          productId: dbProduct.id,
          variantId: matchedVariant?.id,
          name: dbProduct.name,
          priceKobo: effectivePriceKobo,
          priceNaira: Math.round(effectivePriceKobo / 100),
          quantity: effectiveQty,
          imageUrl: dbProduct.images[0] ? getPublicProductImageUrl(dbProduct.images[0]) : undefined,
          slug: dbProduct.slug,
          variantTitle: matchedVariant ? matchedVariant.title : undefined,
        };
      }
    } catch (err) {
      console.error("Error resolving direct checkout product:", err);
    }
  }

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

  if (activeTemplate === "fashion") {
    return (
      <>
        <StorefrontPromoBanner storeSlug={slug} />
        <FashionStorefrontCheckout
          businessName={profile.businessName}
          logoUrl={publicLogoUrl}
          brandColor={brandColor}
          storeSlug={slug}
          city={profile.city}
          state={profile.state}
          tagline={profile.description}
          pickupAddress={profile.address}
          whatsappNumber={profile.whatsappNumber}
          phoneNumber={profile.phoneNumber || undefined}
          instagram={profile.instagram}
          tiktok={profile.tiktok}
          twitter={profile.twitter}
          returnPolicy={profile.returnPolicy}
          deliveryEnabled={profile.deliveryEnabled}
          pickupEnabled={profile.pickupEnabled}
          shippingRates={stateRates}
          initialBankDetails={bankDetails}
          hasPaystack={hasPaystack}
          feeBearer={paymentConfig?.feeBearer === "CUSTOMER" ? "CUSTOMER" : "MERCHANT"}
          customCheckout={customCheckoutData}
          directItem={directCheckoutItem}
          previewTemplate={previewTemplate}
          activeFlashPromo={activeFlashPromo}
          productCategoryById={productCategoryById}
        />
      </>
    );
  }

  return (
    <>
      <StorefrontPromoBanner storeSlug={slug} />
      <StorefrontCheckoutClient
        businessName={profile.businessName}
        logoUrl={publicLogoUrl}
        brandColor={brandColor}
        storeSlug={slug}
        city={profile.city}
        state={profile.state}
        tagline={profile.description}
        pickupAddress={profile.address}
        whatsappNumber={profile.whatsappNumber}
        phoneNumber={profile.phoneNumber || undefined}
        instagram={profile.instagram}
        tiktok={profile.tiktok}
        twitter={profile.twitter}
        returnPolicy={profile.returnPolicy}
        deliveryEnabled={profile.deliveryEnabled}
        pickupEnabled={profile.pickupEnabled}
        shippingRates={stateRates}
        initialBankDetails={bankDetails}
        hasPaystack={hasPaystack}
        feeBearer={paymentConfig?.feeBearer === "CUSTOMER" ? "CUSTOMER" : "MERCHANT"}
        customCheckout={customCheckoutData}
        directItem={directCheckoutItem}
        previewTemplate={previewTemplate}
        activeFlashPromo={activeFlashPromo}
        productCategoryById={productCategoryById}
      />
    </>
  );
}
