"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Share2 } from "lucide-react";
import { handleProductImageError } from "@/lib/productImageUrl";
import { ProductShareModal } from "../ProductShareModal";
import { CartProvider, useCart } from "@/context/StorefrontCartContext";
import { generateShopperDeliverySummary } from "@/lib/shipping";
import { computeFlashSaleUnitPrice, type PublicFlashPromo } from "@/lib/flashSalePrice";
import { resolveStorefrontAccent } from "@/lib/storefrontTheme";
import { getWhatsappChatUrl } from "@/lib/phone";
import { StorefrontFloatingWhatsapp } from "../../StorefrontFloatingWhatsapp";
import { StorefrontPromoBanner } from "../../StorefrontPromoBanner";
import { StorefrontReviewsSection } from "../../StorefrontReviewsSection";
import { StorefrontHeroBanner } from "../../StorefrontHeroBanner";
import type {
  CatalogProduct,
  StorefrontCatalogClientProps,
} from "../StorefrontCatalogClient";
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
  parseFashionVariants,
  resolveFashionVariant,
} from "./fashionVariants";

function formatKoboToNaira(koboStrOrNum: string | number): string {
  const num = Number(koboStrOrNum || 0);
  if (!Number.isFinite(num)) return "0";
  return Math.max(0, Math.round(num / 100)).toLocaleString("en-NG");
}

function getProductInitials(name: string): string {
  const parts = (name || "Item").trim().split(/\s+/);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return (name || "IT").slice(0, 2).toUpperCase();
}

function isProductCompletelyOutOfStock(p: CatalogProduct): boolean {
  if (p.isPreorder) return false;
  if (p.isOutOfStockManual) return true;
  if (!p.trackStock) return false;
  if (p.variants && p.variants.length > 0) {
    return p.variants.every((v) => v.stockOnHand - v.stockReserved <= 0);
  }
  return p.stockOnHand - p.stockReserved <= 0;
}

export function FashionStorefrontCatalog(
  props: StorefrontCatalogClientProps & { initialSearchOpen?: boolean }
) {
  return (
    <CartProvider storeSlug={props.storeSlug}>
      <FashionCatalogInner {...props} />
    </CartProvider>
  );
}

