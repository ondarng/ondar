"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Share2 } from "lucide-react";
import { handleProductImageError } from "@/lib/productImageUrl";
import { ProductShareModal } from "../ProductShareModal";
import { CartProvider, useCart } from "@/context/StorefrontCartContext";
import { computeFlashSaleUnitPrice } from "@/lib/flashSalePrice";
import { resolveStorefrontAccent } from "@/lib/storefrontTheme";
import { getWhatsappChatUrl } from "@/lib/phone";
import { StorefrontFloatingWhatsapp } from "../../StorefrontFloatingWhatsapp";
import { FormattedDescription } from "../FormattedDescription";
import type { ProductDetailProps } from "../StorefrontProductClient";
import {
  FASHION_EDITORIAL_FONT,
  FashionFooter,
  FashionHeader,
  FashionPolicyModal,
  buildFashionHref,
} from "./FashionShell";
import {
  type FashionVariantSelection,
  computeDiscountPct,
  formatSizeLabel,
  getInitialFashionSelection,
  isSizeAvailableForSelection,
  parseFashionVariants,
  resolveFashionVariant,
} from "./fashionVariants";

function getProductInitials(name: string): string {
  const parts = (name || "Item").trim().split(/\s+/);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return (name || "IT").slice(0, 2).toUpperCase();
}

export function FashionStorefrontProduct(props: ProductDetailProps) {
  return (
    <CartProvider storeSlug={props.storeSlug}>
      <FashionProductInner {...props} />
    </CartProvider>
  );
}

