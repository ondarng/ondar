"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  ChevronRight,
  Clock,
  MessageCircle,
  Minus,
  Plus,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Truck,
  X,
} from "lucide-react";
import { StorefrontFooter } from "./StorefrontFooter";
import { StorefrontSocialLinks } from "../StorefrontSocialLinks";
import { StorefrontFloatingWhatsapp } from "../StorefrontFloatingWhatsapp";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";
import { formatToWhatsappNumber } from "@/lib/phone";
import { CartProvider, useCart } from "@/context/StorefrontCartContext";

export interface CatalogProduct {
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
    options: any;
  }[];
}

interface StorefrontCatalogClientProps {
  businessName: string;
  storeSlug: string;
  description?: string | null;
  logoUrl?: string | null;
  city?: string;
  state?: string;
  whatsappNumber?: string;
  phoneNumber?: string;
  instagram?: string | null;
  tiktok?: string | null;
  twitter?: string | null;
  returnPolicy?: string | null;
  deliveryCoverage?: string | null;
  products: CatalogProduct[];
  previewTemplate?: string;
}

function isProductOutOfStock(p: CatalogProduct): boolean {
  const availableStock = p.stockOnHand - p.stockReserved;
  const isPreorder = Boolean(p.isPreorder);
  return !isPreorder && (p.isOutOfStockManual || (p.trackStock && availableStock <= 0));
}

