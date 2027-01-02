"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ShoppingBag, Trash2 } from "lucide-react";
import { handleProductImageError } from "@/lib/productImageUrl";
import { computeFlashSaleUnitPrice, type PublicFlashPromo } from "@/lib/flashSalePrice";
import { resolveStorefrontAccent } from "@/lib/storefrontTheme";
import { CartProvider, useCart } from "@/context/StorefrontCartContext";
import { StorefrontFloatingWhatsapp } from "../../StorefrontFloatingWhatsapp";
import {
  FASHION_EDITORIAL_FONT,
  FashionFooter,
  FashionHeader,
  FashionPolicyModal,
  buildFashionHref,
} from "./FashionShell";

export interface FashionStorefrontCartProps {
  businessName: string;
  storeSlug: string;
  logoUrl?: string | null;
  brandColor?: string | null;
  city?: string;
  state?: string;
  tagline?: string | null;
  whatsappNumber?: string;
  phoneNumber?: string;
  instagram?: string | null;
  tiktok?: string | null;
  twitter?: string | null;
  returnPolicy?: string | null;
  coveragePreview?: string;
  previewTemplate?: string;
  activeFlashPromo?: PublicFlashPromo | null;
  productCategoryById?: Record<string, string | null>;
}

export function FashionStorefrontCart(props: FashionStorefrontCartProps) {
  return (
    <CartProvider storeSlug={props.storeSlug}>
      <FashionCartInner {...props} />
    </CartProvider>
  );
}

