"use client";

import React from "react";
import Link from "next/link";
import { ShoppingBag, Trash2 } from "lucide-react";
import { handleProductImageError } from "@/lib/productImageUrl";
import { StorefrontHeader } from "./StorefrontHeader";
import { StorefrontFooter } from "./StorefrontFooter";
import { StorefrontFloatingWhatsapp } from "../StorefrontFloatingWhatsapp";
import { resolveStorefrontAccent } from "@/lib/storefrontTheme";
import { computeFlashSaleUnitPrice, type PublicFlashPromo } from "@/lib/flashSalePrice";
import { CartProvider, useCart } from "@/context/StorefrontCartContext";

interface StorefrontCartClientProps {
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
  defaultSeedItems?: {
    id: string;
    productId: string;
    productName: string;
    productSlug: string;
    imageUrl: string;
    priceKobo: number;
    variantTitle?: string;
    quantity: number;
    availableStock?: number;
  }[];
}

export function StorefrontCartClient(props: StorefrontCartClientProps) {
  return (
    <CartProvider storeSlug={props.storeSlug}>
      <CartContent {...props} />
    </CartProvider>
  );
}

function CartContent({
  businessName,
  storeSlug,
  logoUrl,
  brandColor,
  city = "Lagos",
  state = "Lagos",
  tagline,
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
}: StorefrontCartClientProps) {
  const { items, totalCount, subtotalNaira, updateQuantity, removeItem, isLoaded } = useCart();
  const theme = resolveStorefrontAccent(brandColor);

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

  const storeUrl = previewTemplate
    ? `/s/${storeSlug}?previewTemplate=${previewTemplate}`
    : `/s/${storeSlug}`;
  const checkoutUrl = previewTemplate
    ? `/s/${storeSlug}/checkout?previewTemplate=${previewTemplate}`
    : `/s/${storeSlug}/checkout`;

  return (
    <div className="min-h-screen bg-white antialiased text-neutral-950 flex flex-col justify-between">
      <div>
        <StorefrontHeader
          businessName={businessName}
          storeSlug={storeSlug}
          city={city}
          state={state}
          logoUrl={logoUrl}
          brandColor={brandColor}
          subtitle={tagline}
          previewTemplate={previewTemplate}
        />

        <main className="max-w-xl mx-auto px-4 pt-4 pb-28">
          <div className="flex items-center justify-between mb-4">
            <Link
              href={storeUrl}
              className="h-11 pr-3 inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-700 hover:text-neutral-950"
            >
              <span>← Keep shopping</span>
            </Link>
            <h1 className="text-base font-bold text-neutral-950">
              Your Bag{isLoaded ? ` (${totalCount})` : ""}
            </h1>
          </div>

          {!isLoaded ? (
            <div className="py-10 rounded-2xl border border-neutral-200 bg-[#FAF9F6] p-6 space-y-2">
              <div className="h-4 w-32 bg-neutral-200/70 rounded animate-pulse" />
              <p className="text-xs text-neutral-600">
                {coveragePreview || "Ask the seller about delivery."}
              </p>
            </div>
          ) : items.length === 0 ? (
            <div className="py-16 px-4 text-center border border-dashed border-neutral-200 rounded-2xl">
              <p className="text-sm font-bold text-neutral-900">Your bag is empty</p>
              <p className="text-xs text-neutral-500 mt-1">
                {coveragePreview || "Ask the seller about delivery."}
              </p>
              <Link
                href={storeUrl}
                style={{ backgroundColor: theme.accentHex, color: theme.accentTextHex }}
                className="mt-4 h-11 px-5 rounded-full inline-flex items-center justify-center text-xs font-semibold"
              >
                Browse products
              </Link>
            </div>
          ) : (
            <>
              <div className="divide-y divide-neutral-100 border-y border-neutral-100">
                {items.map((item) => (
                  <div key={item.id} className="py-3.5 flex items-center gap-3.5">
                    <div className="w-16 aspect-[4/5] rounded-xl overflow-hidden bg-[#F4F4F2] shrink-0 border border-neutral-200/60 flex items-center justify-center">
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
                        <ShoppingBag className="w-5 h-5 text-neutral-400" />
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <h2 className="text-sm font-semibold text-neutral-900 line-clamp-2 leading-snug">
                        {item.productName}
                      </h2>
                      {item.variantTitle && item.variantTitle !== "Standard · Single option" && (
                        <p className="text-xs text-neutral-500 mt-0.5 truncate">
                          {item.variantTitle}
                        </p>
                      )}
                      {(() => {
                        const flash = computeFlashSaleUnitPrice(
                          item.priceKobo,
                          productCategoryById[item.productId] ?? null,
                          activeFlashPromo,
                          item.productId
                        );
                        return (
                          <div className="mt-1 flex flex-wrap items-baseline gap-1.5">
                            <p className="text-sm font-bold text-neutral-950 tabular-nums">
                              ₦{((flash.effectiveKobo * item.quantity) / 100).toLocaleString("en-NG")}
                            </p>
                            {flash.hasFlashDiscount && (
                              <span className="text-xs text-neutral-400 line-through tabular-nums">
                                ₦{((flash.originalKobo * item.quantity) / 100).toLocaleString("en-NG")}
                              </span>
                            )}
                          </div>
                        );
                      })()}
                    </div>

                    {/* 44px Height Stepper + 1-tap remove */}
                    <div className="flex items-center gap-1.5 shrink-0">
                      <div className="flex items-center border border-neutral-200 rounded-xl h-11 bg-white">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.id, -1)}
                          aria-label={`Decrease ${item.productName} quantity`}
                          className="w-10 h-11 flex items-center justify-center text-neutral-600 font-bold cursor-pointer"
                        >
                          −
                        </button>
                        <span className="w-6 text-center text-xs font-bold tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.id, 1)}
                          aria-label={`Increase ${item.productName} quantity`}
                          className="w-10 h-11 flex items-center justify-center text-neutral-600 font-bold cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        aria-label={`Remove ${item.productName} from bag`}
                        title="Remove item"
                        className="w-9 h-11 flex items-center justify-center rounded-xl text-neutral-400 hover:text-red-500 hover:bg-red-50 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-5 rounded-2xl bg-[#FAF9F6] p-4 space-y-2 text-sm">
                <div className="flex justify-between text-neutral-600">
                  <span>Subtotal</span>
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
                  <div className="flex justify-between text-xs text-[#008751] font-semibold">
                    <span>Flash sale ({activeFlashPromo.label})</span>
                    <span>Applied automatically</span>
                  </div>
                )}
                <div className="flex justify-between gap-4 text-xs text-neutral-500">
                  <span className="shrink-0">Delivery</span>
                  <span className="text-right">
                    {coveragePreview || "Ask the seller about delivery."}
                  </span>
                </div>
              </div>

              <div className="sticky bottom-3 z-20 mt-5">
                <Link
                  href={checkoutUrl}
                  style={{ backgroundColor: theme.accentHex, color: theme.accentTextHex }}
                  className="w-full h-13 py-3.5 rounded-2xl text-sm font-bold flex items-center justify-center shadow-lg shadow-neutral-950/10 transition-opacity hover:opacity-95"
                >
                  Continue to checkout →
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

      <StorefrontFooter
        businessName={businessName}
        storeSlug={storeSlug}
        city={city}
        state={state}
        instagram={instagram}
        tiktok={tiktok}
        twitter={twitter}
        returnPolicy={returnPolicy}
      />
    </div>
  );
}
