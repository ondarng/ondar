"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Check, Plus, Search, Share2, X } from "lucide-react";
import { handleProductImageError } from "@/lib/productImageUrl";
import { getCloudinaryThumbUrl } from "@/lib/cloudinaryUrl";
import { StorefrontHeroBanner } from "../StorefrontHeroBanner";
import { ProductShareModal } from "./ProductShareModal";
import { StorefrontHeader } from "./StorefrontHeader";
import { StorefrontFooter } from "./StorefrontFooter";
import { StorefrontFloatingWhatsapp } from "../StorefrontFloatingWhatsapp";
import { StorefrontPromoBanner } from "../StorefrontPromoBanner";
import { StorefrontReviewsSection } from "../StorefrontReviewsSection";
import { resolveStorefrontAccent } from "@/lib/storefrontTheme";
import { getWhatsappChatUrl } from "@/lib/phone";
import { generateShopperDeliverySummary, type ShippingStateRate } from "@/lib/shipping";
import { computeFlashSaleUnitPrice, type PublicFlashPromo } from "@/lib/flashSalePrice";
import { CartProvider, useCart } from "@/context/StorefrontCartContext";
import {
  type FashionVariantSelection,
  computeDiscountPct,
  formatSizeLabel,
  getInitialFashionSelection,
  isSizeAvailableForSelection,
  parseFashionVariants,
  resolveFashionVariant,
} from "./fashion/fashionVariants";

export interface CatalogProduct {
  id: string;
  name: string;
  slug: string;
  priceKobo: string;
  compareAtKobo?: string | null;
  category: string | null;
  description: string | null;
  available?: number;
  stockOnHand: number;
  stockReserved: number;
  trackStock: boolean;
  isOutOfStockManual: boolean;
  isPreorder?: boolean;
  preorderNote?: string | null;
  isFeatured?: boolean;
  lowStockThreshold: number | null;
  images: { id?: string; url: string }[];
  variants: {
    id: string;
    title: string;
    priceKobo: string | null;
    stockOnHand: number;
    stockReserved: number;
    imageUrl?: string | null;
    options: any;
  }[];
}

interface BankDetails {
  bankName: string;
  accountNumber: string;
  accountName: string;
}

export interface StorefrontCatalogClientProps {
  businessName: string;
  storeSlug: string;
  description?: string | null;
  announcementText?: string | null;
  showOpenStatus?: boolean;
  dispatchNote?: string | null;
  logoUrl?: string | null;
  bannerImageUrl?: string | null;
  bannerImages?: string[];
  bannerOverlayEnabled?: boolean;
  bannerMotionStyle?: string | null;
  bannerTitle?: string | null;
  bannerSubtitle?: string | null;
  brandColor?: string | null;
  city?: string;
  state?: string;
  pickupAddress?: string | null;
  whatsappNumber?: string;
  phoneNumber?: string;
  instagram?: string | null;
  tiktok?: string | null;
  twitter?: string | null;
  returnPolicy?: string | null;
  deliveryCoverage?: string | null;
  deliveryEnabled?: boolean;
  pickupEnabled?: boolean;
  showReviews?: boolean;
  shippingRates?: ShippingStateRate[];
  initialBankDetails?: BankDetails | null;
  products: CatalogProduct[];
  activeFlashPromo?: PublicFlashPromo | null;
  previewTemplate?: string;
}

function getProductInitials(name: string): string {
  const parts = (name || "Item").trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return (name || "IT").slice(0, 2).toUpperCase();
}

function formatKoboToNaira(koboStrOrNum: string | number): string {
  const num = Number(koboStrOrNum || 0);
  if (!Number.isFinite(num)) return "0";
  return Math.max(0, Math.round(num / 100)).toLocaleString("en-NG");
}

function isProductOutOfStock(p: CatalogProduct): boolean {
  if (p.isPreorder) return false;
  if (p.isOutOfStockManual) return true;
  if (!p.trackStock) return false;
  if (p.variants && p.variants.length > 0) {
    return p.variants.every((v) => v.stockOnHand - v.stockReserved <= 0);
  }
  return p.stockOnHand - p.stockReserved <= 0;
}