function FashionCartInner({
  businessName,
  storeSlug,
  brandColor,
  city = "Lagos",
  state = "Lagos",
  whatsappNumber,
  phoneNumber,
  instagram,
  tiktok,
  twitter,
  returnPolicy,
  coveragePreview,
  previewTemplate,
  activeFlashPromo = null,
  productCategoryById = {},
}: FashionStorefrontCartProps) {
  const { items, totalCount, subtotalNaira, updateQuantity, removeItem, isLoaded } = useCart();
  const [policyOpen, setPolicyOpen] = useState(false);
  const theme = resolveStorefrontAccent(brandColor);
  const hasCustomAccent = Boolean(brandColor && brandColor.trim());

  const flashTotals = React.useMemo(() => {
    let orig = 0;
    let eff = 0;
    for (const item of items) {
      const f = computeFlashSaleUnitPrice(
        item.priceKobo,
        productCategoryById[item.productId] ?? null,
        activeFlashPromo,
        item.productId
      );
      orig += f.originalKobo * item.quantity;
      eff += f.effectiveKobo * item.quantity;
    }
    return {
      originalKobo: orig,
      effectiveKobo: eff,
      hasDiscount: eff < orig,
    };
  }, [items, productCategoryById, activeFlashPromo]);

  const storeHref = buildFashionHref(`/s/${storeSlug}`, previewTemplate);
  const checkoutHref = buildFashionHref(`/s/${storeSlug}/checkout`, previewTemplate);

  return (
    <div className="min-h-screen bg-[#FDFCFB] text-neutral-950 antialiased flex flex-col justify-between">
      <div>
        <FashionHeader
          businessName={businessName}
          storeSlug={storeSlug}
          previewTemplate={previewTemplate}
          brandColor={hasCustomAccent ? theme.accentHex : undefined}
        />

        <main className="max-w-2xl mx-auto px-4 sm:px-6 pt-4 pb-16 space-y-5">
          <div className="flex items-center justify-between">
            <Link
              href={storeHref}
              className="h-11 inline-flex items-center text-xs font-semibold text-neutral-600 hover:text-neutral-950"
            >
              ← Continue shopping
            </Link>
            <span className="text-xs uppercase tracking-widest text-neutral-500">
              {isLoaded ? `${totalCount} ${totalCount === 1 ? "item" : "items"}` : ""}
            </span>
          </div>

          <h1 style={FASHION_EDITORIAL_FONT} className="text-2xl text-neutral-950">
            Your Bag
          </h1>

          {!isLoaded ? (
            <div className="rounded-xl border border-neutral-200 bg-white p-6 space-y-2">
              <div className="h-4 w-32 bg-neutral-200/70 rounded animate-pulse" />
              <p className="text-xs text-neutral-500">
                {coveragePreview || "Delivery & promo codes calculated at checkout."}
              </p>
            </div>
          ) : items.length === 0 ? (
            <div className="rounded-xl border border-neutral-200 bg-white p-8 text-center space-y-3">
              <p className="text-xs text-neutral-500">Your bag is currently empty.</p>
              <Link
                href={storeHref}
                className="inline-flex items-center justify-center px-5 py-2.5 rounded-lg bg-neutral-950 hover:bg-neutral-800 text-white text-xs font-bold uppercase tracking-wider transition-colors"
              >
                Explore collection
              </Link>
            </div>
          ) : (
            <>
              <div className="space-y-3">
                {items.map((item) => {
                  const productHref = buildFashionHref(
                    `/s/${storeSlug}/p/${item.productSlug}`,
                    previewTemplate
                  );
                  return (
                    <div
                      key={item.id}
                      className="flex gap-3.5 p-3 rounded-xl border border-neutral-200 bg-white"
                    >
                      <Link
                        href={productHref}
                        className="w-16 h-20 rounded-lg overflow-hidden shrink-0 bg-neutral-100 flex items-center justify-center"
                      >
                        {item.imageUrl ? (
                          <img
                            src={item.imageUrl}
                            alt={item.productName}
                            width={64}
                            height={80}
                            decoding="async"
                            onError={handleProductImageError}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <ShoppingBag className="w-4 h-4 text-neutral-400" />
                        )}
                      </Link>

                      <div className="flex-1 min-w-0 flex flex-col justify-between">
                        <div>
                          <Link
                            href={productHref}
                            style={FASHION_EDITORIAL_FONT}
                            className="text-sm text-neutral-950 block truncate hover:underline"
                          >
                            {item.productName}
                          </Link>
                          {item.variantTitle &&
                            item.variantTitle !== "Standard · Single option" && (
                              <p className="text-[11px] text-neutral-500 mt-0.5 truncate">
                                {item.variantTitle}
                              </p>
                            )}
                        </div>

                        <div className="flex items-center justify-between pt-2">
                          {(() => {
                            const flash = computeFlashSaleUnitPrice(
                              item.priceKobo,
                              productCategoryById[item.productId] ?? null,
                              activeFlashPromo,
                              item.productId
                            );
                            return (
                              <span className="flex items-baseline gap-1.5 tabular-nums">
                                <span className="text-xs font-semibold text-neutral-950">
                                  ₦{((flash.effectiveKobo * item.quantity) / 100).toLocaleString("en-NG")}
                                </span>
                                {flash.hasFlashDiscount && (
                                  <span className="text-[11px] text-neutral-400 line-through">
                                    ₦{((flash.originalKobo * item.quantity) / 100).toLocaleString("en-NG")}
                                  </span>
                                )}
                              </span>
                            );
                          })()}

                          <div className="flex items-center gap-1.5">
                            <div className="flex items-center gap-2 border border-neutral-200 rounded-lg px-1.5 py-0.5 bg-white">
                              <button
                                type="button"
                                onClick={() => updateQuantity(item.id, -1)}
                                aria-label={`Decrease ${item.productName} quantity`}
                                className="w-7 h-7 text-xs font-bold text-neutral-800 hover:text-neutral-950 cursor-pointer"
                              >
                                −
                              </button>
                              <span className="text-xs font-semibold tabular-nums w-4 text-center">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => updateQuantity(item.id, 1)}
                                aria-label={`Increase ${item.productName} quantity`}
                                className="w-7 h-7 text-xs font-bold text-neutral-800 hover:text-neutral-950 cursor-pointer"
                              >
                                +
                              </button>
                            </div>
                            <button
                              type="button"
                              onClick={() => removeItem(item.id)}
                              aria-label={`Remove ${item.productName} from bag`}
                              title="Remove item"
                              className="w-8 h-8 flex items-center justify-center rounded-lg text-neutral-400 hover:text-red-500 hover:bg-red-50 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="sticky bottom-3 z-20 rounded-xl border border-neutral-200 bg-white/95 backdrop-blur-sm p-4 space-y-3 shadow-md shadow-neutral-950/5">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-neutral-600">Subtotal</span>
                  <span className="flex items-baseline gap-1.5 tabular-nums">
                    {flashTotals.hasDiscount && (
                      <span className="text-xs text-neutral-400 line-through">
                        ₦{subtotalNaira}
                      </span>
                    )}
                    <span className="font-bold text-neutral-950">
                      ₦
                      {Math.max(0, Math.round(flashTotals.effectiveKobo / 100)).toLocaleString(
                        "en-NG"
                      )}
                    </span>
                  </span>
                </div>
                {flashTotals.hasDiscount && activeFlashPromo && (
                  <p className="text-[11px] font-semibold text-[#008751]">
                    Flash sale ({activeFlashPromo.label}) applied automatically
                  </p>
                )}
                <p className="text-[11px] text-neutral-500">
                  {coveragePreview || "Delivery & promo codes calculated at checkout."}
                </p>
                <Link
                  href={checkoutHref}
                  style={
                    hasCustomAccent
                      ? { backgroundColor: theme.accentHex, color: theme.accentTextHex }
                      : undefined
                  }
                  className="w-full h-12 rounded-lg bg-neutral-950 hover:bg-neutral-800 text-white text-xs font-bold uppercase tracking-wider flex items-center justify-center transition-colors"
                >
                  Proceed to checkout
                </Link>
              </div>
            </>
          )}
        </main>
      </div>

      <StorefrontFloatingWhatsapp
        whatsappNumber={whatsappNumber}
        phoneNumber={phoneNumber}
        businessName={businessName}
        bottomOffsetClass="bottom-5"
      />

      <FashionFooter
        businessName={businessName}
        storeSlug={storeSlug}
        instagram={instagram}
        tiktok={tiktok}
        twitter={twitter}
        previewTemplate={previewTemplate}
        onOpenPolicy={() => setPolicyOpen(true)}
      />

      <FashionPolicyModal
        isOpen={policyOpen}
        onClose={() => setPolicyOpen(false)}
        businessName={businessName}
        city={city}
        state={state}
        deliverySummary={coveragePreview}
        returnPolicy={returnPolicy}
      />
    </div>
  );
}