function FashionCatalogInner({
  businessName,
  storeSlug,
  logoUrl,
  description,
  announcementText,
  showOpenStatus = false,
  dispatchNote = null,
  bannerImageUrl,
  bannerImages = [],
  bannerOverlayEnabled = true,
  bannerMotionStyle = "none",
  bannerTitle = null,
  bannerSubtitle = null,
  brandColor,
  city = "Lagos",
  state = "Lagos",
  whatsappNumber,
  phoneNumber,
  instagram,
  tiktok,
  twitter,
  returnPolicy,
  deliveryCoverage,
  deliveryEnabled = true,
  pickupEnabled = false,
  showReviews = true,
  shippingRates = [],
  products,
  activeFlashPromo = null,
  previewTemplate,
  initialSearchOpen = false,
}: StorefrontCatalogClientProps & { initialSearchOpen?: boolean }) {
  const { addItem } = useCart();
  const theme = resolveStorefrontAccent(brandColor);
  const hasCustomAccent = Boolean(brandColor && brandColor.trim());

  const [searchOpen, setSearchOpen] = useState(initialSearchOpen);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [policyOpen, setPolicyOpen] = useState(false);
  const [shareProduct, setShareProduct] = useState<CatalogProduct | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Per-product inline card variant selections (color dot + size pill)
  const [cardSelections, setCardSelections] = useState<
    Record<string, FashionVariantSelection>
  >({});

  const parsedByProductId = useMemo(() => {
    const map = new Map<string, ReturnType<typeof parseFashionVariants>>();
    for (const p of products) {
      map.set(p.id, parseFashionVariants(p.variants, p.trackStock));
    }
    return map;
  }, [products]);

  const getSelectionForProduct = (p: CatalogProduct): FashionVariantSelection => {
    if (cardSelections[p.id]) return cardSelections[p.id];
    const parsed = parsedByProductId.get(p.id)!;
    return getInitialFashionSelection(parsed);
  };

  const updateCardSelection = (
    p: CatalogProduct,
    updater: (prev: FashionVariantSelection) => FashionVariantSelection,
    preferField: "color" | "size" | string
  ) => {
    const parsed = parsedByProductId.get(p.id)!;
    const current = getSelectionForProduct(p);
    const desired = updater(current);
    const resolved = resolveFashionVariant(parsed, desired, preferField);
    setCardSelections((prev) => ({
      ...prev,
      [p.id]: resolved
        ? {
            color: resolved.color,
            size: resolved.size,
            other: { ...resolved.other },
          }
        : desired,
    }));
  };

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const p of products) {
      const cat = p.category?.trim();
      if (cat && cat.toLowerCase() !== "general") {
        set.add(cat);
      }
    }
    return ["All", ...Array.from(set)];
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      const catMatch =
        selectedCategory === "All" ||
        (p.category || "").trim().toLowerCase() === selectedCategory.toLowerCase();
      const qMatch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.description || "").toLowerCase().includes(q) ||
        (p.category || "").toLowerCase().includes(q);
      return catMatch && qMatch;
    });
  }, [products, selectedCategory, searchQuery]);

  const resolvedBannerImage = useMemo(() => {
    if (bannerImageUrl && bannerImageUrl.trim()) return bannerImageUrl.trim();
    const firstWithImg = products.find((p) => p.images && p.images[0]?.url);
    return firstWithImg ? firstWithImg.images[0].url : null;
  }, [bannerImageUrl, products]);

  const deliverySummary = useMemo(
    () =>
      deliveryCoverage?.trim() ||
      generateShopperDeliverySummary(
        deliveryEnabled,
        pickupEnabled,
        shippingRates,
        city,
        state
      ),
    [deliveryCoverage, deliveryEnabled, pickupEnabled, shippingRates, city, state]
  );

  const bannerEyebrow = showOpenStatus
    ? `Open Now · ${city}`
    : `${businessName} · ${city}`;

  const bannerHeadline =
    announcementText?.trim() ||
    description?.trim() ||
    `Curated Collection by ${businessName}`;

  const bannerSubtext =
    dispatchNote?.trim() ||
    (announcementText?.trim() && description?.trim() ? description.trim() : deliverySummary);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((curr) => (curr === msg ? null : curr));
    }, 1800);
  };

  const handleQuickAdd = (p: CatalogProduct, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (isProductCompletelyOutOfStock(p) || p.isPreorder) return;

    const parsed = parsedByProductId.get(p.id)!;
    if (parsed.hasVariants) {
      const sel = getSelectionForProduct(p);
      const match = resolveFashionVariant(parsed, sel);
      if (!match || (p.trackStock && match.available <= 0)) {
        showToast("Selected option is sold out");
        return;
      }
      const v = match.raw;
      const unitPrice = v.priceKobo ? Number(v.priceKobo) : Number(p.priceKobo || 0);
      const variantLabelParts = [
        match.color,
        match.size,
        ...Object.values(match.other),
      ].filter(Boolean);
      const variantLabel = variantLabelParts.join(" / ") || v.title;

      addItem(
        {
          id: `${p.id}-${v.id}`,
          productId: p.id,
          variantId: v.id,
          productName: p.name,
          productSlug: p.slug,
          imageUrl: v.imageUrl || p.images[0]?.url || "/sample-product.png",
          priceKobo: unitPrice,
          variantTitle: variantLabel,
          availableStock: p.trackStock ? Math.max(1, match.available) : 99,
        },
        1
      );
      showToast(`Added ${p.name}${variantLabel ? ` (${variantLabel})` : ""} to bag`);
      return;
    }

    const avail = p.trackStock ? Math.max(1, p.stockOnHand - p.stockReserved) : 99;
    addItem(
      {
        id: p.id,
        productId: p.id,
        productName: p.name,
        productSlug: p.slug,
        imageUrl: p.images[0]?.url || "/sample-product.png",
        priceKobo: Number(p.priceKobo || 0),
        availableStock: avail,
      },
      1
    );
    showToast(`Added ${p.name} to bag`);
  };

  const waEmptyUrl = getWhatsappChatUrl(
    whatsappNumber || phoneNumber,
    `Hello ${businessName}, I'm visiting your store on Ondar and would like to ask what's currently available.`
  );

  return (
    <div className="min-h-screen bg-[#FDFCFB] text-neutral-950 antialiased flex flex-col justify-between">
      <div>
        <StorefrontPromoBanner storeSlug={storeSlug} />

        <FashionHeader
          businessName={businessName}
          storeSlug={storeSlug}
          previewTemplate={previewTemplate}
          brandColor={hasCustomAccent ? theme.accentHex : undefined}
          onToggleSearch={() => setSearchOpen((prev) => !prev)}
        />

        {searchOpen && (
          <div className="border-b border-neutral-200 bg-white px-4 sm:px-6 py-2.5">
            <div className="max-w-4xl mx-auto flex items-center gap-2">
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={`Search ${businessName}...`}
                className="flex-1 text-xs bg-transparent outline-none text-neutral-950 placeholder:text-neutral-400"
              />
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setSearchOpen(false);
                }}
                className="text-xs text-neutral-500 hover:text-neutral-950 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        )}

        <main className="max-w-4xl mx-auto px-4 sm:px-6 pt-4 pb-16 space-y-5">
          {/* Editorial Lookbook Banner */}
          {(() => {
            const heroImgs =
              bannerImages && bannerImages.length > 0
                ? bannerImages
                : resolvedBannerImage
                ? [resolvedBannerImage]
                : [];
            if (heroImgs.length > 0) {
              return (
                <StorefrontHeroBanner
                  images={heroImgs}
                  alt={businessName}
                  motionStyle={bannerMotionStyle}
                  overlayEnabled={bannerOverlayEnabled}
                  tagLabel={bannerEyebrow}
                  title={bannerTitle?.trim() || bannerHeadline}
                  subtitle={bannerSubtitle?.trim() || bannerSubtext || null}
                  accentHex={theme.accentHex}
                  accentTextHex={theme.accentTextHex}
                  onImageError={handleProductImageError}
                />
              );
            }
            return (
              <section className="relative rounded-xl overflow-hidden bg-neutral-900 text-white aspect-[16/10] sm:aspect-[21/9] flex items-end">
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-black/10" />
                <div className="relative z-10 p-5 sm:p-7 space-y-1.5 max-w-xl">
                  <div className="text-[11px] uppercase tracking-[0.2em] text-white/75 font-semibold">
                    {bannerEyebrow}
                  </div>
                  <h1
                    style={FASHION_EDITORIAL_FONT}
                    className="text-2xl sm:text-3xl font-normal tracking-tight leading-snug line-clamp-2"
                  >
                    {bannerTitle?.trim() || bannerHeadline}
                  </h1>
                  {(bannerSubtitle?.trim() || bannerSubtext) && (
                    <p className="text-xs text-white/80 line-clamp-1">
                      {bannerSubtitle?.trim() || bannerSubtext}
                    </p>
                  )}
                </div>
              </section>
            );
          })()}

          {/* Editorial Underline Category Tabs */}
          {products.length > 0 && (
            <div className="flex items-center gap-5 border-b border-neutral-200 overflow-x-auto no-scrollbar">
              {categories.map((cat) => {
                const active = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    style={
                      active && hasCustomAccent
                        ? { borderColor: theme.accentHex, color: theme.accentHex }
                        : undefined
                    }
                    className={`h-11 text-xs uppercase tracking-widest shrink-0 cursor-pointer border-b-2 transition-colors ${
                      active
                        ? "border-neutral-950 font-bold text-neutral-950"
                        : "border-transparent text-neutral-500 hover:text-neutral-900"
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          )}

          {/* 3:4 Portrait Grid */}
          {products.length === 0 ? (
            <div className="rounded-xl border border-neutral-200 bg-white p-10 text-center space-y-3">
              <h2 style={FASHION_EDITORIAL_FONT} className="text-xl text-neutral-950">
                New collection arriving soon
              </h2>
              <p className="text-xs text-neutral-500 max-w-sm mx-auto">
                {businessName} is preparing their next drop. Reach out on WhatsApp for inquiries.
              </p>
              {waEmptyUrl !== "#" && (
                <a
                  href={waEmptyUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={
                    hasCustomAccent
                      ? { backgroundColor: theme.accentHex, color: theme.accentTextHex }
                      : undefined
                  }
                  className="inline-flex items-center justify-center px-5 h-11 rounded-lg bg-neutral-950 text-white text-xs font-bold uppercase tracking-wider"
                >
                  Message on WhatsApp
                </a>
              )}
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <p className="text-xs text-neutral-500">
                No pieces matched &ldquo;{searchQuery}&rdquo;.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setSelectedCategory("All");
                }}
                className="text-xs font-bold uppercase tracking-wider text-neutral-950 underline cursor-pointer"
              >
                Reset filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5 sm:gap-6">
              {filteredProducts.map((p) => {
                const parsed = parsedByProductId.get(p.id)!;
                const sel = getSelectionForProduct(p);
                const matchedVariant = parsed.hasVariants
                  ? resolveFashionVariant(parsed, sel)
                  : null;
                const soldOut = isProductCompletelyOutOfStock(p);

                const effectivePriceKobo = matchedVariant?.raw.priceKobo
                  ? matchedVariant.raw.priceKobo
                  : p.priceKobo;

                const cardImage =
                  matchedVariant?.raw.imageUrl || p.images[0]?.url || null;

                const queryParams = new URLSearchParams();
                if (matchedVariant?.raw.id) {
                  queryParams.set("variant", matchedVariant.raw.id);
                }
                if (previewTemplate) {
                  queryParams.set("previewTemplate", previewTemplate);
                }
                const qs = queryParams.toString();
                const productHref = qs
                  ? `/s/${storeSlug}/p/${p.slug}?${qs}`
                  : `/s/${storeSlug}/p/${p.slug}`;

                const categoryLabel =
                  p.category && p.category.trim().toLowerCase() !== "general"
                    ? p.category
                    : null;

                return (
                  <div key={p.id} className="group flex flex-col">
                    <Link
                      href={productHref}
                      className="relative aspect-[3/4] rounded-lg overflow-hidden bg-neutral-100 block"
                    >
                      {cardImage ? (
                        <img
                          src={cardImage}
                          alt={p.name}
                          loading="lazy"
                          decoding="async"
                          onError={handleProductImageError}
                          className={`w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02] ${
                            soldOut ? "opacity-60" : ""
                          }`}
                        />
                      ) : (
                        <div className="w-full h-full bg-[#EFECE6] flex flex-col items-center justify-center text-neutral-500">
                          <span
                            style={FASHION_EDITORIAL_FONT}
                            className="text-xl tracking-widest"
                          >
                            {getProductInitials(p.name)}
                          </span>
                        </div>
                      )}

                      {soldOut ? (
                        <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded bg-neutral-950/85 text-white text-[10px] font-bold uppercase tracking-wider">
                          Sold out
                        </span>
                      ) : p.isPreorder ? (
                        <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded bg-white/95 text-neutral-950 text-[10px] font-bold uppercase tracking-wider">
                          Pre-order
                        </span>
                      ) : null}

                      <button
                        type="button"
                        aria-label={`Share ${p.name}`}
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setShareProduct(p);
                        }}
                        className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-white/90 hover:bg-white text-neutral-800 hover:text-neutral-950 shadow-sm flex items-center justify-center cursor-pointer transition-transform active:scale-95"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                      </button>

                      {!soldOut && !p.isPreorder && (
                        <button
                          type="button"
                          onClick={(e) => handleQuickAdd(p, e)}
                          aria-label={`Add ${p.name} to bag`}
                          className="absolute bottom-2.5 right-2.5 w-10 h-10 rounded-full bg-white/95 hover:bg-white text-neutral-950 shadow-sm flex items-center justify-center font-bold text-sm cursor-pointer transition-transform active:scale-95"
                        >
                          +
                        </button>
                      )}
                    </Link>

                    <div className="pt-2.5 space-y-1.5">
                      <Link href={productHref} className="block">
                        {categoryLabel && (
                          <div className="text-xs text-neutral-500 uppercase tracking-wider truncate">
                            {categoryLabel}
                          </div>
                        )}
                        <h2
                          style={FASHION_EDITORIAL_FONT}
                          className="text-sm text-neutral-950 mt-0.5 leading-snug line-clamp-2"
                        >
                          {p.name}
                        </h2>
                        {(() => {
                          const flash = computeFlashSaleUnitPrice(
                            effectivePriceKobo,
                            p.category,
                            activeFlashPromo,
                            p.id
                          );
                          const strikeKobo = flash.hasFlashDiscount
                            ? flash.originalKobo
                            : p.compareAtKobo && Number(p.compareAtKobo) > Number(effectivePriceKobo)
                            ? Number(p.compareAtKobo)
                            : null;
                          const pct =
                            strikeKobo !== null
                              ? computeDiscountPct(strikeKobo, flash.effectiveKobo)
                              : 0;
                          return (
                            <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                              <p className="text-sm font-semibold text-neutral-950 tabular-nums">
                                ₦{formatKoboToNaira(flash.effectiveKobo)}
                              </p>
                              {strikeKobo !== null && (
                                <>
                                  <span className="text-xs text-neutral-400 line-through tabular-nums">
                                    ₦{formatKoboToNaira(strikeKobo)}
                                  </span>
                                  {pct >= 1 && (
                                    <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-[#008751] text-[10px] font-bold tracking-tight">
                                      -{pct}%
                                    </span>
                                  )}
                                </>
                              )}
                            </div>
                          );
                        })()}
                      </Link>

                      {/* 3-dot Color Swatches */}
                      {parsed.colors.length > 0 && (
                        <div className="flex items-center gap-2 pt-0.5">
                          {parsed.colors.slice(0, 3).map((c) => {
                            const isActive = sel.color === c.label;
                            return (
                              <button
                                key={c.label}
                                type="button"
                                onClick={() =>
                                  updateCardSelection(
                                    p,
                                    (prev) => ({ ...prev, color: c.label }),
                                    "color"
                                  )
                                }
                                aria-label={`Select ${c.label}`}
                                title={c.label}
                                style={{ backgroundColor: c.swatchHex }}
                                className={`w-3.5 h-3.5 rounded-full cursor-pointer transition-transform ${
                                  isActive
                                    ? "ring-1 ring-neutral-950 ring-offset-2 ring-offset-[#FDFCFB] scale-105"
                                    : "border border-black/20 hover:scale-110"
                                }`}
                              />
                            );
                          })}
                          {parsed.colors.length > 3 ? (
                            <Link
                              href={productHref}
                              className="text-[10px] font-semibold text-neutral-500 hover:text-neutral-950"
                            >
                              +{parsed.colors.length - 3}
                            </Link>
                          ) : (
                            sel.color && (
                              <span className="text-[11px] text-neutral-500 ml-0.5 truncate">
                                {sel.color}
                              </span>
                            )
                          )}
                        </div>
                      )}

                      {/* Compact Size Pills */}
                      {parsed.sizes.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1 pt-0.5">
                          {parsed.sizes.slice(0, 4).map((sz) => {
                            const isActive = sel.size === sz;
                            return (
                              <button
                                key={sz}
                                type="button"
                                onClick={() =>
                                  updateCardSelection(
                                    p,
                                    (prev) => ({ ...prev, size: sz }),
                                    "size"
                                  )
                                }
                                className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border cursor-pointer transition-colors ${
                                  isActive
                                    ? "bg-neutral-950 text-white border-neutral-950"
                                    : "bg-white text-neutral-600 border-neutral-200 hover:border-neutral-400"
                                }`}
                              >
                                {formatSizeLabel(sz)}
                              </button>
                            );
                          })}
                          {parsed.sizes.length > 4 && (
                            <Link
                              href={productHref}
                              className="text-[10px] font-semibold text-neutral-500 hover:text-neutral-950 pl-0.5"
                            >
                              +{parsed.sizes.length - 4}
                            </Link>
                          )}
                        </div>
                      )}

                      {/* Custom non-color/non-size option pills */}
                      {parsed.colors.length === 0 &&
                        parsed.sizes.length === 0 &&
                        parsed.otherGroups.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1 pt-0.5">
                            {parsed.otherGroups[0].values.slice(0, 3).map((val) => {
                              const groupKey = parsed.otherGroups[0].key;
                              const isActive = sel.other[groupKey] === val;
                              return (
                                <button
                                  key={val}
                                  type="button"
                                  onClick={() =>
                                    updateCardSelection(
                                      p,
                                      (prev) => ({
                                        ...prev,
                                        other: { ...prev.other, [groupKey]: val },
                                      }),
                                      groupKey
                                    )
                                  }
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border cursor-pointer transition-colors ${
                                    isActive
                                      ? "bg-neutral-950 text-white border-neutral-950"
                                      : "bg-white text-neutral-600 border-neutral-200 hover:border-neutral-400"
                                  }`}
                                >
                                  {val}
                                </button>
                              );
                            })}
                          </div>
                        )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {showReviews && (
            <div className="pt-4">
              <StorefrontReviewsSection storeSlug={storeSlug} />
            </div>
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
        deliverySummary={deliverySummary}
        pickupEnabled={pickupEnabled}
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

      {shareProduct && (
        <ProductShareModal
          isOpen={Boolean(shareProduct)}
          onClose={() => setShareProduct(null)}
          product={(() => {
            const flash = computeFlashSaleUnitPrice(
              shareProduct.priceKobo,
              shareProduct.category,
              activeFlashPromo,
              shareProduct.id
            );
            return {
              name: shareProduct.name,
              slug: shareProduct.slug,
              priceKobo: String(flash.effectiveKobo),
              compareAtPriceKobo: flash.hasFlashDiscount
                ? shareProduct.priceKobo
                : shareProduct.compareAtKobo,
              imageUrl: shareProduct.images?.[0]?.url,
              category: shareProduct.category,
            };
          })()}
          businessName={businessName}
          storeSlug={storeSlug}
          variant="fashion-editorial"
          logoUrl={logoUrl}
        />
      )}
    </div>
  );
}
