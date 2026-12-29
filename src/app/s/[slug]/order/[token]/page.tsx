import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { maskEmail, maskFirstName, maskPhoneLast3 } from "@/lib/orderPrivacy";
import { getOrderPresentationState } from "@/lib/orderPresentation";
import { getPublicStoreLogoUrl } from "@/lib/productImageUrl";
import { StorefrontOrderClient } from "@/components/storefront/customer/StorefrontOrderClient";
import { FashionStorefrontOrder } from "@/components/storefront/customer/fashion/FashionStorefrontOrder";
import { resolveTemplateId } from "@/lib/storefront-templates";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

interface Props {
  params: Promise<{
    slug: string;
    token: string;
  }>;
  searchParams: Promise<{
    reference?: string;
    trxref?: string;
    previewTemplate?: string;
  }>;
}

export default async function PublicOrderPage({ params, searchParams }: Props) {
  const { slug, token } = await params;
  const { reference, trxref, previewTemplate } = await searchParams;

  const cleanSlug = (slug || "").toLowerCase().trim();
  const profile = await prisma.businessProfile.findFirst({
    where: {
      slug: { equals: cleanSlug, mode: "insensitive" },
    },
  });

  if (!profile) {
    notFound();
  }

  const rawOrder = await prisma.order.findUnique({
    where: { publicToken: token },
    include: {
      lines: true,
      review: true,
      events: {
        orderBy: { createdAt: "asc" },
      },
      merchant: {
        include: {
          payoutAccount: true,
        },
      },
    },
  });

  if (!rawOrder || rawOrder.merchantId !== profile.merchantId) {
    notFound();
  }

  const orderDetails = {
    id: rawOrder.id,
    orderNumber: rawOrder.orderNumber,
    publicToken: rawOrder.publicToken,
    orderStatus: rawOrder.orderStatus,
    paymentStatus: rawOrder.paymentStatus,
    customerName: maskFirstName(rawOrder.customerName),
    customerPhone: maskPhoneLast3(rawOrder.customerPhone),
    customerEmail: maskEmail(rawOrder.customerEmail),
    deliveryType: rawOrder.deliveryType,
    deliveryFeeKobo: rawOrder.deliveryFeeKobo ? rawOrder.deliveryFeeKobo.toString() : "0",
    deliveryState: rawOrder.deliveryState || null,
    deliveryArea: rawOrder.deliveryArea || null,
    deliveryAddress: null,
    subtotalKobo: rawOrder.subtotalKobo ? rawOrder.subtotalKobo.toString() : "0",
    discountKobo: rawOrder.discountKobo ? rawOrder.discountKobo.toString() : "0",
    promoCode: rawOrder.promoCode || null,
    totalKobo: rawOrder.totalKobo ? rawOrder.totalKobo.toString() : "0",
    processingFeeKobo: rawOrder.processingFeeKobo ? rawOrder.processingFeeKobo.toString() : "0",
    paymentRoute: rawOrder.paymentRoute || null,
    holdExpiresAt: rawOrder.holdExpiresAt?.toISOString() ?? null,
    createdAt: rawOrder.createdAt ? rawOrder.createdAt.toISOString() : new Date().toISOString(),
    lines: (rawOrder.lines || []).map((l: any) => ({
      id: l.id,
      name: l.name || "Item",
      priceKobo: l.priceKobo ? l.priceKobo.toString() : "0",
      quantity: l.quantity || 1,
      lineTotal: l.lineTotal ? l.lineTotal.toString() : "0",
    })),
    items: (rawOrder.lines || []).map((l: any) => ({
      id: l.id,
      name: l.name || "Item",
      priceKobo: l.priceKobo ? l.priceKobo.toString() : "0",
      quantity: l.quantity || 1,
      lineTotal: l.lineTotal ? l.lineTotal.toString() : "0",
    })),
    events: (rawOrder.events || []).map((e: any) => ({
      id: e.id,
      fromStatus: e.fromStatus || null,
      toStatus: e.toStatus,
      note: e.note || null,
      actor: e.actor || "system",
      createdAt: e.createdAt ? e.createdAt.toISOString() : new Date().toISOString(),
    })),
    bankDetails: getOrderPresentationState(rawOrder).showBankDetails && rawOrder.merchant.payoutAccount
      ? {
          bankName: rawOrder.merchant.payoutAccount.bankName,
          accountNumber: rawOrder.merchant.payoutAccount.accountNumber,
          accountName: rawOrder.merchant.payoutAccount.accountName,
        }
      : null,
  };

  const pickupAddress =
    rawOrder.deliveryType === "pickup" && rawOrder.paymentStatus === "PAID"
      ? profile.address
      : null;

  const pickupInstructions =
    rawOrder.deliveryType === "pickup" && rawOrder.paymentStatus === "PAID"
      ? profile.pickupInstructions
      : null;

  const publicLogoUrl = getPublicStoreLogoUrl(slug, profile.logoUrl, profile.updatedAt);
  const brandColor = (profile as { brandColor?: string | null }).brandColor ?? null;
  const activeTemplate = resolveTemplateId(profile.templateId, previewTemplate);

  const initialReviewData = rawOrder.review
    ? {
        id: rawOrder.review.id,
        rating: rawOrder.review.rating,
        comment: rawOrder.review.comment,
        merchantReply: rawOrder.review.merchantReply,
        createdAt: rawOrder.review.createdAt.toISOString(),
      }
    : null;

  if (activeTemplate === "fashion") {
    return (
      <FashionStorefrontOrder
        businessName={profile.businessName}
        storeSlug={slug}
        city={profile.city}
        state={profile.state}
        tagline={profile.description}
        whatsappNumber={profile.whatsappNumber}
        phoneNumber={profile.phoneNumber || undefined}
        instagram={profile.instagram}
        tiktok={profile.tiktok}
        twitter={profile.twitter}
        returnPolicy={profile.returnPolicy}
        pickupAddress={pickupAddress || undefined}
        pickupInstructions={pickupInstructions || undefined}
        logoUrl={publicLogoUrl}
        brandColor={brandColor}
        initialOrder={orderDetails}
        referenceFromUrl={reference || trxref}
        showReviews={profile.showReviews}
        initialReview={initialReviewData}
        previewTemplate={previewTemplate}
      />
    );
  }

  return (
    <StorefrontOrderClient
      businessName={profile.businessName}
      storeSlug={slug}
      city={profile.city}
      state={profile.state}
      tagline={profile.description}
      whatsappNumber={profile.whatsappNumber}
      phoneNumber={profile.phoneNumber || undefined}
      instagram={profile.instagram}
      tiktok={profile.tiktok}
      twitter={profile.twitter}
      returnPolicy={profile.returnPolicy}
      pickupAddress={pickupAddress || undefined}
      pickupInstructions={pickupInstructions || undefined}
      logoUrl={publicLogoUrl}
      brandColor={brandColor}
      initialOrder={orderDetails}
      referenceFromUrl={reference || trxref}
      showReviews={profile.showReviews}
      initialReview={initialReviewData}
    />
  );
}