function getAvailableStock(p: CatalogProduct): number {
  if (p.variants && p.variants.length > 0) {
    return p.variants.reduce((sum, v) => sum + Math.max(0, v.stockOnHand - v.stockReserved), 0);
  }
  return Math.max(0, p.stockOnHand - p.stockReserved);
}

function StorefrontCatalogInner({
  businessName,
  storeSlug,
  description,
  announcementText,
  showOpenStatus = false,
  dispatchNote = null,
  logoUrl,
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
  deliveryEnabled = true,
  pickupEnabled = false,
  showReviews = true,
  shippingRates = [],
  products,
  activeFlashPromo = null,
  previewTemplate,
}: StorefrontCatalogClientProps) {
  const { addItem, totalCount, subtotalNaira, isLoaded } = useCart();
  const theme = resolveStorefrontAccent(brandColor);

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [justAddedId, setJustAddedId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [shareProduct, setShareProduct] = useState<CatalogProduct | null>(null);
  const [variantSheetProduct, setVariantSheetProduct] = useState<CatalogProduct | null>(null);
  const [sheetSelection, setSheetSelection] = useState<FashionVariantSelection>({
    color: null,
    size: null,
    other: {},
  });

  const sheetParsed = useMemo(
    () =>
      variantSheetProduct
        ? parseFashionVariants(variantSheetProduct.variants, variantSheetProduct.trackStock)
        : null,
    [variantSheetProduct]
  );

  const sheetMatched = useMemo(
    () =>
      sheetParsed ? resolveFashionVariant(sheetParsed, sheetSelection) : null,
    [sheetParsed, sheetSelection]
  );

  const updateSheetSelection = (
    updater: (prev: FashionVariantSelection) => FashionVariantSelection,
    preferField: "color" | "size" | string
  ) => {
    if (!sheetParsed) return;
    const desired = updater(sheetSelection);
    const nextMatch = resolveFashionVariant(sheetParsed, desired, preferField);
    if (nextMatch) {
      setSheetSelection({
        color: nextMatch.color,
        size: nextMatch.size,
        other: { ...nextMatch.other },
      });
    } else {
      setSheetSelection(desired);
    }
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
    const firstWithImg = products.find((p) => p.images && p.images.length > 0 && p.images[0]?.url);
    return firstWithImg ? firstWithImg.images[0].url : null;
  }, [bannerImageUrl, products]);

  const bannerHeadline =
    announcementText?.trim() ||
    description?.trim() ||
    `Browse and order directly from ${businessName}.`;

  const bannerSubPill = useMemo(() => {
    if (dispatchNote?.trim()) return dispatchNote.trim();
    const summary = generateShopperDeliverySummary(
      deliveryEnabled,
      pickupEnabled,
      shippingRates,
      city,
      state
    );
    return summary.length > 52 ? `${city}${state && state !== city ? `, ${state}` : ""} delivery` : summary;
  }, [dispatchNote, deliveryEnabled, pickupEnabled, shippingRates, city, state]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((curr) => (curr === msg ? null : curr));
    }, 1800);
  };

  const handleQuickAdd = (p: CatalogProduct, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (isProductOutOfStock(p) || p.isPreorder) return;

    if (p.variants && p.variants.length > 0) {
      const parsed = parseFashionVariants(p.variants, p.trackStock);
      setVariantSheetProduct(p);
      setSheetSelection(getInitialFashionSelection(parsed));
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
    setJustAddedId(p.id);
    showToast("Added to bag");
    setTimeout(() => {
      setJustAddedId((curr) => (curr === p.id ? null : curr));
    }, 1400);
  };

  const handleConfirmVariantAdd = () => {
    if (!variantSheetProduct) return;
    const v = sheetMatched?.raw || variantSheetProduct.variants[0];
    if (!v) return;
    const vStock = variantSheetProduct.trackStock
      ? Math.max(0, v.stockOnHand - v.stockReserved)
      : 99;
    if (vStock <= 0) return;

    const unitPrice = v.priceKobo ? Number(v.priceKobo) : Number(variantSheetProduct.priceKobo || 0);
    const labelParts = sheetMatched
      ? [
          sheetMatched.color,
          sheetMatched.size,
          ...Object.values(sheetMatched.other),
        ].filter(Boolean)
      : [];
    const variantTitle = labelParts.join(" / ") || v.title;

    addItem(
      {
        id: `${variantSheetProduct.id}-${v.id}`,
        productId: variantSheetProduct.id,
        variantId: v.id,
        productName: variantSheetProduct.name,
        productSlug: variantSheetProduct.slug,
        imageUrl: v.imageUrl || variantSheetProduct.images[0]?.url || "/sample-product.png",
        priceKobo: unitPrice,
        variantTitle,
        availableStock: vStock,
      },
      1
    );
    setVariantSheetProduct(null);
    showToast("Added to bag");
  };

  const checkoutUrl = previewTemplate
    ? `/s/${storeSlug}/checkout?previewTemplate=${previewTemplate}`
    : `/s/${storeSlug}/checkout`;

  const waEmptyUrl = getWhatsappChatUrl(
    whatsappNumber || phoneNumber,
    `Hello ${businessName}, I'm visiting your store on Ondar and would like to ask what's currently available.`
  );

  const hasStickyBag = isLoaded && totalCount > 0;

  return (
    <div className={`min-h-screen bg-white text-neutral-950 antialiased flex flex-col justify-between ${hasStickyBag ? "pb-24" : "pb-16"}`}>
      <div>
        <StorefrontPromoBanner storeSlug={storeSlug} />

        <StorefrontHeader
          businessName={businessName}
          storeSlug={storeSlug}
          city={city}
          state={state}
          logoUrl={logoUrl}
          brandColor={brandColor}
          previewTemplate={previewTemplate}
        />

        <main className="w-full max-w-4xl mx-auto px-4 sm:px-6 pt-4 pb-24">
          {/* Storefront Banner with Image & Zero-Credit Motion */}
          {(() => {
            const heroImgs =
              bannerImages && bannerImages.length > 0
                ? bannerImages
                : resolvedBannerImage
                ? [resolvedBannerImage]
                : [];
            const hasMotionOrMulti =
              heroImgs.length > 1 ||
              (bannerMotionStyle && bannerMotionStyle !== "none") ||
              !bannerOverlayEnabled ||
              Boolean(bannerTitle?.trim() || bannerSubtitle?.trim());

            if (heroImgs.length > 0 && hasMotionOrMulti) {
              return (
                <StorefrontHeroBanner
                  images={heroImgs}
                  alt={businessName}
                  motionStyle={bannerMotionStyle}
                  overlayEnabled={bannerOverlayEnabled}
                  tagLabel={
                    showOpenStatus ? "Open now" : announcementText ? "New Collection" : businessName
                  }
                  title={bannerTitle?.trim() || bannerHeadline}
                  subtitle={bannerSubtitle?.trim() || bannerSubPill}
                  accentHex={theme.accentHex}
                  accentTextHex={theme.accentTextHex}
                  onImageError={handleProductImageError}
                />
              );
            }

            return (
              <section
                style={{ backgroundColor: theme.accentHex, color: theme.accentTextHex }}
                className="mb-4 rounded-2xl overflow-hidden flex items-stretch justify-between gap-3 relative min-h-[120px]"
              >
                <div className="p-4 flex-1 min-w-0 flex flex-col justify-center">
                  <div className="text-xs font-semibold opacity-80 uppercase tracking-wider">
                    {showOpenStatus ? "Open now" : announcementText ? "New Collection" : businessName}
                  </div>
                  <p className="text-sm font-bold leading-snug mt-1 line-clamp-2">
                    {bannerTitle?.trim() || bannerHeadline}
                  </p>
                  {(bannerSubtitle?.trim() || bannerSubPill) && (
                    <div className="mt-2.5">
                      <span
                        style={{
                          backgroundColor:
                            theme.accentTextHex === "#FFFFFF"
                              ? "rgba(255,255,255,0.15)"
                              : "rgba(20,17,15,0.1)",
                        }}
                        className="inline-block px-2.5 py-1 rounded-full text-xs font-semibold"
                      >
                        {bannerSubtitle?.trim() || bannerSubPill}
                      </span>
                    </div>
                  )}
                </div>

                {resolvedBannerImage && (
                  <div className="w-28 sm:w-36 shrink-0 bg-white/10 relative overflow-hidden">
                    <img
                      src={getCloudinaryThumbUrl(resolvedBannerImage, 400)}
                      alt={businessName}
                      width={160}
                      height={160}
                      loading="lazy"
                      decoding="async"
                      onError={handleProductImageError}
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
              </section>
            );
          })()}

          {/* Search Input (44px height) */}
          {products.length > 0 && (
            <div className="relative mb-3">
              <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search products..."
                className="w-full h-11 pl-10 pr-9 rounded-xl bg-[#F5F5F4] text-sm text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-neutral-900 transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Clear search"
                  className="w-9 h-9 rounded-full flex items-center justify-center text-neutral-400 hover:text-neutral-700 absolute right-1 top-1/2 -translate-y-1/2 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          )}

          {/* Category Pills */}
          {products.length > 0 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-3 no-scrollbar">
              {categories.map((cat) => {
                const active = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    style={
                      active
                        ? {
                            backgroundColor: theme.accentHex,
                            color: theme.accentTextHex,
                            borderColor: theme.accentHex,
                          }
                        : undefined
                    }
                    className={`h-10 px-4 rounded-full text-xs font-semibold border transition-colors shrink-0 cursor-pointer ${
                      active
                        ? ""
                        : "bg-white border-neutral-200 text-neutral-700 hover:bg-neutral-50"
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          )}

          {/* Product Grid or Empty State */}
          {filteredProducts.length === 0 ? (
            <div className="py-16 px-4 text-center border border-dashed border-neutral-200 rounded-2xl my-2">
              <p className="text-sm font-bold text-neutral-900">
                {products.length === 0 ? "New collection arriving soon" : "No matching items"}
              </p>
              <p className="text-xs text-neutral-500 mt-1 max-w-xs mx-auto leading-relaxed">
                {products.length === 0
                  ? `${businessName} hasn't published items yet. Message the seller on WhatsApp to ask what's available.`
                  : "Try clearing your search or switching category."}
              </p>
              {products.length === 0 ? (
                waEmptyUrl !== "#" ? (
                  <a
                    href={waEmptyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ backgroundColor: theme.accentHex, color: theme.accentTextHex }}
                    className="mt-4 h-11 px-5 rounded-full inline-flex items-center justify-center text-xs font-semibold"
                  >
                    Ask seller on WhatsApp
                  </a>
                ) : null
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setSelectedCategory("All");
                  }}
                  style={{ backgroundColor: theme.accentHex, color: theme.accentTextHex }}
                  className="mt-4 h-11 px-5 rounded-full text-xs font-semibold cursor-pointer"
                >
                  Show all items
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3.5 md:gap-6 pt-1">
              {filteredProducts.map((p) => {
                const soldOut = isProductOutOfStock(p);
                const avail = getAvailableStock(p);
                const threshold = p.lowStockThreshold ?? 3;
                const lowStock = !soldOut && !p.isPreorder && p.trackStock && avail > 0 && avail <= threshold;
                const hasVariants = Boolean(p.variants && p.variants.length > 0);
                const firstImg = p.images && p.images.length > 0 ? p.images[0]?.url : null;
                const productHref = previewTemplate
                  ? `/s/${storeSlug}/p/${p.slug}?previewTemplate=${previewTemplate}`
                  : `/s/${storeSlug}/p/${p.slug}`;
                const wasJustAdded = justAddedId === p.id;

                return (
                  <Link
                    key={p.id}
                    href={productHref}
                    className="group flex flex-col cursor-pointer"
                  >
                    {/* Strict 4:5 Aspect Ratio Frame */}
                    <div className="relative w-full aspect-[4/5] rounded-2xl overflow-hidden bg-[#F4F4F2] border border-neutral-200/60">
                      {firstImg ? (
                        <img
                          src={getCloudinaryThumbUrl(firstImg, 600)}
                          alt={p.name}
                          width={400}
                          height={500}
                          loading="lazy"
                          decoding="async"
                          onError={handleProductImageError}
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                        />
                      ) : (
                        <div className="w-full h-full bg-[#F4F4F2] flex flex-col items-center justify-center text-neutral-400 px-3 text-center">
                          <span className="text-lg font-bold tracking-tight text-neutral-500">
                            {getProductInitials(p.name)}
                          </span>
                          <span className="text-xs text-neutral-400 mt-1 truncate max-w-full">
                            {businessName}
                          </span>
                        </div>
                      )}

                      {soldOut ? (
                        <span className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-full bg-neutral-900/85 text-white text-xs font-semibold">
                          Sold out
                        </span>
                      ) : p.isPreorder ? (
                        <span className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-full bg-white/95 text-neutral-900 text-xs font-semibold shadow-2xs">
                          Pre-order
                        </span>
                      ) : lowStock ? (
                        <span className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-full bg-white/95 text-amber-800 text-xs font-semibold shadow-2xs">
                          Only {avail} left
                        </span>
                      ) : hasVariants ? (
                        <span className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-full bg-white/90 text-neutral-700 text-xs font-medium">
                          {p.variants.length} {p.variants.length === 1 ? "option" : "options"}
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
                        className="absolute top-2.5 right-2.5 w-9 h-9 rounded-full bg-white/90 hover:bg-white text-neutral-700 hover:text-neutral-950 shadow-sm border border-neutral-200/70 flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                      </button>

                      {!soldOut && !p.isPreorder && (
                        <button
                          type="button"
                          aria-label={hasVariants ? `Choose options for ${p.name}` : `Add ${p.name} to bag`}
                          onClick={(e) => handleQuickAdd(p, e)}
                          className="absolute bottom-2.5 right-2.5 w-11 h-11 rounded-full bg-white/95 hover:bg-white text-neutral-950 shadow-md border border-neutral-200/70 flex items-center justify-center font-bold text-sm cursor-pointer active:scale-95 transition-transform"
                        >
                          {wasJustAdded ? (
                            <Check className="w-4 h-4 text-emerald-600 stroke-[2.5]" />
                          ) : (
                            <Plus className="w-4 h-4 stroke-[2.5]" />
                          )}
                        </button>
                      )}
                    </div>

                    {/* Clean 2-Line Title + Tabular Price (with Flash Sale strikethrough) */}
                    {(() => {
                      const flash = computeFlashSaleUnitPrice(
                        p.priceKobo,
                        p.category,
                        activeFlashPromo,
                        p.id
                      );
                      const pct = flash.hasFlashDiscount
                        ? computeDiscountPct(flash.originalKobo, flash.effectiveKobo)
                        : 0;
                      return (
                        <div className="pt-2.5 flex-1 flex flex-col justify-between">
                          <h2 className="text-sm font-medium text-neutral-800 leading-snug line-clamp-2">
                            {p.name}
                          </h2>
                          <div className="mt-1 flex flex-wrap items-baseline gap-1.5">
                            <p
                              className={`text-sm font-bold tabular-nums ${
                                soldOut ? "text-neutral-400" : "text-neutral-950"
                              }`}
                            >
                              ₦{formatKoboToNaira(flash.effectiveKobo)}
                            </p>
                            {flash.hasFlashDiscount && (
                              <>
                                <span className="text-xs text-neutral-400 line-through tabular-nums">
                                  ₦{formatKoboToNaira(flash.originalKobo)}
                                </span>
                                {pct >= 1 && (
                                  <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-[#008751] text-[10px] font-bold tracking-tight">
                                    -{pct}%
                                  </span>
                                )}
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })()}
                  </Link>
                );
              })}
            </div>
          )}

          {showReviews && (
            <div className="mt-10">
              <StorefrontReviewsSection storeSlug={storeSlug} />
            </div>
          )}
        </main>
      </div>

      {/* Non-overlapping Sticky Bag Bar (Only when client cart has items) */}
      {hasStickyBag && (
        <div className="fixed bottom-3 left-0 right-0 px-4 z-30 pointer-events-none">
          <div className="max-w-md mx-auto">
            <Link
              href={checkoutUrl}
              style={{ backgroundColor: theme.accentHex, color: theme.accentTextHex }}
              className="pointer-events-auto w-full h-13 py-3.5 px-5 rounded-2xl shadow-lg flex items-center justify-between text-sm font-semibold active:scale-[0.99] transition-transform"
            >
              <span className="tabular-nums">
                {totalCount} {totalCount === 1 ? "item" : "items"} · ₦{subtotalNaira}
              </span>
              <span>Checkout →</span>
            </Link>
          </div>
        </div>
      )}

      {/* Floating WhatsApp Icon (lifts above sticky bag bar when active) */}
      <StorefrontFloatingWhatsapp
        whatsappNumber={whatsappNumber}
        phoneNumber={phoneNumber}
        businessName={businessName}
        bottomOffsetClass={hasStickyBag ? "bottom-20" : "bottom-5"}
      />

      {/* Quick Variant Picker Sheet (Grouped Color / Size / Custom Options + Live Photo) */}
      {variantSheetProduct && sheetParsed && (
        <div
          onClick={() => setVariantSheetProduct(null)}
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-5 space-y-4 shadow-2xl max-h-[85vh] overflow-y-auto"
          >
            {(() => {
              const activeVar = sheetMatched?.raw || variantSheetProduct.variants[0];
              const sheetImg =
                activeVar?.imageUrl || variantSheetProduct.images[0]?.url || null;
              const sheetPrice = activeVar?.priceKobo || variantSheetProduct.priceKobo;
              const sheetAvail = activeVar
                ? variantSheetProduct.trackStock
                  ? Math.max(0, activeVar.stockOnHand - activeVar.stockReserved)
                  : 99
                : 0;
              const detailsHref = activeVar?.id
                ? previewTemplate
                  ? `/s/${storeSlug}/p/${variantSheetProduct.slug}?variant=${activeVar.id}&previewTemplate=${previewTemplate}`
                  : `/s/${storeSlug}/p/${variantSheetProduct.slug}?variant=${activeVar.id}`
                : `/s/${storeSlug}/p/${variantSheetProduct.slug}`;

              return (
                <>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-14 aspect-[4/5] rounded-xl overflow-hidden bg-[#F4F4F2] border border-neutral-200/70 shrink-0 flex items-center justify-center">
                        {sheetImg ? (
                          <img
                            src={getCloudinaryThumbUrl(sheetImg, 200)}
                            alt={variantSheetProduct.name}
                            width={56}
                            height={70}
                            decoding="async"
                            onError={handleProductImageError}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span className="text-xs font-bold text-neutral-500">
                            {getProductInitials(variantSheetProduct.name)}
                          </span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-base font-bold text-neutral-950 line-clamp-2 leading-snug">
                          {variantSheetProduct.name}
                        </h3>
                        <div className="flex items-center gap-2 mt-1">
                          <p className="text-sm font-extrabold text-neutral-950 tabular-nums">
                            ₦{formatKoboToNaira(sheetPrice)}
                          </p>
                          {variantSheetProduct.trackStock && (
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                                sheetAvail <= 0
                                  ? "bg-neutral-100 text-neutral-500"
                                  : sheetAvail <= (variantSheetProduct.lowStockThreshold ?? 3)
                                  ? "bg-amber-50 text-amber-800"
                                  : "bg-emerald-50 text-emerald-800"
                              }`}
                            >
                              {sheetAvail <= 0
                                ? "Sold out"
                                : sheetAvail <= (variantSheetProduct.lowStockThreshold ?? 3)
                                ? `Only ${sheetAvail} left`
                                : "In stock"}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setVariantSheetProduct(null)}
                      aria-label="Close options"
                      className="w-10 h-10 rounded-full bg-neutral-100 flex items-center justify-center text-neutral-600 hover:text-neutral-950 cursor-pointer shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {sheetParsed.colors.length > 0 && (
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold uppercase tracking-wide text-neutral-500">
                          Color
                        </span>
                        <span className="text-xs font-semibold text-neutral-900">
                          {sheetSelection.color}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {sheetParsed.colors.map((c) => {
                          const sel = sheetSelection.color === c.label;
                          return (
                            <button
                              key={c.label}
                              type="button"
                              onClick={() =>
                                updateSheetSelection((prev) => ({ ...prev, color: c.label }), "color")
                              }
                              style={
                                sel
                                  ? {
                                      backgroundColor: theme.accentHex,
                                      color: theme.accentTextHex,
                                      borderColor: theme.accentHex,
                                    }
                                  : undefined
                              }
                              className={`h-10 px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer ${
                                sel
                                  ? ""
                                  : "bg-white border-neutral-200 text-neutral-800 hover:bg-neutral-50"
                              }`}
                            >
                              <span
                                className="w-3 h-3 rounded-full border border-black/15 shrink-0"
                                style={{ backgroundColor: c.swatchHex }}
                              />
                              <span>{c.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {sheetParsed.sizes.length > 0 && (
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold uppercase tracking-wide text-neutral-500">
                          Select size
                        </span>
                        <span className="text-xs font-semibold text-neutral-900">
                          {formatSizeLabel(sheetSelection.size)}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {sheetParsed.sizes.map((sz) => {
                          const sel = sheetSelection.size === sz;
                          const avail =
                            !variantSheetProduct.trackStock ||
                            isSizeAvailableForSelection(sheetParsed, sheetSelection, sz);
                          return (
                            <button
                              key={sz}
                              type="button"
                              onClick={() =>
                                updateSheetSelection((prev) => ({ ...prev, size: sz }), "size")
                              }
                              style={
                                sel
                                  ? {
                                      backgroundColor: theme.accentHex,
                                      color: theme.accentTextHex,
                                      borderColor: theme.accentHex,
                                    }
                                  : undefined
                              }
                              className={`min-w-[48px] h-10 px-3.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                                sel
                                  ? ""
                                  : avail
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

                  {sheetParsed.otherGroups.map((group) => (
                    <div key={group.key}>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold uppercase tracking-wide text-neutral-500">
                          {group.key}
                        </span>
                        <span className="text-xs font-semibold text-neutral-900">
                          {sheetSelection.other[group.key]}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {group.values.map((val) => {
                          const sel = sheetSelection.other[group.key] === val;
                          return (
                            <button
                              key={val}
                              type="button"
                              onClick={() =>
                                updateSheetSelection(
                                  (prev) => ({
                                    ...prev,
                                    other: { ...prev.other, [group.key]: val },
                                  }),
                                  group.key
                                )
                              }
                              style={
                                sel
                                  ? {
                                      backgroundColor: theme.accentHex,
                                      color: theme.accentTextHex,
                                      borderColor: theme.accentHex,
                                    }
                                  : undefined
                              }
                              className={`min-w-[48px] h-10 px-3.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                                sel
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

                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    <Link
                      href={detailsHref}
                      onClick={() => setVariantSheetProduct(null)}
                      className="h-12 rounded-xl border border-neutral-300 bg-white hover:bg-neutral-50 text-neutral-900 text-sm font-bold flex items-center justify-center"
                    >
                      View details
                    </Link>
                    <button
                      type="button"
                      disabled={sheetAvail <= 0}
                      onClick={handleConfirmVariantAdd}
                      style={
                        sheetAvail > 0
                          ? { backgroundColor: theme.accentHex, color: theme.accentTextHex }
                          : undefined
                      }
                      className="h-12 rounded-xl disabled:bg-neutral-300 disabled:text-neutral-500 text-sm font-bold cursor-pointer"
                    >
                      {sheetAvail <= 0 ? "Sold out" : "Add to bag"}
                    </button>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}

      {/* Toast Notification */}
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
          variant="base"
          brandColor={brandColor}
          logoUrl={logoUrl}
        />
      )}
    </div>
  );
}

export function StorefrontCatalogClient(props: StorefrontCatalogClientProps) {
  return (
    <CartProvider storeSlug={props.storeSlug}>
      <StorefrontCatalogInner {...props} />
    </CartProvider>
  );
}