function FashionProductInner({
  businessName,
  storeSlug,
  logoUrl,
  brandColor,
  city = "Lagos",
  state = "Lagos",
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
  const theme = resolveStorefrontAccent(brandColor);
  const hasCustomAccent = Boolean(brandColor && brandColor.trim());

  const [policyOpen, setPolicyOpen] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [manualGalleryPick, setManualGalleryPick] = useState(false);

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

  const rawRemaining = selectedVariant
    ? Math.max(0, selectedVariant.stockOnHand - selectedVariant.stockReserved)
    : Math.max(0, product.stockOnHand - product.stockReserved);

  const isSoldOut =
    !product.isPreorder &&
    (product.isOutOfStockManual || (product.trackStock && rawRemaining <= 0));
  const stockRemaining = isSoldOut ? 0 : product.trackStock ? rawRemaining : 99;

  const unitPriceKobo = selectedVariant?.priceKobo
    ? Number(selectedVariant.priceKobo)
    : Number(product.priceKobo || 0);
  const flashPrice = computeFlashSaleUnitPrice(
    unitPriceKobo,
    product.category,
    activeFlashPromo,
    product.id
  );
  const nairaPrice = Math.max(0, Math.round(flashPrice.effectiveKobo / 100)).toLocaleString("en-NG");
  const originalNairaPrice = Math.max(0, Math.round(flashPrice.originalKobo / 100)).toLocaleString("en-NG");

  const imagesList = useMemo(() => {
    const urls = (product.images || []).map((img) => img.url).filter(Boolean);
    return urls;
  }, [product.images]);

  const variantImage = selectedVariant?.imageUrl?.trim() || null;
  const currentImage =
    (!manualGalleryPick && variantImage) ||
    imagesList[activeImageIndex] ||
    imagesList[0] ||
    variantImage ||
    "/sample-product.png";
  const hasRealImages = Boolean(variantImage || imagesList.length > 0);

  const variantLabel = useMemo(() => {
    if (!matched) return undefined;
    const parts = [
      matched.color,
      matched.size,
      ...Object.values(matched.other),
    ].filter(Boolean);
    return parts.join(" / ") || matched.raw.title;
  }, [matched]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((curr) => (curr === msg ? null : curr));
    }, 1800);
  };

  const handleAddToBag = () => {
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
    showToast(`Added ${product.name}${variantLabel ? ` (${variantLabel})` : ""} to bag`);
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

    const qp = new URLSearchParams();
    qp.set("buy", product.id);
    qp.set("qty", "1");
    if (selectedVariant) {
      qp.set("variant", selectedVariant.id);
    }
    if (previewTemplate) {
      qp.set("previewTemplate", previewTemplate);
    }
    router.push(`/s/${storeSlug}/checkout?${qp.toString()}`);
  };

  const storeHref = buildFashionHref(`/s/${storeSlug}`, previewTemplate);
  const categoryLabel =
    product.category && product.category.trim().toLowerCase() !== "general"
      ? product.category
      : "Collection";

  const preorderWaUrl = getWhatsappChatUrl(
    whatsappNumber || phoneNumber,
    `Hello ${businessName}, I would like to pre-order ${product.name}${
      variantLabel ? ` (${variantLabel})` : ""
    } (₦${nairaPrice}).`
  );

  return (
    <div className="min-h-screen bg-[#FDFCFB] text-neutral-950 antialiased flex flex-col justify-between">
      <div>
        <FashionHeader
          businessName={businessName}
          storeSlug={storeSlug}
          previewTemplate={previewTemplate}
          brandColor={hasCustomAccent ? theme.accentHex : undefined}
        />

        <main className="max-w-4xl mx-auto px-4 sm:px-6 pt-3 pb-16 sm:py-6 sm:grid sm:grid-cols-2 sm:gap-8 space-y-5 sm:space-y-0">
          {/* Left: Back link + 3:4 Portrait Image */}
          <div>
            <div className="flex items-center justify-between">
              <Link
                href={storeHref}
                className="h-11 inline-flex items-center text-xs font-semibold text-neutral-600 hover:text-neutral-950"
              >
                ← Back to collection
              </Link>

              <button
                type="button"
                onClick={() => setIsShareModalOpen(true)}
                className="h-9 px-3.5 rounded-full border border-neutral-200 bg-white hover:bg-neutral-50 text-xs font-semibold text-neutral-800 inline-flex items-center gap-1.5 cursor-pointer"
                aria-label="Share product"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Share</span>
              </button>
            </div>

            <div className="aspect-[3/4] rounded-lg overflow-hidden bg-neutral-100">
              {hasRealImages ? (
                <img
                  src={currentImage}
                  alt={product.name}
                  decoding="async"
                  onError={handleProductImageError}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-[#EFECE6] flex flex-col items-center justify-center text-neutral-500">
                  <span style={FASHION_EDITORIAL_FONT} className="text-2xl tracking-widest">
                    {getProductInitials(product.name)}
                  </span>
                  <span className="text-xs text-neutral-400 mt-1">{businessName}</span>
                </div>
              )}
            </div>

            {imagesList.length > 1 && (
              <div className="flex items-center gap-2 mt-3 overflow-x-auto no-scrollbar pb-1">
                {imagesList.map((url, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setActiveImageIndex(idx);
                      setManualGalleryPick(true);
                    }}
                    className={`w-14 aspect-[3/4] rounded-md overflow-hidden border transition-opacity shrink-0 cursor-pointer ${
                      (manualGalleryPick || !variantImage) && activeImageIndex === idx
                        ? "border-neutral-950 opacity-100"
                        : "border-neutral-200 opacity-65 hover:opacity-100"
                    }`}
                  >
                    <img
                      src={url}
                      alt={`${product.name} ${idx + 1}`}
                      decoding="async"
                      onError={handleProductImageError}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right: Editorial Details, Color Dots, Size Grid, CTAs */}
          <div className="space-y-5 sm:pt-11">
            <div>
              <div className="text-xs uppercase tracking-widest text-neutral-500">
                {categoryLabel}
              </div>
              <h1
                style={FASHION_EDITORIAL_FONT}
                className="text-2xl text-neutral-950 mt-1 leading-snug"
              >
                {product.name}
              </h1>
              <div className="flex items-center gap-3 mt-2">
                <p className="text-lg font-semibold text-neutral-950 tabular-nums">
                  ₦{nairaPrice}
                </p>
                {flashPrice.hasFlashDiscount && (
                  <>
                    <span className="text-sm text-neutral-400 line-through tabular-nums">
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
                  <span className="px-2 py-0.5 rounded bg-neutral-100 text-neutral-800 text-[10px] font-bold uppercase tracking-wider">
                    Pre-order
                  </span>
                ) : isSoldOut ? (
                  <span className="px-2 py-0.5 rounded bg-neutral-200 text-neutral-700 text-[10px] font-bold uppercase tracking-wider">
                    Sold out
                  </span>
                ) : product.trackStock &&
                  rawRemaining <= (product.lowStockThreshold ?? 4) ? (
                  <span className="text-[11px] font-semibold text-amber-800">
                    Only {rawRemaining} left
                  </span>
                ) : null}
              </div>
            </div>

            {/* Color Swatches */}
            {parsed.colors.length > 0 && (
              <div>
                <div className="text-xs uppercase tracking-widest text-neutral-500 mb-2.5">
                  Color ·{" "}
                  <span className="text-neutral-950 font-semibold">
                    {selection.color}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  {parsed.colors.map((c) => {
                    const isActive = selection.color === c.label;
                    return (
                      <button
                        key={c.label}
                        type="button"
                        onClick={() =>
                          updateSelection(
                            (prev) => ({ ...prev, color: c.label }),
                            "color"
                          )
                        }
                        aria-label={`Select ${c.label}`}
                        title={c.label}
                        style={{ backgroundColor: c.swatchHex }}
                        className={`w-7 h-7 rounded-full cursor-pointer transition-transform ${
                          isActive
                            ? "ring-2 ring-neutral-950 ring-offset-2 ring-offset-[#FDFCFB]"
                            : "border border-black/20 hover:scale-105"
                        }`}
                      />
                    );
                  })}
                </div>
              </div>
            )}

            {/* Size Selector */}
            {parsed.sizes.length > 0 && (
              <div>
                <div className="text-xs uppercase tracking-widest text-neutral-500 mb-2">
                  Size ·{" "}
                  <span className="text-neutral-950 font-semibold">
                    {formatSizeLabel(selection.size)}
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {parsed.sizes.map((sz) => {
                    const isActive = selection.size === sz;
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
                          isActive && hasCustomAccent
                            ? {
                                backgroundColor: theme.accentHex,
                                color: theme.accentTextHex,
                                borderColor: theme.accentHex,
                              }
                            : undefined
                        }
                        className={`h-11 rounded-lg border text-xs font-bold cursor-pointer transition-colors ${
                          isActive
                            ? "bg-neutral-950 text-white border-neutral-950"
                            : available
                            ? "bg-white text-neutral-800 border-neutral-300 hover:border-neutral-950"
                            : "bg-neutral-100 text-neutral-400 border-neutral-200 line-through"
                        }`}
                      >
                        {formatSizeLabel(sz)}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Custom Option Groups */}
            {parsed.otherGroups.map((group) => (
              <div key={group.key}>
                <div className="text-xs uppercase tracking-widest text-neutral-500 mb-2">
                  {group.key} ·{" "}
                  <span className="text-neutral-950 font-semibold">
                    {selection.other[group.key]}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {group.values.map((val) => {
                    const isActive = selection.other[group.key] === val;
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
                          isActive && hasCustomAccent
                            ? {
                                backgroundColor: theme.accentHex,
                                color: theme.accentTextHex,
                                borderColor: theme.accentHex,
                              }
                            : undefined
                        }
                        className={`h-10 px-3.5 rounded-lg border text-xs font-bold cursor-pointer transition-colors ${
                          isActive
                            ? "bg-neutral-950 text-white border-neutral-950"
                            : "bg-white text-neutral-800 border-neutral-300 hover:border-neutral-950"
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
                className="text-xs text-neutral-600 leading-relaxed space-y-2"
              />
            )}

            {product.isPreorder && product.preorderNote && (
              <p className="text-xs text-neutral-700 bg-[#F7F4EF] border border-neutral-200 rounded-lg p-3">
                {product.preorderNote}
              </p>
            )}

            {product.isPreorder ? (
              <div className="pt-2">
                <a
                  href={preorderWaUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={
                    hasCustomAccent
                      ? { backgroundColor: theme.accentHex, color: theme.accentTextHex }
                      : undefined
                  }
                  className="w-full h-12 rounded-lg bg-neutral-950 text-white text-xs font-bold uppercase tracking-wider flex items-center justify-center"
                >
                  Pre-order via WhatsApp
                </a>
              </div>
            ) : isSoldOut ? (
              <div className="pt-2">
                <button
                  type="button"
                  disabled
                  className="w-full h-12 rounded-lg bg-neutral-200 text-neutral-500 text-xs font-bold uppercase tracking-wider cursor-not-allowed"
                >
                  Sold out
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={handleAddToBag}
                  style={
                    hasCustomAccent
                      ? { borderColor: theme.accentHex, color: theme.accentHex }
                      : undefined
                  }
                  className="h-12 rounded-lg border border-neutral-950 bg-white hover:bg-neutral-50 text-neutral-950 text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors"
                >
                  Add to bag
                </button>
                <button
                  type="button"
                  onClick={handleBuyNow}
                  style={
                    hasCustomAccent
                      ? { backgroundColor: theme.accentHex, color: theme.accentTextHex }
                      : undefined
                  }
                  className="h-12 rounded-lg bg-neutral-950 hover:bg-neutral-800 text-white text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors"
                >
                  Buy now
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
        returnPolicy={returnPolicy}
      />

      {toastMsg && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 px-4 py-2.5 rounded-full bg-neutral-900 text-white text-xs font-semibold shadow-lg max-w-[calc(100vw-2rem)]">
          <span className="truncate">{toastMsg}</span>
          <Link
            href={buildFashionHref(`/s/${storeSlug}/cart`, previewTemplate)}
            className="shrink-0 underline underline-offset-2 text-amber-300 hover:text-amber-200 font-bold"
          >
            View bag
          </Link>
        </div>
      )}

      <ProductShareModal
        isOpen={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
        product={{
          name: product.name,
          slug: product.slug,
          priceKobo: String(flashPrice.effectiveKobo),
          compareAtPriceKobo: flashPrice.hasFlashDiscount
            ? String(flashPrice.originalKobo)
            : null,
          imageUrl: currentImage,
          category: product.category,
        }}
        businessName={businessName}
        storeSlug={storeSlug}
        variant="fashion-editorial"
        logoUrl={logoUrl}
      />
    </div>
  );
}
