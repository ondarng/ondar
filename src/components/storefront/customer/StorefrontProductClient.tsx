"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Clock, Minus, Plus } from "lucide-react";
import { handleProductImageError } from "@/lib/productImageUrl";
import { CONFIG } from "@/lib/config";
import { resolveStorefrontAccent } from "@/lib/storefrontTheme";
import { StorefrontHeader } from "./StorefrontHeader";
import { StorefrontFooter } from "./StorefrontFooter";
import { CartProvider, useCart } from "@/context/StorefrontCartContext";
import { ProductShareModal } from "./ProductShareModal";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";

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
  previewTemplate,
  product,
}: ProductDetailProps) {
  const router = useRouter();
  const { addItem } = useCart();
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const theme = resolveStorefrontAccent(brandColor);

  const storeUrl = previewTemplate
    ? `/s/${storeSlug}?previewTemplate=${previewTemplate}`
    : `/s/${storeSlug}`;
  const cartUrl = previewTemplate
    ? `/s/${storeSlug}/cart?previewTemplate=${previewTemplate}`
    : `/s/${storeSlug}/cart`;

  // Images
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const hasRealImages = product.images && product.images.length > 0;
  const imagesList = hasRealImages ? product.images.map((img) => img.url) : [];
  const currentImage = imagesList[activeImageIndex] || imagesList[0] || "/sample-product.png";

  // Variants
  const hasVariants = Boolean(product.variants && product.variants.length > 0);
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(() => {
    if (!hasVariants) return null;
    const firstInStock = product.variants.find((v) => v.stockOnHand - v.stockReserved > 0);
    return (firstInStock || product.variants[0]).id;
  });

  const selectedVariant = hasVariants
    ? product.variants.find((v) => v.id === selectedVariantId) || product.variants[0]
    : null;

  // Stock calculation
  const rawRemaining = selectedVariant
    ? Math.max(0, selectedVariant.stockOnHand - selectedVariant.stockReserved)
    : Math.max(0, product.stockOnHand - product.stockReserved);

  const isSoldOut =
    !product.isPreorder &&
    (product.isOutOfStockManual || (product.trackStock && rawRemaining <= 0));
  const stockRemaining = isSoldOut ? 0 : product.trackStock ? rawRemaining : 99;

  // Price calculation
  const unitPriceKobo = selectedVariant?.priceKobo
    ? Number(selectedVariant.priceKobo)
    : Number(product.priceKobo);
  const nairaPrice = (unitPriceKobo / 100).toLocaleString("en-NG");

  const [quantity, setQuantity] = useState(1);
  const [addedNotice, setAddedNotice] = useState(false);
  const [customerPreorderName, setCustomerPreorderName] = useState("");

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
        variantTitle: selectedVariant ? selectedVariant.title : undefined,
        availableStock: stockRemaining,
      },
      quantity
    );

    setAddedNotice(true);
    setTimeout(() => setAddedNotice(false), 2500);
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
        variantTitle: selectedVariant ? selectedVariant.title : undefined,
        availableStock: stockRemaining,
      },
      quantity
    );

    const queryParams = new URLSearchParams();
    queryParams.set("buy", product.id);
    queryParams.set("qty", String(quantity));
    if (selectedVariant) {
      queryParams.set("variant", selectedVariant.id);
    }
    if (previewTemplate) {
      queryParams.set("previewTemplate", previewTemplate);
    }
    router.push(`/s/${storeSlug}/checkout?${queryParams.toString()}`);
  };

  const totalPrice = ((unitPriceKobo * quantity) / 100).toLocaleString("en-NG");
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
          onShare={() => setIsShareModalOpen(true)}
        />

        <main className="w-full max-w-4xl mx-auto px-4 sm:px-6 pt-3 pb-28 md:pb-16">
          <div className="flex items-center justify-between mb-3">
            <Link
              href={storeUrl}
              className="h-11 pr-4 inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-700 hover:text-neutral-950"
            >
              <span>← Back to shop</span>
            </Link>
            {showCategory ? (
              <span className="text-xs font-semibold text-neutral-500">
                {product.category}
              </span>
            ) : null}
          </div>

          <div className="grid md:grid-cols-2 gap-6 md:gap-10 items-start">
            {/* Left: 4:5 Hero Image + Thumbnails */}
            <div>
              <div className="w-full aspect-[4/5] rounded-2xl overflow-hidden bg-[#F4F4F2] border border-neutral-200/60">
                {hasRealImages ? (
                  <img
                    src={currentImage}
                    alt={product.name}
                    width={400}
                    height={500}
                    decoding="async"
                    onError={handleProductImageError}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-[#F4F4F2] flex flex-col items-center justify-center text-neutral-400">
                    <span className="text-2xl font-bold tracking-tight text-neutral-500">
                      {getProductInitials(product.name)}
                    </span>
                    <span className="text-xs text-neutral-400 mt-1">{businessName}</span>
                  </div>
                )}
              </div>

              {imagesList.length > 1 && (
                <div className="flex items-center gap-2 mt-3 overflow-x-auto pb-1">
                  {imagesList.map((url, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setActiveImageIndex(idx)}
                      style={
                        activeImageIndex === idx
                          ? { borderColor: theme.accentHex }
                          : undefined
                      }
                      className={`w-14 h-16 rounded-xl bg-[#F4F4F2] overflow-hidden border-2 transition-opacity cursor-pointer shrink-0 ${
                        activeImageIndex === idx
                          ? "opacity-100"
                          : "border-neutral-200 opacity-65 hover:opacity-100"
                      }`}
                    >
                      <img
                        src={url}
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

            {/* Right: Product Info, Variants, Quantity, Delivery Card */}
            <div className="space-y-5">
              <div>
                <h1 className="text-xl sm:text-2xl font-bold text-neutral-950 leading-snug">
                  {product.name}
                </h1>
                <div className="mt-2 flex flex-wrap items-center gap-3">
                  <span className="text-xl sm:text-2xl font-extrabold text-neutral-950 tabular-nums">
                    ₦{nairaPrice}
                  </span>
                  {product.isPreorder ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold">
                      <Clock className="w-3.5 h-3.5" />
                      <span>Pre-order</span>
                    </span>
                  ) : isSoldOut ? (
                    <span className="px-2.5 py-0.5 rounded-full bg-neutral-100 text-neutral-500 text-xs font-semibold">
                      Sold out
                    </span>
                  ) : product.trackStock && rawRemaining <= (product.lowStockThreshold ?? 5) ? (
                    <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 text-xs font-semibold">
                      Only {rawRemaining} left
                    </span>
                  ) : (
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 text-xs font-semibold">
                      In stock
                    </span>
                  )}
                </div>
              </div>

              {product.isPreorder && product.preorderNote && (
                <div className="p-3.5 bg-indigo-50/70 border border-indigo-100 rounded-xl text-xs text-indigo-900 leading-relaxed font-medium">
                  {product.preorderNote}
                </div>
              )}

              {hasVariants && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold uppercase tracking-wide text-neutral-500">
                      Select option
                    </span>
                    {selectedVariant && (
                      <span className="text-xs font-semibold text-neutral-900">
                        {selectedVariant.title}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {product.variants.map((v) => {
                      const isSelected = v.id === selectedVariantId;
                      const vStock = product.trackStock
                        ? Math.max(0, v.stockOnHand - v.stockReserved)
                        : 99;
                      return (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => {
                            setSelectedVariantId(v.id);
                            setQuantity(1);
                          }}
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
                          {v.title}
                          {vStock <= 0 ? " (Sold out)" : ""}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {!product.isPreorder && !isSoldOut && (
                <div className="flex items-center justify-between pt-1">
                  <span className="text-xs font-bold uppercase tracking-wide text-neutral-500">
                    Quantity
                  </span>
                  <div className="flex items-center border border-neutral-200 rounded-xl h-11 bg-white">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      disabled={quantity <= 1}
                      aria-label="Decrease quantity"
                      className="w-11 h-11 flex items-center justify-center text-neutral-700 disabled:opacity-30 cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-8 text-center text-sm font-bold tabular-nums">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.min(stockRemaining || 10, q + 1))}
                      disabled={quantity >= (stockRemaining || 10)}
                      aria-label="Increase quantity"
                      className="w-11 h-11 flex items-center justify-center text-neutral-700 disabled:opacity-30 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}

              {product.description && (
                <p className="text-sm text-neutral-600 leading-relaxed whitespace-pre-line">
                  {product.description}
                </p>
              )}

              {/* Delivery & Reservation Info Card */}
              <div className="rounded-2xl bg-[#FAF9F6] border border-neutral-200/80 p-4 space-y-1.5 text-xs text-neutral-600">
                <div className="font-semibold text-neutral-900">Delivery &amp; reservation</div>
                <div>· Delivery in {city || "your area"} &amp; nationwide, or store pickup</div>
                <div>· Pay directly to {businessName} by bank transfer</div>
                <div>
                  · Stock is reserved for {CONFIG.HOLD_HOURS} hours while you complete your transfer
                </div>
              </div>

              {addedNotice && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between text-xs text-emerald-800 font-semibold">
                  <div className="flex items-center gap-2">
                    <Check className="w-4 h-4 stroke-[2.5]" />
                    <span>Added to bag</span>
                  </div>
                  <Link href={cartUrl} className="underline font-bold">
                    View bag
                  </Link>
                </div>
              )}
            </div>
          </div>
        </main>
      </div>

      {/* Sticky Bottom CTA Bar */}
      <div className="sticky bottom-0 left-0 right-0 z-20 bg-white/95 backdrop-blur-md border-t border-neutral-200">
        <div className="w-full max-w-4xl mx-auto px-4 sm:px-6 py-3.5">
          {product.isPreorder ? (
            <div className="space-y-2.5">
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
                    `Hello ${businessName}, I would like to pre-order "${product.name}" (₦${nairaPrice})${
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
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center justify-between sm:block">
                <span className="text-xs text-neutral-500">
                  {quantity} {quantity === 1 ? "item" : "items"}
                </span>
                <div className="text-lg font-extrabold text-neutral-950 tabular-nums">
                  ₦{totalPrice}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:w-80">
                <button
                  type="button"
                  onClick={handleAddToCart}
                  disabled={isSoldOut}
                  className="h-12 rounded-xl border border-neutral-300 bg-white hover:bg-neutral-50 disabled:opacity-40 disabled:cursor-not-allowed text-neutral-900 text-sm font-bold cursor-pointer"
                >
                  {addedNotice ? "Added ✓" : "Add to bag"}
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
                  className="h-12 rounded-xl disabled:bg-neutral-300 disabled:text-neutral-500 disabled:cursor-not-allowed text-sm font-bold cursor-pointer"
                >
                  {isSoldOut ? "Sold out" : "Buy now"}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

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
          priceKobo: product.priceKobo,
          imageUrl: currentImage,
          category: product.category,
        }}
        businessName={businessName}
        storeSlug={storeSlug}
      />
    </div>
  );
}
