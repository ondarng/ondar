"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Clock, Share2 } from "lucide-react";
import { handleProductImageError } from "@/lib/productImageUrl";
import { getCloudinaryThumbUrl } from "@/lib/cloudinaryUrl";
import { StorefrontPdpGallery } from "./StorefrontPdpGallery";
import { CONFIG } from "@/lib/config";
import { resolveStorefrontAccent } from "@/lib/storefrontTheme";
import { computeFlashSaleUnitPrice, type PublicFlashPromo } from "@/lib/flashSalePrice";
import { StorefrontHeader } from "./StorefrontHeader";
import { StorefrontFooter } from "./StorefrontFooter";
import { StorefrontFloatingWhatsapp } from "../StorefrontFloatingWhatsapp";
import { FormattedDescription } from "./FormattedDescription";
import { CartProvider, useCart } from "@/context/StorefrontCartContext";
import { ProductShareModal } from "./ProductShareModal";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";
import {
  type FashionVariantSelection,
  computeDiscountPct,
  formatSizeLabel,
  getInitialFashionSelection,
  isSizeAvailableForSelection,
  parseFashionVariants,
  resolveFashionVariant,
} from "./fashion/fashionVariants";

export interface ProductDetailProps {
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
  activeFlashPromo?: PublicFlashPromo | null;
  previewTemplate?: string;
  product: {
    id: string;
    name: string;
    slug: string;
    priceKobo: string;
    category: string | null;
    description: string | null;
    stockOnHand: number;
    stockReserved: number;
    trackStock: boolean;
    isOutOfStockManual: boolean;
    isPreorder?: boolean;
    preorderNote?: string | null;
    lowStockThreshold: number | null;
    images: { url: string }[];
    variants: {
      id: string;
      title: string;
      priceKobo: string | null;
      stockOnHand: number;
      stockReserved: number;
      imageUrl?: string | null;
      options: any;
    }[];
  };
}

function getProductInitials(name: string): string {
  const parts = (name || "Item").trim().split(/\s+/);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return (name || "IT").slice(0, 2).toUpperCase();
}

export function StorefrontProductClient(props: ProductDetailProps) {
  return (
    <CartProvider storeSlug={props.storeSlug}>
      <ProductContent {...props} />
    </CartProvider>
  );
}

