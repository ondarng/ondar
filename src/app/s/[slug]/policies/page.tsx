import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { CONFIG } from "@/lib/config";
import { getPublicStoreLogoUrl } from "@/lib/productImageUrl";
import { resolveStorefrontAccent } from "@/lib/storefrontTheme";
import { StorefrontHeader } from "@/components/storefront/customer/StorefrontHeader";
import { StorefrontFooter } from "@/components/storefront/customer/StorefrontFooter";
import {
  FASHION_EDITORIAL_FONT,
  FashionFooter,
  FashionHeader,
  buildFashionHref,
} from "@/components/storefront/customer/fashion/FashionShell";
import { StorefrontFloatingWhatsapp } from "@/components/storefront/StorefrontFloatingWhatsapp";
import { CartProvider } from "@/context/StorefrontCartContext";
import { getWhatsappChatUrl } from "@/lib/phone";
import { formatRatesCoverageLine } from "@/lib/shipping";
import { resolveTemplateId } from "@/lib/storefront-templates";

interface Props {
  params: Promise<{
    slug: string;
  }>;
  searchParams: Promise<{
    previewTemplate?: string;
  }>;
}

export default async function StorePoliciesPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const { previewTemplate } = await searchParams;

  const cleanSlug = (slug || "").toLowerCase().trim();
  const profile = await prisma.businessProfile.findFirst({
    where: {
      slug: { equals: cleanSlug, mode: "insensitive" },
    },
  });

  if (!profile) {
    notFound();
  }

  const brandColor = (profile as { brandColor?: string | null }).brandColor ?? null;
  const theme = resolveStorefrontAccent(brandColor);
  const publicLogoUrl = getPublicStoreLogoUrl(slug, profile.logoUrl, profile.updatedAt);

  const whatsappChatUrl = getWhatsappChatUrl(
    profile.whatsappNumber || profile.phoneNumber,
    `Hello ${profile.businessName}, I have a question about your store policies.`
  );

  const shippingRates = await prisma.shippingRate.findMany({
    where: { merchantId: profile.merchantId, parentId: null },
    select: { state: true, isFree: true, feeKobo: true },
    orderBy: { createdAt: "asc" },
  });
  const liveDeliverySummary = formatRatesCoverageLine(
    shippingRates,
    profile.city,
    profile.state,
    Boolean(profile.pickupEnabled)
  );

  const activeTemplate = resolveTemplateId(profile.templateId, previewTemplate);

  if (activeTemplate === "fashion") {
    const storeHref = buildFashionHref(`/s/${slug}`, previewTemplate);
    return (
      <CartProvider storeSlug={slug}>
        <div className="min-h-screen bg-[#FDFCFB] antialiased text-neutral-950 flex flex-col justify-between">
          <div>
            <FashionHeader
              businessName={profile.businessName}
              storeSlug={slug}
              previewTemplate={previewTemplate}
            />

            <main className="max-w-xl mx-auto px-4 sm:px-6 pt-4 pb-20 space-y-5">
              <Link
                href={storeHref}
                className="h-11 inline-flex items-center text-xs font-semibold text-neutral-600 hover:text-neutral-950"
              >
                ← Back to collection
              </Link>

              <h1 style={FASHION_EDITORIAL_FONT} className="text-2xl text-neutral-950">
                Store Policy
              </h1>

              <div className="rounded-xl border border-neutral-200 bg-white p-5 space-y-4 text-xs text-neutral-600 leading-relaxed">
                <div>
                  <h2 className="text-xs font-bold uppercase tracking-wider text-neutral-950 mb-1.5">
                    Returns &amp; Exchanges
                  </h2>
                  <p>
                    {profile.returnPolicy ||
                      "Returns are accepted within 7 days of delivery for unused items in their original packaging. Message us on WhatsApp to arrange a return or exchange."}
                  </p>
                </div>

                <div className="pt-3.5 border-t border-neutral-100">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-neutral-950 mb-1.5">
                    Delivery &amp; Pickup
                  </h2>
                  <p>
                    {liveDeliverySummary}.
                    {profile.pickupEnabled
                      ? ` Store pickup is available in ${profile.city}, ${profile.state} (${
                          profile.pickupInstructions ||
                          "exact address shared once payment is confirmed"
                        }).`
                      : ""}
                  </p>
                </div>

                <div className="pt-3.5 border-t border-neutral-100">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-neutral-950 mb-1.5">
                    Stock Reservation
                  </h2>
                  <p>
                    Items are reserved for {CONFIG.HOLD_HOURS} hours once you place an order so you have time to complete your bank transfer.
                  </p>
                </div>
              </div>

              {whatsappChatUrl !== "#" && (
                <a
                  href={whatsappChatUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full h-12 rounded-lg bg-neutral-950 hover:bg-neutral-800 text-white text-xs font-bold uppercase tracking-wider flex items-center justify-center transition-colors"
                >
                  Ask seller a question on WhatsApp
                </a>
              )}
            </main>
          </div>

          <StorefrontFloatingWhatsapp
            whatsappNumber={profile.whatsappNumber}
            phoneNumber={profile.phoneNumber}
            businessName={profile.businessName}
            bottomOffsetClass="bottom-5"
          />

          <FashionFooter
            businessName={profile.businessName}
            storeSlug={slug}
            instagram={profile.instagram}
            tiktok={profile.tiktok}
            twitter={profile.twitter}
            previewTemplate={previewTemplate}
          />
        </div>
      </CartProvider>
    );
  }

  return (
    <CartProvider storeSlug={slug}>
      <div className="min-h-screen bg-white antialiased text-neutral-950 flex flex-col justify-between">
        <div>
          <StorefrontHeader
            businessName={profile.businessName}
            storeSlug={slug}
            city={profile.city}
            state={profile.state}
            logoUrl={publicLogoUrl}
            brandColor={brandColor}
          />

          <main className="max-w-xl mx-auto px-4 pt-4 pb-20 space-y-5">
            <div className="flex items-center justify-between">
              <Link
                href={`/s/${slug}`}
                className="h-11 pr-3 inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-700 hover:text-neutral-950"
              >
                <span>← Back to shop</span>
              </Link>
              <h1 className="text-base font-bold text-neutral-950">Store Policy</h1>
            </div>

            <div className="rounded-2xl border border-neutral-200 bg-[#FAF9F6] p-5 space-y-4 text-xs text-neutral-700 leading-relaxed">
              <div>
                <h2 className="text-sm font-bold text-neutral-950 mb-1">Returns &amp; Exchanges</h2>
                <p>
                  {profile.returnPolicy ||
                    "Returns are accepted within 7 days of delivery for unused items in their original packaging. Message us on WhatsApp to arrange a return or exchange."}
                </p>
              </div>

              <div className="pt-3.5 border-t border-neutral-200/70">
                <h2 className="text-sm font-bold text-neutral-950 mb-1">Delivery &amp; Pickup</h2>
                <p>
                  {liveDeliverySummary}.
                  {profile.pickupEnabled
                    ? ` Store pickup is available in ${profile.city}, ${profile.state} (${
                        profile.pickupInstructions || "exact address shared once payment is confirmed"
                      }).`
                    : ""}
                </p>
              </div>

              <div className="pt-3.5 border-t border-neutral-200/70">
                <h2 className="text-sm font-bold text-neutral-950 mb-1">Stock Reservation</h2>
                <p>
                  Items are reserved for {CONFIG.HOLD_HOURS} hours once you place an order so you have time to complete your bank transfer.
                </p>
              </div>
            </div>

            {whatsappChatUrl !== "#" && (
              <a
                href={whatsappChatUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{ backgroundColor: theme.accentHex, color: theme.accentTextHex }}
                className="w-full h-11 rounded-xl text-xs font-semibold flex items-center justify-center transition-opacity hover:opacity-95"
              >
                Ask seller a question on WhatsApp
              </a>
            )}
          </main>
        </div>

        <StorefrontFloatingWhatsapp
          whatsappNumber={profile.whatsappNumber}
          phoneNumber={profile.phoneNumber}
          businessName={profile.businessName}
          bottomOffsetClass="bottom-5"
        />

        <StorefrontFooter
          businessName={profile.businessName}
          storeSlug={slug}
          city={profile.city}
          state={profile.state}
          instagram={profile.instagram}
          tiktok={profile.tiktok}
          twitter={profile.twitter}
          returnPolicy={profile.returnPolicy}
        />
      </div>
    </CartProvider>
  );
}
