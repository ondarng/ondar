"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, ShoppingBag, Truck, MessageCircle, Clock, ShieldCheck } from "lucide-react";
import { CONFIG } from "@/lib/config";
import { resolveStorefrontAccent } from "@/lib/storefrontTheme";
import { StorefrontHeader } from "./StorefrontHeader";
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
  tagline,
  whatsappNumber,
  phoneNumber,
  previewTemplate,
  product,
}: ProductDetailProps) {
  const router = useRouter();
  const { addItem } = useCart();
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const theme = resolveStorefrontAccent(brandColor);
  const storeUrl = previewTemplate ? `/s/${storeSlug}?previewTemplate=${previewTemplate}` : `/s/${storeSlug}`;
  const cartUrl = previewTemplate ? `/s/${storeSlug}/cart?previewTemplate=${previewTemplate}` : `/s/${storeSlug}/cart`;

  // Images
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const imagesList =
    product.images.length > 0
      ? product.images.map((img) => img.url)
      : ["/sample-product.png"];
  const currentImage = imagesList[activeImageIndex] || imagesList[0];

  // Variants
  const hasVariants = product.variants && product.variants.length > 0;
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(
    hasVariants ? product.variants[0].id : null
  );

  const selectedVariant = hasVariants
    ? product.variants.find((v) => v.id === selectedVariantId) || product.variants[0]
    : null;

  // Stock calculation
  const stockRemaining = selectedVariant
    ? Math.max(0, selectedVariant.stockOnHand - selectedVariant.stockReserved)
    : Math.max(0, product.stockOnHand - product.stockReserved);

  // Price calculation
  const unitPriceKobo = selectedVariant?.priceKobo
    ? Number(selectedVariant.priceKobo)
    : Number(product.priceKobo);
  const nairaPrice = (unitPriceKobo / 100).toLocaleString("en-NG");

  const [quantity, setQuantity] = useState(1);
  const [addedNotice, setAddedNotice] = useState(false);
  const [customerPreorderName, setCustomerPreorderName] = useState("");

  const handleAddToCart = () => {
    if (stockRemaining <= 0) return;

    addItem(
      {
        id: selectedVariant ? `${product.id}-${selectedVariant.id}` : product.id,
        productId: product.id,
        productName: product.name,
        productSlug: product.slug,
        imageUrl: currentImage,
        priceKobo: unitPriceKobo,
        variantTitle: selectedVariant ? selectedVariant.title : "Standard · Single option",
        availableStock: stockRemaining,
      },
      quantity
    );

    setAddedNotice(true);
    setTimeout(() => setAddedNotice(false), 2500);
  };

  const handleBuyNow = () => {
    if (stockRemaining <= 0) return;

    addItem(
      {
        id: selectedVariant ? `${product.id}-${selectedVariant.id}` : product.id,
        productId: product.id,
        productName: product.name,
        productSlug: product.slug,
        imageUrl: currentImage,
        priceKobo: unitPriceKobo,
        variantTitle: selectedVariant ? selectedVariant.title : "Standard · Single option",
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

  return (
    <div className="min-h-screen bg-[#E9E4DA] antialiased text-[#14110F] flex justify-center selection:bg-[#0B6B4B]/20 selection:text-[#0B6B4B]">
      <div className="w-full max-w-[440px] bg-[#FBF8F3] min-h-screen flex flex-col justify-between shadow-[0_0_80px_rgba(0,0,0,0.1)]">
      <div>
        {/* Top Header */}
        <StorefrontHeader
          businessName={businessName}
          storeSlug={storeSlug}
          city={city}
          logoUrl={logoUrl}
          brandColor={brandColor}
          subtitle={tagline || "Everyday pieces, thoughtfully chosen"}
          previewTemplate={previewTemplate}
          onShare={() => setIsShareModalOpen(true)}
        />

        <main className="w-full px-4 pb-10">
          {/* Back to shop */}
          <div className="py-3">
            <Link
              href={storeUrl}
              className="inline-flex items-center gap-1 text-xs font-extrabold text-[#0B6B4B] hover:underline cursor-pointer"
            >
              <span className="text-base leading-none">←</span>
              <span>Back to shop</span>
            </Link>
          </div>

          {/* Product Hero Image */}
          <div className="w-full aspect-[4/5] rounded-[24px] bg-neutral-100 overflow-hidden border border-[#ECE6DC]">
            <img
              src={currentImage}
              alt={product.name}
              className="w-full h-full object-cover"
            />
          </div>

          {/* Image Thumbnails if more than 1 */}
          {imagesList.length > 1 && (
            <div className="flex items-center gap-2 mt-2.5 overflow-x-auto pb-1">
              {imagesList.map((url, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActiveImageIndex(idx)}
                  className={`w-13 h-13 rounded-xl bg-[#F6F1E8] p-1 overflow-hidden border-2 transition-all cursor-pointer shrink-0 ${
                    activeImageIndex === idx
                      ? "border-[#0B6B4B]"
                      : "border-[#ECE6DC] opacity-65 hover:opacity-100"
                  }`}
                >
                  <img src={url} alt={`Thumbnail ${idx + 1}`} className="w-full h-full object-contain rounded-lg" />
                </button>
              ))}
            </div>
          )}

          {/* Stock Badge & Category */}
          <div className="flex items-center justify-between mt-4">
            {product.isPreorder ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-bold">
                <Clock className="w-3.5 h-3.5" />
                <span>Pre-order</span>
              </span>
            ) : stockRemaining > 0 && stockRemaining <= 10 ? (
              <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-[#FEF3C7] text-[#92400E] text-xs font-semibold">
                Only {stockRemaining} left
              </span>
            ) : stockRemaining > 10 ? (
              <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-[#E8F8EF] text-[#00A859] text-xs font-semibold">
                In stock
              </span>
            ) : (
              <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-gray-100 text-gray-500 text-xs font-semibold">
                Sold out
              </span>
            )}
            {product.category && product.category.trim().toLowerCase() !== "general" ? (
              <span className="text-xs font-semibold text-[#8B847C]">
                {product.category}
              </span>
            ) : null}
          </div>

          {product.isPreorder && product.preorderNote && (
            <div className="mt-3 p-3 bg-indigo-50/70 border border-indigo-100 rounded-xl text-xs text-indigo-900 leading-relaxed font-medium">
              {product.preorderNote}
            </div>
          )}

          {/* Product Title, Price & Share */}
          <div className="flex items-start justify-between gap-3 mt-2.5">
            <div>
              <h1 className="text-2xl font-bold text-gray-900 tracking-tight">
                {product.name}
              </h1>
              <p className="text-2xl font-bold text-gray-900 tracking-tight mt-1">
                ₦{nairaPrice}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsShareModalOpen(true)}
              className="px-3 py-2 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-800 flex items-center gap-1.5 transition-all text-xs font-bold cursor-pointer shrink-0 mt-1 active:scale-95 shadow-2xs"
              aria-label="Share product"
            >
              <Share2 className="w-3.5 h-3.5 text-[#00A859]" />
              <span>Share</span>
            </button>
          </div>

          {/* Description */}
          {product.description && (
            <p className="text-sm text-gray-600 leading-relaxed mt-2.5 whitespace-pre-line">
              {product.description}
            </p>
          )}

          {/* Variant Selector if product has variants */}
          {hasVariants && (
            <div className="mt-4 pt-3 border-t border-gray-100">
              <label className="text-xs font-bold text-gray-700 block mb-2">
                Select Option:
              </label>
              <div className="flex flex-wrap gap-2">
                {product.variants.map((v) => {
                  const isSelected = v.id === selectedVariantId;
                  const vStock = Math.max(0, v.stockOnHand - v.stockReserved);
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => {
                        setSelectedVariantId(v.id);
                        setQuantity(1);
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-all cursor-pointer ${
                        isSelected
                          ? "border-[#00A859] bg-[#E8F8EF] text-[#00A859] font-bold"
                          : "border-gray-200 text-gray-700 hover:border-gray-300"
                      }`}
                    >
                      {v.title} {vStock <= 0 ? "(Sold out)" : ""}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Divider */}
          <div className="border-t border-gray-100 my-4" />

          {/* Quantity Row */}
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-gray-900">Quantity</p>
              <p className="text-xs text-gray-500 mt-0.5">
                {selectedVariant ? selectedVariant.title : "Standard · Single option"}
              </p>
            </div>
            <div className="border border-gray-200 rounded-xl px-3 py-1 flex items-center gap-4 bg-white">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                disabled={quantity <= 1}
                className="text-gray-700 hover:text-gray-900 font-bold text-lg disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer p-0.5"
                aria-label="Decrease quantity"
              >
                –
              </button>
              <span className="text-sm font-bold text-gray-900 w-4 text-center">
                {quantity}
              </span>
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.min(stockRemaining || 10, q + 1))}
                disabled={quantity >= (stockRemaining || 10)}
                className="text-gray-700 hover:text-gray-900 font-bold text-lg disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer p-0.5"
                aria-label="Increase quantity"
              >
                +
              </button>
            </div>
          </div>

          {/* Trust Chips & Delivery Note */}
          <div className="flex flex-wrap gap-1.5 mt-4">
            <span className="inline-flex items-center gap-1 bg-white border border-[#ECE6DC] rounded-full px-2.5 py-1 text-[11px] font-semibold text-[#4A4540]">
              <ShieldCheck className="w-3 h-3" style={{ color: theme.accentHex }} />
              Pay by bank transfer
            </span>
            <span className="inline-flex items-center gap-1 bg-white border border-[#ECE6DC] rounded-full px-2.5 py-1 text-[11px] font-semibold text-[#4A4540]">
              <Clock className="w-3 h-3" style={{ color: theme.accentHex }} />
              Item reserved for {CONFIG.HOLD_HOURS} hours
            </span>
            <span className="inline-flex items-center gap-1 bg-white border border-[#ECE6DC] rounded-full px-2.5 py-1 text-[11px] font-semibold text-[#4A4540]">
              <MessageCircle className="w-3 h-3" style={{ color: theme.accentHex }} />
              Send proof on WhatsApp
            </span>
          </div>

          <div className="flex items-start gap-2.5 mt-3">
            <Truck className="w-4 h-4 flex-shrink-0 mt-0.5 stroke-[2]" style={{ color: theme.accentHex }} />
            <p className="text-xs text-[#4A4540] leading-snug">
              Delivery in {city || "your area"} or free pickup. Choose at checkout.
            </p>
          </div>

          {/* Success Toast */}
          {addedNotice && (
            <div className="mt-4 p-3 rounded-xl bg-[#E8F8EF] border border-[#A7F3D0] flex items-center justify-between text-xs text-[#00A859] font-bold animate-in fade-in">
              <div className="flex items-center gap-2">
                <Check className="w-4 h-4 stroke-[3]" />
                <span>Added to cart!</span>
              </div>
              <Link href={cartUrl} className="underline hover:text-[#008f4c]">
                View cart
              </Link>
            </div>
          )}
        </main>
      </div>

      {/* Sticky Bottom Bar */}
      <div className="sticky bottom-0 left-0 right-0 z-20 bg-[#FBF8F3]/95 backdrop-blur-md border-t border-[#ECE6DC] shadow-[0_-4px_16px_rgba(20,17,15,0.06)]">
        <div className="w-full p-4">
          {product.isPreorder ? (
            <div className="space-y-3">
              <div className="rounded-2xl bg-indigo-50/80 border border-indigo-200 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-indigo-700" />
                    <span className="text-xs font-bold text-indigo-950">Pre-order Item</span>
                  </div>
                  <span className="text-[11px] font-bold text-indigo-700 bg-white px-2 py-0.5 rounded-full border border-indigo-100">
                    ₦{nairaPrice}
                  </span>
                </div>
                <p className="text-[11px] text-indigo-800 leading-snug">
                  This product is open for pre-order without immediate payment. You can enter your name below to reserve or message the merchant directly.
                </p>
                <input
                  type="text"
                  value={customerPreorderName}
                  onChange={(e) => setCustomerPreorderName(e.target.value)}
                  placeholder="Your name (optional)"
                  className="w-full h-10 px-3 rounded-xl border border-indigo-200 bg-white text-xs text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:border-indigo-600 transition-colors"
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
                    className="w-full h-11 bg-[#25D366] hover:bg-[#20ba59] text-white font-bold rounded-xl text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-xs"
                  >
                    <WhatsAppIcon className="w-4 h-4 text-white" />
                    <span>Pre-order on WhatsApp</span>
                  </a>
                ) : (
                  <div className="w-full h-11 bg-indigo-100/70 border border-indigo-200 text-indigo-900 font-bold rounded-xl text-xs flex items-center justify-center">
                    Pre-order Only · General checkout disabled
                  </div>
                )}
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm text-gray-600 font-normal">
                  {quantity} {quantity === 1 ? "item" : "items"}
                </span>
                <span className="text-xl font-bold text-gray-900">
                  ₦{totalPrice}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleAddToCart}
                  disabled={stockRemaining <= 0}
                  className="w-full border border-[#ECE6DC] bg-white hover:bg-[#F6F1E8] disabled:bg-gray-100 disabled:text-gray-400 disabled:cursor-not-allowed text-[#14110F] font-extrabold rounded-[15px] py-3.5 flex items-center justify-center gap-1.5 cursor-pointer transition-colors text-xs"
                >
                  <ShoppingBag className="w-4 h-4 stroke-[2] text-[#0B6B4B]" />
                  <span>{addedNotice ? "Added! ✓" : "Add to bag"}</span>
                </button>

                <button
                  type="button"
                  onClick={handleBuyNow}
                  disabled={stockRemaining <= 0}
                  className="w-full bg-[#0B6B4B] hover:bg-[#09593E] disabled:bg-gray-300 disabled:cursor-not-allowed text-white font-extrabold rounded-[15px] py-3.5 flex items-center justify-center gap-1.5 cursor-pointer transition-colors shadow-[0_10px_22px_-10px_rgba(11,107,75,0.65)] active:scale-[0.99] text-xs"
                >
                  <span>{stockRemaining <= 0 ? "Sold out" : "Buy now"}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setIsShareModalOpen(true)}
                className="w-full mt-2.5 py-2.5 rounded-xl border border-neutral-200 hover:bg-neutral-50 text-neutral-700 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5 text-[#00A859]" />
                <span>Share product card</span>
              </button>
            </>
          )}

          <p className="text-xs text-gray-400 text-center mt-3">
            Checkout powered by ondar
          </p>
        </div>
      </div>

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
    </div>
  );
}