function ProductContent({
  businessName,
  storeSlug,
  logoUrl,
  brandColor,
  city = "Lagos",
  state,
  tagline,
  whatsappNumber,
  phoneNumber,
  instagram,
  tiktok,
  twitter,
  returnPolicy,
  activeFlashPromo = null,
  previewTemplate,
  product,
}: ProductDetailProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { addItem } = useCart();
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const theme = resolveStorefrontAccent(brandColor);

  const storeUrl = previewTemplate
    ? `/s/${storeSlug}?previewTemplate=${previewTemplate}`
    : `/s/${storeSlug}`;

  // Images
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [manualGalleryPick, setManualGalleryPick] = useState(false);
  const imagesList = useMemo(
    () => (product.images || []).map((img) => img.url).filter(Boolean),
    [product.images]
  );

  // Grouped Variants (Color, Size, Custom Options)
  const parsed = useMemo(
    () => parseFashionVariants(product.variants, product.trackStock),
    [product.variants, product.trackStock]
  );
  const urlVariantId = searchParams.get("variant");

  const [selection, setSelection] = useState<FashionVariantSelection>(() => {
    if (urlVariantId && parsed.hasVariants) {
      const fromUrl = parsed.normalizedVariants.find((v) => v.raw.id === urlVariantId);
      if (fromUrl) {
        return {
          color: fromUrl.color,
          size: fromUrl.size,
          other: { ...fromUrl.other },
        };
      }
    }
    return getInitialFashionSelection(parsed);
  });

  const matched = useMemo(
    () => resolveFashionVariant(parsed, selection),
    [parsed, selection]
  );
  const selectedVariant = matched?.raw || null;

  const updateSelection = (
    updater: (prev: FashionVariantSelection) => FashionVariantSelection,
    preferField: "color" | "size" | string
  ) => {
    const desired = updater(selection);
    const nextMatch = resolveFashionVariant(parsed, desired, preferField);
    setManualGalleryPick(false);
    if (nextMatch) {
      setSelection({
        color: nextMatch.color,
        size: nextMatch.size,
        other: { ...nextMatch.other },
      });
    } else {
      setSelection(desired);
    }
  };

  const variantImage = selectedVariant?.imageUrl?.trim() || null;
  const currentImage =
    (!manualGalleryPick && variantImage) ||
    imagesList[activeImageIndex] ||
    imagesList[0] ||
    variantImage ||
    "/sample-product.png";
  const hasRealImages = Boolean(variantImage || imagesList.length > 0);

  // Stock calculation
  const rawRemaining = selectedVariant
    ? Math.max(0, selectedVariant.stockOnHand - selectedVariant.stockReserved)
    : Math.max(0, product.stockOnHand - product.stockReserved);

  const isSoldOut =
    !product.isPreorder &&
    (product.isOutOfStockManual || (product.trackStock && rawRemaining <= 0));
  const stockRemaining = isSoldOut ? 0 : product.trackStock ? rawRemaining : 99;

  // Price calculation (keep unitPriceKobo as original catalog price for Cart/Order; compute flash display)
  const unitPriceKobo = selectedVariant?.priceKobo
    ? Number(selectedVariant.priceKobo)
    : Number(product.priceKobo);
  const flashPrice = computeFlashSaleUnitPrice(
    unitPriceKobo,
    product.category,
    activeFlashPromo,
    product.id
  );
  const nairaPrice = (flashPrice.effectiveKobo / 100).toLocaleString("en-NG");
  const originalNairaPrice = (flashPrice.originalKobo / 100).toLocaleString("en-NG");

  const variantLabel = useMemo(() => {
    if (!matched) return undefined;
    const parts = [
      matched.color,
      matched.size,
      ...Object.values(matched.other),
    ].filter(Boolean);
    return parts.join(" / ") || matched.raw.title;
  }, [matched]);

  const [customerPreorderName, setCustomerPreorderName] = useState("");

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((curr) => (curr === msg ? null : curr));
    }, 1800);
  };

  const handleAddToCart = () => {
    if (isSoldOut) return;

    addItem(
      {
        id: selectedVariant ? `${product.id}-${selectedVariant.id}` : product.id,
        productId: product.id,
        variantId: selectedVariant?.id,
        productName: product.name,
        productSlug: product.slug,
        imageUrl: currentImage,
        priceKobo: unitPriceKobo,
        variantTitle: variantLabel,
        availableStock: stockRemaining,
      },
      1
    );

    showToast("Added to bag");
  };

  const handleBuyNow = () => {
    if (isSoldOut) return;

    addItem(
      {
        id: selectedVariant ? `${product.id}-${selectedVariant.id}` : product.id,
        productId: product.id,
        variantId: selectedVariant?.id,
        productName: product.name,
        productSlug: product.slug,
        imageUrl: currentImage,
        priceKobo: unitPriceKobo,
        variantTitle: variantLabel,
        availableStock: stockRemaining,
      },
      1
    );

    const queryParams = new URLSearchParams();
    queryParams.set("buy", product.id);
    queryParams.set("qty", "1");
    if (selectedVariant) {
      queryParams.set("variant", selectedVariant.id);
    }
    if (previewTemplate) {
      queryParams.set("previewTemplate", previewTemplate);
    }
    router.push(`/s/${storeSlug}/checkout?${queryParams.toString()}`);
  };

  const showCategory =
    product.category && product.category.trim().toLowerCase() !== "general";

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

        <main className="w-full max-w-4xl mx-auto pb-24 md:p-6 md:grid md:grid-cols-2 md:gap-8 items-start">
          {/* Left: Top Sub-bar + 4:5 Hero Image + Thumbnails */}
          <div>
            <div className="px-4 py-2 md:px-0 md:py-0 md:mb-3 flex items-center justify-between">
              <Link
                href={storeUrl}
                className="h-11 pr-4 inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-700 hover:text-neutral-950"
              >
                <span>← Back to shop</span>
              </Link>

              <button
                type="button"
                onClick={() => setIsShareModalOpen(true)}
                className="h-11 px-3.5 rounded-full border border-neutral-200 bg-white hover:bg-neutral-50 text-xs font-semibold text-neutral-700 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Share</span>
              </button>
            </div>

            <div className="mx-4 md:mx-0 aspect-[4/5] rounded-2xl overflow-hidden bg-[#F4F4F2] border border-neutral-200/60">
              {hasRealImages ? (
                !variantImage && !manualGalleryPick ? (
                  <StorefrontPdpGallery
                    images={imagesList}
                    alt={product.name}
                    activeIndex={activeImageIndex}
                    onSelectIndex={(idx) => setActiveImageIndex(idx)}
                    onImageError={handleProductImageError}
                  />
                ) : (
                  <img
                    src={getCloudinaryThumbUrl(currentImage, 1200)}
                    alt={product.name}
                    width={400}
                    height={500}
                    decoding="async"
                    onError={handleProductImageError}
                    className="w-full h-full object-cover"
                  />
                )
              ) : (
                <div className="w-full h-full bg-[#F4F4F2] flex flex-col items-center justify-center text-neutral-400">
                  <span className="text-lg font-bold tracking-tight text-neutral-500">
                    {getProductInitials(product.name)}
                  </span>
                  <span className="text-xs text-neutral-400 mt-1">{businessName}</span>
                </div>
              )}
            </div>

            {imagesList.length > 1 && (
              <div className="px-4 md:px-0 flex items-center gap-2 mt-3 overflow-x-auto pb-1 no-scrollbar">
                {imagesList.map((url, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setActiveImageIndex(idx);
                      setManualGalleryPick(true);
                    }}
                    style={
                      (manualGalleryPick || !variantImage) && activeImageIndex === idx
                        ? { borderColor: theme.accentHex }
                        : undefined
                    }
                    className={`w-14 h-16 rounded-xl bg-[#F4F4F2] overflow-hidden border-2 transition-opacity cursor-pointer shrink-0 ${
                      (manualGalleryPick || !variantImage) && activeImageIndex === idx
                        ? "opacity-100"
                        : "border-neutral-200 opacity-65 hover:opacity-100"
                    }`}
                  >
                    <img
                      src={getCloudinaryThumbUrl(url, 200)}
                      alt={`${product.name} ${idx + 1}`}
                      width={56}
                      height={64}
                      decoding="async"
                      onError={handleProductImageError}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right: Product Info, Grouped Variants, Delivery & Reservation Card, Inline Action Split */}
          <div className="px-4 pt-4 md:px-0 md:pt-12 space-y-5">
            <div>
              {showCategory ? (
                <span className="text-xs font-semibold text-neutral-500 block mb-1">
                  {product.category}
                </span>
              ) : null}
              <h1 className="text-xl font-bold text-neutral-950 leading-snug">
                {product.name}
              </h1>
              <div className="mt-2 flex flex-wrap items-center gap-3">
                <span className="text-xl font-extrabold text-neutral-950 tabular-nums">
                  ₦{nairaPrice}
                </span>
                {flashPrice.hasFlashDiscount && (
                  <>
                    <span className="text-sm font-semibold text-neutral-400 line-through tabular-nums">
                      ₦{originalNairaPrice}
                    </span>
                    {computeDiscountPct(flashPrice.originalKobo, flashPrice.effectiveKobo) >= 1 && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-[#008751] text-[11px] font-bold">
                        -{computeDiscountPct(flashPrice.originalKobo, flashPrice.effectiveKobo)}% OFF
                      </span>
                    )}
                  </>
                )}
                {product.isPreorder ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold">
                    <Clock className="w-3.5 h-3.5" />
                    <span>Pre-order</span>
                  </span>
                ) : isSoldOut ? (
                  <span className="px-2.5 py-0.5 rounded-full bg-neutral-100 text-neutral-500 text-xs font-semibold">
                    Sold out
                  </span>
                ) : (
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 text-xs font-semibold">
                    {product.trackStock && rawRemaining <= (product.lowStockThreshold ?? 3)
                      ? `Only ${rawRemaining} left`
                      : "In stock"}
                  </span>
                )}
              </div>
            </div>

            {product.isPreorder && product.preorderNote && (
              <div className="p-3.5 bg-indigo-50/70 border border-indigo-100 rounded-xl text-xs text-indigo-900 leading-relaxed font-medium">
                {product.preorderNote}
              </div>
            )}

            {/* Color Swatches */}
            {parsed.colors.length > 0 && (
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold uppercase tracking-wide text-neutral-500">
                    Color
                  </span>
                  <span className="text-xs font-semibold text-neutral-900">
                    {selection.color}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  {parsed.colors.map((c) => {
                    const isSelected = selection.color === c.label;
                    return (
                      <button
                        key={c.label}
                        type="button"
                        onClick={() =>
                          updateSelection((prev) => ({ ...prev, color: c.label }), "color")
                        }
                        style={
                          isSelected
                            ? {
                                backgroundColor: theme.accentHex,
                                color: theme.accentTextHex,
                                borderColor: theme.accentHex,
                              }
                            : undefined
                        }
                        className={`h-11 px-3.5 rounded-xl border text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer ${
                          isSelected
                            ? ""
                            : "bg-white border-neutral-200 text-neutral-800 hover:bg-neutral-50"
                        }`}
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-black/15 shrink-0"
                          style={{ backgroundColor: c.swatchHex }}
                        />
                        <span>{c.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Size Selector */}
            {parsed.sizes.length > 0 && (
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold uppercase tracking-wide text-neutral-500">
                    Select size
                  </span>
                  <span className="text-xs font-semibold text-neutral-900">
                    {formatSizeLabel(selection.size)}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {parsed.sizes.map((sz) => {
                    const isSelected = selection.size === sz;
                    const available =
                      !product.trackStock ||
                      product.isPreorder ||
                      isSizeAvailableForSelection(parsed, selection, sz);
                    return (
                      <button
                        key={sz}
                        type="button"
                        onClick={() =>
                          updateSelection((prev) => ({ ...prev, size: sz }), "size")
                        }
                        style={
                          isSelected
                            ? {
                                backgroundColor: theme.accentHex,
                                color: theme.accentTextHex,
                                borderColor: theme.accentHex,
                              }
                            : undefined
                        }
                        className={`min-w-[52px] h-11 px-4 rounded-xl border text-sm font-semibold transition-colors cursor-pointer ${
                          isSelected
                            ? ""
                            : available
                            ? "bg-white border-neutral-200 text-neutral-800 hover:bg-neutral-50"
                            : "bg-neutral-100 border-neutral-200 text-neutral-400 line-through"
                        }`}
                      >
                        {formatSizeLabel(sz)}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Any Custom Option Groups */}
            {parsed.otherGroups.map((group) => (
              <div key={group.key}>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold uppercase tracking-wide text-neutral-500">
                    {group.key}
                  </span>
                  <span className="text-xs font-semibold text-neutral-900">
                    {selection.other[group.key]}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {group.values.map((val) => {
                    const isSelected = selection.other[group.key] === val;
                    return (
                      <button
                        key={val}
                        type="button"
                        onClick={() =>
                          updateSelection(
                            (prev) => ({
                              ...prev,
                              other: { ...prev.other, [group.key]: val },
                            }),
                            group.key
                          )
                        }
                        style={
                          isSelected
                            ? {
                                backgroundColor: theme.accentHex,
                                color: theme.accentTextHex,
                                borderColor: theme.accentHex,
                              }
                            : undefined
                        }
                        className={`min-w-[52px] h-11 px-4 rounded-xl border text-sm font-semibold transition-colors cursor-pointer ${
                          isSelected
                            ? ""
                            : "bg-white border-neutral-200 text-neutral-800 hover:bg-neutral-50"
                        }`}
                      >
                        {val}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}

            {product.description && (
              <FormattedDescription
                text={product.description}
                className="text-sm text-neutral-600 leading-relaxed space-y-2"
              />
            )}

            {/* Delivery & Hold Info Card */}
            <div className="rounded-2xl bg-[#FAF9F6] border border-neutral-200/80 p-3.5 space-y-1.5 text-xs text-neutral-600">
              <div className="font-semibold text-neutral-900">Delivery &amp; reservation</div>
              <div>· Delivery in {city || "your area"} &amp; nationwide, or store pickup</div>
              <div>· Pay directly to {businessName} by bank transfer</div>
              <div>
                · Stock is reserved for {CONFIG.HOLD_HOURS} hours while you complete your transfer
              </div>
            </div>

            {/* Action Buttons (48px height, clean 2-button split) */}
            {product.isPreorder ? (
              <div className="space-y-2.5 pt-2">
                <input
                  type="text"
                  value={customerPreorderName}
                  onChange={(e) => setCustomerPreorderName(e.target.value)}
                  placeholder="Your name (optional)"
                  className="w-full h-11 px-3.5 rounded-xl border border-neutral-300 bg-white text-sm text-neutral-950 placeholder:text-neutral-400 focus:outline-none focus:border-neutral-900"
                />
                {whatsappNumber || phoneNumber ? (
                  <a
                    href={`https://wa.me/${(whatsappNumber || phoneNumber || "").replace(/\D/g, "")}?text=${encodeURIComponent(
                      `Hello ${businessName}, I would like to pre-order "${product.name}"${
                        variantLabel ? ` (${variantLabel})` : ""
                      } (₦${nairaPrice})${
                        customerPreorderName.trim() ? " - My name is " + customerPreorderName.trim() : ""
                      }.`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full h-12 bg-[#25D366] hover:bg-[#1ebe5d] text-white font-bold rounded-xl text-sm flex items-center justify-center gap-2"
                  >
                    <WhatsAppIcon className="w-4 h-4 text-white" />
                    <span>Pre-order on WhatsApp</span>
                  </a>
                ) : (
                  <div className="w-full h-12 bg-neutral-100 text-neutral-700 font-bold rounded-xl text-sm flex items-center justify-center">
                    Pre-order Only
                  </div>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={handleAddToCart}
                  disabled={isSoldOut}
                  className="h-12 rounded-xl border border-neutral-300 bg-white hover:bg-neutral-50 disabled:opacity-40 text-neutral-900 text-sm font-bold cursor-pointer"
                >
                  Add to bag
                </button>
                <button
                  type="button"
                  onClick={handleBuyNow}
                  disabled={isSoldOut}
                  style={
                    !isSoldOut
                      ? { backgroundColor: theme.accentHex, color: theme.accentTextHex }
                      : undefined
                  }
                  className="h-12 rounded-xl disabled:bg-neutral-300 disabled:text-neutral-500 disabled:opacity-40 text-sm font-bold cursor-pointer"
                >
                  {isSoldOut ? "Sold out" : "Buy now"}
                </button>
              </div>
            )}
          </div>
        </main>
      </div>

      <StorefrontFloatingWhatsapp
        whatsappNumber={whatsappNumber}
        phoneNumber={phoneNumber}
        businessName={businessName}
        bottomOffsetClass="bottom-5"
      />

      {toastMsg && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 px-4 py-2.5 rounded-full bg-neutral-900 text-white text-xs font-semibold shadow-lg max-w-[calc(100vw-2rem)]">
          <span className="truncate">{toastMsg}</span>
          <Link
            href={
              previewTemplate
                ? `/s/${storeSlug}/cart?previewTemplate=${encodeURIComponent(previewTemplate)}`
                : `/s/${storeSlug}/cart`
            }
            className="shrink-0 underline underline-offset-2 text-amber-300 hover:text-amber-200 font-bold"
          >
            View bag
          </Link>
        </div>
      )}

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

      <ProductShareModal
        isOpen={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
        product={{
          name: product.name,
          slug: product.slug,
          priceKobo: String(unitPriceKobo),
          imageUrl: currentImage,
          category: product.category,
        }}
        businessName={businessName}
        storeSlug={storeSlug}
        variant="base"
        brandColor={brandColor}
        logoUrl={logoUrl}
      />
    </div>
  );
}