function StorefrontCatalogInner({
  businessName,
  storeSlug,
  description,
  logoUrl,
  city = "Lagos",
  state = "Nigeria",
  whatsappNumber,
  phoneNumber,
  instagram,
  tiktok,
  twitter,
  returnPolicy,
  products,
  previewTemplate,
}: StorefrontCatalogClientProps) {
  const { items, addItem, updateQuantity, removeItem, totalCount, subtotalNaira, isLoaded } =
    useCart();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [justAddedId, setJustAddedId] = useState<string | null>(null);
  const [bagOpen, setBagOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const initials = useMemo(() => {
    const parts = (businessName || "Store").trim().split(/\s+/);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return `${(businessName || "ST").slice(0, 2)}`.toUpperCase();
  }, [businessName]);

  const categories = useMemo(() => {
    const map = new Map<string, string>();
    products.forEach((p) => {
      const trimmed = p.category?.trim();
      if (trimmed) {
        const key = trimmed.toLowerCase();
        if (!map.has(key)) {
          map.set(key, trimmed);
        }
      }
    });
    if (map.size === 0) {
      return ["All"];
    }
    return ["All", ...Array.from(map.values())];
  }, [products]);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchCategory =
        selectedCategory === "All" ||
        (p.category && p.category.toLowerCase() === selectedCategory.toLowerCase());

      const query = searchQuery.trim().toLowerCase();
      const matchSearch =
        !query ||
        p.name.toLowerCase().includes(query) ||
        (p.category && p.category.toLowerCase().includes(query)) ||
        (p.description && p.description.toLowerCase().includes(query));

      return matchCategory && matchSearch;
    });
  }, [products, selectedCategory, searchQuery]);

  const featuredProduct = useMemo(() => {
    if (products.length === 0) return null;
    return products.find((p) => !isProductOutOfStock(p)) || products[0];
  }, [products]);

  const isSearchActive = searchQuery.trim().length > 0;
  const cleanWhatsapp = formatToWhatsappNumber(whatsappNumber || phoneNumber);
  const checkoutUrl = previewTemplate
    ? `/s/${storeSlug}/checkout?previewTemplate=${previewTemplate}`
    : `/s/${storeSlug}/checkout`;
  const storeHomeUrl = previewTemplate
    ? `/s/${storeSlug}?previewTemplate=${previewTemplate}`
    : `/s/${storeSlug}`;

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((curr) => (curr === msg ? null : curr));
    }, 1800);
  };

  const handleQuickAdd = (p: CatalogProduct) => {
    const availableStock = p.trackStock
      ? Math.max(0, p.stockOnHand - p.stockReserved)
      : 999;

    addItem(
      {
        id: p.id,
        productId: p.id,
        productName: p.name,
        productSlug: p.slug,
        imageUrl: p.images[0]?.url || "/sample-product.png",
        priceKobo: Number(p.priceKobo),
        availableStock,
      },
      1
    );

    setJustAddedId(p.id);
    showToast(`Added ${p.name} to bag`);
    window.setTimeout(() => {
      setJustAddedId((curr) => (curr === p.id ? null : curr));
    }, 1400);
  };

  const hasBagBar = isLoaded && totalCount > 0;

  return (
    <div className="min-h-screen bg-[#E9E4DA] text-[#14110F] antialiased selection:bg-[#0B6B4B]/20 selection:text-[#0B6B4B] flex justify-center">
      <div className="w-full max-w-[440px] bg-[#FBF8F3] min-h-screen relative flex flex-col shadow-[0_0_80px_rgba(0,0,0,0.1)]">
        {/* Sticky Frosted Boutique Header */}
        <header className="sticky top-0 z-20 bg-[#FBF8F3]/90 backdrop-blur-md border-b border-[#ECE6DC] px-4 py-3 flex items-center justify-between gap-3">
          <Link href={storeHomeUrl} className="flex items-center gap-2.5 min-w-0">
            {logoUrl ? (
              <div className="w-10 h-10 rounded-xl overflow-hidden border border-[#ECE6DC] bg-white flex-shrink-0">
                <img
                  src={logoUrl}
                  alt={businessName}
                  className="w-full h-full object-cover"
                />
              </div>
            ) : (
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#0B6B4B] to-[#12A06E] text-white flex items-center justify-center font-black text-sm tracking-wide flex-shrink-0">
                {initials}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-[15px] font-extrabold tracking-tight text-[#14110F] truncate leading-tight">
                {businessName}
              </p>
              <p className="text-[11px] font-medium text-[#8B847C] truncate mt-0.5">
                {[city, state].filter(Boolean).join(", ") || "Nigeria"}
              </p>
            </div>
          </Link>

          <button
            type="button"
            onClick={() => setBagOpen(true)}
            aria-label={`Open bag (${totalCount} items)`}
            className="relative w-10 h-10 rounded-[14px] bg-[#14110F] text-white flex items-center justify-center flex-shrink-0 active:scale-95 transition-transform cursor-pointer"
          >
            <ShoppingBag className="w-[18px] h-[18px]" />
            {totalCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-[19px] h-[19px] px-1 rounded-full bg-[#E9B44C] text-[#14110F] text-[10.5px] font-black flex items-center justify-center shadow-xs">
                {totalCount}
              </span>
            )}
          </button>
        </header>

        <main className={`flex-1 flex flex-col ${hasBagBar ? "pb-24" : "pb-6"}`}>
          {/* Hero or Search Mode Header */}
          {isSearchActive ? (
            <div className="px-4 pt-4 pb-2 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="p-1.5 -ml-1.5 text-[#4A4540] hover:text-[#14110F] cursor-pointer"
                aria-label="Back to store"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <h1 className="text-xl font-black text-[#14110F] tracking-tight">
                Search products
              </h1>
            </div>
          ) : (
            <section className="px-4 pt-5 pb-2">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.1em] text-[#0B6B4B]">
                <span className="w-2 h-2 rounded-full bg-[#00A859] animate-pulse" />
                <span>Open now · {city || state}</span>
              </div>

              <h1 className="text-[30px] leading-[1.06] tracking-[-0.03em] font-black text-[#14110F] mt-2">
                {businessName}
              </h1>

              <p className="text-[13.5px] text-[#4A4540] leading-relaxed mt-2 max-w-[360px]">
                {description?.trim() || "Everyday pieces, thoughtfully chosen."}
              </p>

              <StorefrontSocialLinks
                instagram={instagram}
                tiktok={tiktok}
                twitter={twitter}
                whatsappNumber={whatsappNumber || phoneNumber}
                className="mt-3"
              />

              {/* 3 Trust Chips */}
              <div className="flex flex-wrap gap-2 mt-4">
                <span className="inline-flex items-center gap-1.5 bg-white border border-[#ECE6DC] rounded-full px-3 py-1.5 text-[11.5px] font-bold text-[#4A4540]">
                  <Clock className="w-3.5 h-3.5 text-[#0B6B4B]" />
                  Stock held 6 hrs
                </span>
                <span className="inline-flex items-center gap-1.5 bg-white border border-[#ECE6DC] rounded-full px-3 py-1.5 text-[11.5px] font-bold text-[#4A4540]">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#0B6B4B]" />
                  Direct transfer
                </span>
                <span className="inline-flex items-center gap-1.5 bg-white border border-[#ECE6DC] rounded-full px-3 py-1.5 text-[11.5px] font-bold text-[#4A4540]">
                  <MessageCircle className="w-3.5 h-3.5 text-[#0B6B4B]" />
                  WhatsApp proof
                </span>
              </div>
            </section>
          )}

          {/* Featured Spotlight Card (Replaces old stretched logo banner) */}
          {!isSearchActive && featuredProduct && (
            <section className="px-4 mt-3">
              {(() => {
                const featPrice = (Number(featuredProduct.priceKobo) / 100).toLocaleString("en-NG");
                const featImg = featuredProduct.images[0]?.url || "/sample-product.png";
                const featOut = isProductOutOfStock(featuredProduct);
                const featHasVariants =
                  featuredProduct.variants && featuredProduct.variants.length > 0;
                const featUrl = previewTemplate
                  ? `/s/${storeSlug}/p/${featuredProduct.slug}?previewTemplate=${previewTemplate}`
                  : `/s/${storeSlug}/p/${featuredProduct.slug}`;
                const isFeatAdded = justAddedId === featuredProduct.id;

                return (
                  <div className="rounded-[26px] overflow-hidden relative bg-gradient-to-br from-[#0B3D2E] via-[#0B6B4B] to-[#14A06F] text-white p-5 shadow-[0_12px_30px_-12px_rgba(20,17,15,0.28)]">
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute -right-10 -top-10 w-44 h-44 rounded-full bg-[radial-gradient(circle,rgba(233,180,76,0.42),transparent_68%)]"
                    />

                    <div className="relative z-10 flex items-center justify-between gap-3.5">
                      <div className="min-w-0 flex-1">
                        <span className="inline-flex items-center gap-1 text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-[#FFE3A1]">
                          <Sparkles className="w-3 h-3" />
                          Featured pick
                        </span>

                        <Link href={featUrl} className="block group">
                          <h2 className="text-[20px] font-black leading-[1.15] tracking-tight mt-1.5 line-clamp-2 group-hover:underline">
                            {featuredProduct.name}
                          </h2>
                        </Link>

                        <p className="text-[12px] text-white/80 leading-snug mt-1 line-clamp-2">
                          {featuredProduct.description?.trim() ||
                            featuredProduct.category ||
                            "Ready for fast dispatch."}
                        </p>

                        <div className="mt-3.5">
                          {!featOut && !featHasVariants ? (
                            <button
                              type="button"
                              onClick={() => handleQuickAdd(featuredProduct)}
                              className="inline-flex items-center gap-1.5 bg-[#E9B44C] text-[#14110F] font-extrabold text-[12.5px] px-4 py-2.5 rounded-[13px] hover:brightness-105 active:scale-95 transition-all cursor-pointer"
                            >
                              {isFeatAdded ? (
                                <>
                                  <Check className="w-4 h-4" />
                                  Added to bag
                                </>
                              ) : (
                                <>Add to bag · ₦{featPrice}</>
                              )}
                            </button>
                          ) : (
                            <Link
                              href={featUrl}
                              className="inline-flex items-center gap-1 bg-[#E9B44C] text-[#14110F] font-extrabold text-[12.5px] px-4 py-2.5 rounded-[13px] hover:brightness-105 active:scale-95 transition-all"
                            >
                              {featOut ? "View item" : `View options · ₦${featPrice}`}
                              <ChevronRight className="w-4 h-4" />
                            </Link>
                          )}
                        </div>
                      </div>

                      <Link
                        href={featUrl}
                        className="w-24 h-24 rounded-2xl bg-white/95 p-1.5 flex items-center justify-center shadow-lg flex-shrink-0 overflow-hidden"
                      >
                        <img
                          src={featImg}
                          alt={featuredProduct.name}
                          className="w-full h-full object-contain rounded-xl"
                        />
                      </Link>
                    </div>
                  </div>
                );
              })()}
            </section>
          )}

          {/* Search Input */}
          <div className="px-4 mt-4">
            <div className="bg-white border border-[#ECE6DC] rounded-2xl px-3.5 py-2.5 flex items-center gap-2.5 focus-within:border-[#0B6B4B] transition-colors shadow-2xs">
              <Search className="w-4 h-4 text-[#8B847C] flex-shrink-0" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={`Search ${businessName}...`}
                className="w-full bg-transparent text-[13.5px] text-[#14110F] placeholder:text-[#8B847C] focus:outline-none"
              />
              {isSearchActive && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="p-1 text-[#8B847C] hover:text-[#14110F] cursor-pointer"
                  aria-label="Clear search"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* Category Filter Pills */}
          {!isSearchActive && categories.length > 1 && (
            <div className="flex gap-2 overflow-x-auto px-4 pt-3 pb-1 scrollbar-none">
              {categories.map((cat) => {
                const active = selectedCategory.toLowerCase() === cat.toLowerCase();
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`flex-shrink-0 px-4 py-2 rounded-full text-[12px] font-bold transition-all cursor-pointer ${
                      active
                        ? "bg-[#14110F] text-white border border-[#14110F]"
                        : "bg-white border border-[#ECE6DC] text-[#4A4540] hover:border-[#14110F]/30"
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          )}

          {/* Catalog Section Header */}
          <div className="px-4 pt-4 pb-3">
            {isSearchActive ? (
              <div className="space-y-0.5">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-bold text-[#14110F]">
                    {filteredProducts.length} result{filteredProducts.length === 1 ? "" : "s"} for “
                    {searchQuery}”
                  </p>
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    className="text-xs font-bold text-[#0B6B4B] hover:underline cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
                <p className="text-xs text-[#8B847C]">
                  Searching across all product names and categories.
                </p>
              </div>
            ) : (
              <div className="flex items-baseline justify-between">
                <h3 className="text-[18px] font-black text-[#14110F] tracking-tight">
                  {selectedCategory === "All" ? "All products" : selectedCategory}
                </h3>
                <span className="text-xs font-semibold text-[#8B847C]">
                  {filteredProducts.length} item{filteredProducts.length === 1 ? "" : "s"}
                </span>
              </div>
            )}
          </div>

          {/* 2-Column Product Grid */}
          <div className="px-4">
            {filteredProducts.length === 0 ? (
              <div className="p-8 text-center rounded-[22px] bg-white border border-dashed border-[#ECE6DC] space-y-2">
                <p className="text-sm font-bold text-[#14110F]">No products found</p>
                <p className="text-xs text-[#8B847C]">
                  Try searching for something else or clear the filters.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setSelectedCategory("All");
                  }}
                  className="mt-2 text-xs font-bold text-[#0B6B4B] hover:underline cursor-pointer"
                >
                  Reset all filters
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3.5">
                {filteredProducts.map((p) => {
                  const nairaPrice = (Number(p.priceKobo) / 100).toLocaleString("en-NG");
                  const imageUrl = p.images[0]?.url || "/sample-product.png";
                  const availableStock = p.stockOnHand - p.stockReserved;
                  const isPreorder = Boolean(p.isPreorder);
                  const isOutOfStock = isProductOutOfStock(p);
                  const hasVariants = p.variants && p.variants.length > 0;
                  const lowThreshold = p.lowStockThreshold ?? 3;
                  const isLowStock =
                    !isPreorder &&
                    !isOutOfStock &&
                    !hasVariants &&
                    p.trackStock &&
                    availableStock <= lowThreshold;

                  let badgeText: string | null = null;
                  let badgeClass = "bg-white/95 text-[#14110F]";
                  if (isPreorder) {
                    badgeText = "Pre-order";
                    badgeClass = "bg-indigo-600 text-white";
                  } else if (isOutOfStock) {
                    badgeText = "Out of stock";
                    badgeClass = "bg-[#14110F]/80 text-white";
                  } else if (isLowStock) {
                    badgeText = `Only ${availableStock} left`;
                    badgeClass = "bg-[#E4572E] text-white";
                  } else if (hasVariants) {
                    badgeText = `${p.variants.length} options`;
                    badgeClass = "bg-white/95 text-[#14110F] border border-[#ECE6DC]";
                  }

                  const productUrl = previewTemplate
                    ? `/s/${storeSlug}/p/${p.slug}?previewTemplate=${previewTemplate}`
                    : `/s/${storeSlug}/p/${p.slug}`;
                  const isJustAdded = justAddedId === p.id;

                  return (
                    <div
                      key={p.id}
                      className="bg-white rounded-[22px] border border-[#ECE6DC] overflow-hidden flex flex-col transition-shadow hover:shadow-[0_10px_28px_-14px_rgba(20,17,15,0.22)]"
                    >
                      {/* Uncropped Product Image Stage */}
                      <Link
                        href={productUrl}
                        className="aspect-[1/1.05] w-full bg-[#F6F2EA] relative p-2.5 flex items-center justify-center overflow-hidden group"
                      >
                        <img
                          src={imageUrl}
                          alt={p.name}
                          className={`w-full h-full object-contain rounded-xl transition-transform duration-300 group-hover:scale-105 ${
                            isOutOfStock ? "opacity-55 grayscale-[25%]" : ""
                          }`}
                        />
                        {badgeText && (
                          <span
                            className={`absolute top-2.5 left-2.5 text-[10px] font-extrabold px-2 py-0.5 rounded-lg tracking-[0.02em] shadow-2xs ${badgeClass}`}
                          >
                            {badgeText}
                          </span>
                        )}
                      </Link>

                      {/* Product Info & 1-Tap Quick Add */}
                      <div className="p-3 flex-1 flex flex-col justify-between gap-2">
                        <Link
                          href={productUrl}
                          className="text-[13px] font-bold text-[#14110F] leading-snug line-clamp-2 hover:text-[#0B6B4B] transition-colors"
                        >
                          {p.name}
                        </Link>

                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[15px] font-black tracking-tight text-[#14110F]">
                            ₦{nairaPrice}
                          </span>

                          {isOutOfStock ? null : hasVariants ? (
                            <Link
                              href={productUrl}
                              aria-label={`Choose options for ${p.name}`}
                              className="w-8 h-8 rounded-[11px] bg-[#F6F2EA] border border-[#ECE6DC] text-[#14110F] flex items-center justify-center hover:bg-[#ECE6DC] transition-colors flex-shrink-0"
                            >
                              <ChevronRight className="w-4 h-4" />
                            </Link>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleQuickAdd(p)}
                              aria-label={`Add ${p.name} to bag`}
                              className={`w-8 h-8 rounded-[11px] flex items-center justify-center active:scale-90 transition-all cursor-pointer flex-shrink-0 ${
                                isJustAdded
                                  ? "bg-[#14110F] text-[#E9B44C]"
                                  : "bg-[#0B6B4B] text-white hover:bg-[#09593E]"
                              }`}
                            >
                              {isJustAdded ? (
                                <Check className="w-4 h-4" />
                              ) : (
                                <Plus className="w-4 h-4" />
                              )}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Active Search Fallback Button */}
          {isSearchActive && (
            <div className="px-4 mt-6 space-y-3">
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="w-full py-3 px-4 rounded-2xl border border-[#ECE6DC] bg-white hover:bg-[#F6F2EA] text-[#14110F] font-bold text-xs flex items-center justify-center shadow-2xs transition-colors cursor-pointer"
              >
                Browse all {products.length} products
              </button>
              <p className="text-xs text-[#8B847C] text-center px-2">
                Looking for something specific? Message {businessName} from the contact link below.
              </p>
            </div>
          )}

          {/* Delivery Banner & WhatsApp Support */}
          {!isSearchActive && (
            <div className="px-4 mt-8 space-y-3.5">
              <div className="p-3.5 rounded-2xl bg-white border border-[#ECE6DC] flex items-start gap-3">
                <Truck className="w-4 h-4 text-[#0B6B4B] flex-shrink-0 mt-0.5" />
                <div className="text-xs leading-relaxed">
                  <p className="font-bold text-[#14110F]">
                    {city || state} delivery · 2–4 business days
                  </p>
                  <p className="text-[#8B847C]">
                    Delivery calculated at checkout.
                  </p>
                </div>
              </div>

              {cleanWhatsapp && (
                <div>
                  <a
                    href={`https://wa.me/${cleanWhatsapp}?text=${encodeURIComponent(
                      `Hello ${businessName}, I'm browsing your storefront on Ondar and have a question about a product.`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full h-12 rounded-2xl border border-[#ECE6DC] hover:bg-[#F6F2EA] bg-white text-[#14110F] font-bold text-xs flex items-center justify-center gap-2 shadow-2xs transition-colors"
                  >
                    <WhatsAppIcon className="w-4 h-4 text-[#25D366]" />
                    <span>Chat with us on WhatsApp</span>
                  </a>
                  <p className="text-xs text-[#8B847C] text-center mt-2">
                    Questions about a product? We’re happy to help.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Storefront Footer */}
          <div className="px-4">
            <StorefrontFooter
              businessName={businessName}
              storeSlug={storeSlug}
              whatsappNumber={whatsappNumber}
              phoneNumber={phoneNumber}
              instagram={instagram}
              tiktok={tiktok}
              city={city}
              state={state}
              returnPolicy={returnPolicy || undefined}
            />
          </div>
        </main>

        {/* Floating Dark Sticky Bottom Bag Bar */}
        <div
          className={`fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[440px] px-4 pb-3 z-30 pointer-events-none transition-transform duration-300 ease-out ${
            hasBagBar ? "translate-y-0" : "translate-y-[140%]"
          }`}
        >
          <div className="pointer-events-auto bg-[#14110F] text-white rounded-[20px] px-4 py-3.5 flex items-center justify-between shadow-[0_18px_40px_-10px_rgba(0,0,0,0.45)]">
            <div>
              <small className="block text-[11px] text-white/65">
                {totalCount} item{totalCount === 1 ? "" : "s"} in your bag
              </small>
              <b className="text-[16px] font-black tracking-tight">₦{subtotalNaira}</b>
            </div>
            <button
              type="button"
              onClick={() => setBagOpen(true)}
              className="bg-[#E9B44C] text-[#14110F] font-extrabold px-4 py-2.5 rounded-[13px] text-[13px] hover:brightness-105 active:scale-95 transition-all cursor-pointer"
            >
              View bag →
            </button>
          </div>
        </div>

        {/* Bottom-Sheet Bag Drawer Scrim */}
        <div
          onClick={() => setBagOpen(false)}
          aria-hidden={!bagOpen}
          className={`fixed inset-0 bg-[#14110F]/50 backdrop-blur-[3px] z-40 transition-opacity duration-250 ${
            bagOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
          }`}
        />

        {/* Bottom-Sheet Bag Drawer */}
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Your bag"
          className={`fixed left-1/2 bottom-0 w-full max-w-[440px] bg-[#FBF8F3] rounded-t-[30px] z-50 max-h-[88vh] overflow-y-auto px-5 pt-2.5 pb-6 shadow-[0_-18px_50px_rgba(20,17,15,0.28)] transition-transform duration-300 ease-out ${
            bagOpen
              ? "-translate-x-1/2 translate-y-0"
              : "-translate-x-1/2 translate-y-[105%] pointer-events-none"
          }`}
        >
          <div className="w-11 h-1.5 rounded-full bg-[#D9D2C6] mx-auto mb-3.5" />

          <div className="flex items-start justify-between gap-3 mb-4">
            <div>
              <h4 className="text-[21px] font-black tracking-tight text-[#14110F]">
                Your bag
              </h4>
              <p className="text-[12.5px] text-[#8B847C]">
                Review, change quantity, or remove anything.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setBagOpen(false)}
              aria-label="Close bag"
              className="w-8 h-8 rounded-full bg-white border border-[#ECE6DC] text-[#4A4540] flex items-center justify-center hover:text-[#14110F] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {items.length === 0 ? (
            <div className="text-center py-9 px-3 text-[#8B847C]">
              <div className="w-14 h-14 rounded-2xl bg-white border border-[#ECE6DC] flex items-center justify-center mx-auto mb-3 text-[#0B6B4B]">
                <ShoppingBag className="w-6 h-6" />
              </div>
              <p className="text-sm font-bold text-[#14110F]">Your bag is empty</p>
              <p className="text-xs mt-1">Tap + on any item to add it here.</p>
            </div>
          ) : (
            <>
              <div className="space-y-2.5">
                {items.map((item) => {
                  const lineTotal = ((item.priceKobo * item.quantity) / 100).toLocaleString(
                    "en-NG"
                  );
                  return (
                    <div
                      key={item.id}
                      className="flex items-center gap-3 bg-white border border-[#ECE6DC] rounded-[18px] p-2.5"
                    >
                      <div className="w-14 h-14 rounded-[14px] bg-[#F6F2EA] p-1 flex items-center justify-center flex-shrink-0 overflow-hidden">
                        <img
                          src={item.imageUrl || "/sample-product.png"}
                          alt={item.productName}
                          className="w-full h-full object-contain rounded-lg"
                        />
                      </div>

                      <div className="flex-1 min-w-0">
                        <p className="text-[13.5px] font-bold text-[#14110F] truncate">
                          {item.productName}
                        </p>
                        {item.variantTitle && (
                          <p className="text-[11px] text-[#8B847C] truncate">
                            {item.variantTitle}
                          </p>
                        )}
                        <p className="text-[13px] font-extrabold text-[#0B6B4B] mt-0.5">
                          ₦{lineTotal}
                        </p>
                      </div>

                      <div className="flex items-center gap-1 bg-[#F3EEE5] rounded-xl p-1 flex-shrink-0">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.id, -1)}
                          aria-label={`Decrease quantity of ${item.productName}`}
                          className="w-7 h-7 rounded-[9px] bg-white text-[#14110F] font-extrabold flex items-center justify-center shadow-2xs cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="min-w-[20px] text-center text-[13px] font-extrabold text-[#14110F]">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.id, 1)}
                          aria-label={`Increase quantity of ${item.productName}`}
                          className="w-7 h-7 rounded-[9px] bg-white text-[#14110F] font-extrabold flex items-center justify-center shadow-2xs cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        aria-label={`Remove ${item.productName}`}
                        className="w-8 h-8 rounded-[10px] text-[#E4572E] bg-[#FDECE7] flex items-center justify-center flex-shrink-0 cursor-pointer hover:brightness-95"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="bg-white border border-[#ECE6DC] rounded-[18px] px-4 py-3.5 my-4 space-y-1.5 text-[13px] text-[#4A4540]">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span className="font-bold text-[#14110F]">₦{subtotalNaira}</span>
                </div>
                <div className="flex justify-between">
                  <span>Delivery</span>
                  <span className="text-[#8B847C]">Calculated at next step</span>
                </div>
                <div className="flex justify-between">
                  <span>Have a promo code?</span>
                  <span className="font-bold text-[#0B6B4B]">Add at checkout</span>
                </div>
                <div className="flex justify-between border-t border-dashed border-[#ECE6DC] pt-2.5 mt-2 text-[16px] font-black text-[#14110F]">
                  <span>Total</span>
                  <span>₦{subtotalNaira}</span>
                </div>
              </div>

              <Link
                href={checkoutUrl}
                onClick={() => setBagOpen(false)}
                className="w-full flex items-center justify-center bg-[#0B6B4B] text-white font-extrabold text-[15px] py-4 rounded-[17px] shadow-[0_12px_24px_-10px_rgba(11,107,75,0.65)] hover:bg-[#09593E] active:scale-[0.98] transition-all"
              >
                Continue to delivery
              </Link>
            </>
          )}

          <button
            type="button"
            onClick={() => setBagOpen(false)}
            className="w-full mt-2.5 py-3 font-bold text-[13px] text-[#4A4540] hover:text-[#14110F] cursor-pointer"
          >
            Keep shopping
          </button>
        </div>

        {/* Top Quick-Add Toast */}
        <div
          aria-live="polite"
          className={`fixed top-4 left-1/2 -translate-x-1/2 bg-[#14110F] text-white text-[12.5px] font-bold px-4 py-2.5 rounded-[14px] shadow-lg z-50 whitespace-nowrap transition-transform duration-300 pointer-events-none ${
            toastMsg ? "translate-y-0" : "-translate-y-24"
          }`}
        >
          {toastMsg}
        </div>

        <StorefrontFloatingWhatsapp
          whatsappNumber={whatsappNumber}
          phoneNumber={phoneNumber}
          businessName={businessName}
          bottomOffsetClass={hasBagBar ? "bottom-24" : "bottom-6"}
        />
      </div>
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
