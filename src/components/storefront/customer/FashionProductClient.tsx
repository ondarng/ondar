"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, ShieldCheck, ShoppingBag, FileText, Clock, MessageCircle, Share2 } from "lucide-react";
import { formatToWhatsappNumber, getWhatsappChatUrl } from "@/lib/phone";
import { CartProvider, useCart } from "@/context/StorefrontCartContext";
import { ProductShareModal } from "./ProductShareModal";
import { StorefrontFloatingWhatsapp } from "../StorefrontFloatingWhatsapp";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";
import type { ProductDetailProps } from "./StorefrontProductClient";
import { getCloudinaryThumbUrl } from "@/lib/cloudinaryUrl";

export function FashionProductClient(props: ProductDetailProps) {
  return (
    <CartProvider storeSlug={props.storeSlug}>
      <FashionProductContent {...props} />
    </CartProvider>
  );
}

function FashionProductContent({
  businessName,
  storeSlug,
  logoUrl,
  city = "Lagos",
  state = "Nigeria",
  whatsappNumber,
  phoneNumber,
  returnPolicy,
  previewTemplate,
  product,
}: ProductDetailProps) {
  const router = useRouter();
  const { addItem, totalCount } = useCart();
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);

  const storeUrl = previewTemplate ? `/s/${storeSlug}?previewTemplate=${previewTemplate}` : `/s/${storeSlug}`;
  const cartUrl = previewTemplate ? `/s/${storeSlug}/cart?previewTemplate=${previewTemplate}` : `/s/${storeSlug}/cart`;

  const hasVariants = Boolean(product.variants && product.variants.length > 0);
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(
    hasVariants ? product.variants[0].id : null
  );

  const activeVariant = hasVariants
    ? product.variants.find((v) => v.id === selectedVariantId) || product.variants[0]
    : null;

  // Stock calculation
  const stockRemaining = activeVariant
    ? Math.max(0, activeVariant.stockOnHand - activeVariant.stockReserved)
    : product.trackStock
    ? Math.max(0, product.stockOnHand - product.stockReserved)
    : 99;

  const isPreorder = Boolean(product.isPreorder);
  const isOutOfStock = !isPreorder && (product.isOutOfStockManual || stockRemaining <= 0);
  const isLowStock = !isPreorder && !isOutOfStock && stockRemaining > 0 && stockRemaining <= 3;

  // Price calculation
  const currentPriceKobo = activeVariant?.priceKobo
    ? Number(activeVariant.priceKobo)
    : Number(product.priceKobo);
  const currentPriceNaira = Math.round(currentPriceKobo / 100);

  // Added to bag visual feedback & Pre-order name
  const [addedToast, setAddedToast] = useState(false);
  const [customerPreorderName, setCustomerPreorderName] = useState("");

  const handleAddToBag = () => {
    if (isOutOfStock) return;

    addItem({
      id: activeVariant ? `${product.id}-${activeVariant.id}` : product.id,
      productId: product.id,
      productName: product.name,
      productSlug: product.slug,
      imageUrl: product.images[0]?.url || "/sample-product.png",
      priceKobo: currentPriceKobo,
      variantTitle: activeVariant ? activeVariant.title : undefined,
      availableStock: stockRemaining,
    });

    setAddedToast(true);
    setTimeout(() => {
      setAddedToast(false);
    }, 2000);
  };

  const handleBuyNow = () => {
    if (isOutOfStock) return;

    addItem({
      id: activeVariant ? `${product.id}-${activeVariant.id}` : product.id,
      productId: product.id,
      productName: product.name,
      productSlug: product.slug,
      imageUrl: product.images[0]?.url || "/sample-product.png",
      priceKobo: currentPriceKobo,
      variantTitle: activeVariant ? activeVariant.title : undefined,
      availableStock: stockRemaining,
    });

    const queryParams = new URLSearchParams();
    queryParams.set("buy", product.id);
    queryParams.set("qty", "1");
    if (activeVariant) {
      queryParams.set("variant", activeVariant.id);
    }
    if (previewTemplate) {
      queryParams.set("previewTemplate", previewTemplate);
    }
    router.push(`/s/${storeSlug}/checkout?${queryParams.toString()}`);
  };

  const cleanWhatsapp = formatToWhatsappNumber(whatsappNumber || phoneNumber);

  return (
    <main className="min-h-screen bg-[#FDFDFD] text-neutral-900 pb-20 font-sans selection:bg-neutral-900 selection:text-white">
      {/* 1. TOP HEADER */}
      <header className="sticky top-0 z-30 bg-[#FDFDFD]/95 backdrop-blur-md px-4 py-3.5 flex items-center justify-between border-b border-neutral-100">
        <Link
          href={storeUrl}
          className="w-9 h-9 rounded-full bg-neutral-100 flex items-center justify-center text-neutral-700 hover:bg-neutral-200 transition-colors"
          aria-label="Back to store"
        >
          <ArrowLeft className="w-4 h-4" />
        </Link>

        <Link
          href={storeUrl}
          className="font-serif font-black text-xl tracking-[0.25em] text-neutral-900 uppercase"
        >
          {businessName}
        </Link>

        <Link
          href={cartUrl}
          className="text-xs font-bold text-neutral-900 hover:text-neutral-600 transition-colors flex items-center gap-1.5"
        >
          <span>Cart</span>
          {totalCount > 0 && (
            <span className="w-5 h-5 rounded-full bg-black text-white text-[10px] font-bold flex items-center justify-center">
              {totalCount}
            </span>
          )}
        </Link>
      </header>

      <div className="max-w-[440px] mx-auto px-4 pt-2">
        {/* 2. FULL-WIDTH PORTRAIT HERO IMAGE (aspect-[3/4]) */}
        <div className="relative aspect-[3/4] w-full bg-[#E5E7EB] overflow-hidden mb-5">
          {product.images[0]?.url ? (
            <img
              src={getCloudinaryThumbUrl(product.images[0].url, 1200)}
              alt={product.name}
              className="w-full h-full object-cover object-top"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-neutral-400 font-serif text-2xl">
              {product.name}
            </div>
          )}

          {/* Out of stock or low stock badge */}
          {isPreorder ? (
            <div className="absolute top-3 left-3 bg-indigo-900 text-white text-[10px] font-bold px-2.5 py-1 tracking-wider uppercase shadow-xs">
              Pre-order
            </div>
          ) : isOutOfStock ? (
            <div className="absolute top-3 left-3 bg-neutral-900/90 text-white text-[10px] font-bold px-2.5 py-1 tracking-wider uppercase">
              Sold out
            </div>
          ) : isLowStock ? (
            <div className="absolute top-3 left-3 bg-white/95 text-neutral-900 text-[10px] font-bold px-2.5 py-1 tracking-wider uppercase shadow-2xs">
              Only {stockRemaining} left
            </div>
          ) : null}
        </div>

        {/* 3. PRODUCT TITLE, PRICE & DESCRIPTION */}
        <div className="space-y-2 mb-6">
          {product.category && (
            <p className="text-[10px] font-mono tracking-widest text-neutral-400 uppercase">
              {product.category}
            </p>
          )}

          <div className="flex items-start justify-between gap-3">
            <div>
              <h1 className="font-serif font-black text-2xl text-neutral-900 tracking-tight">
                {product.name}
              </h1>
              <div className="flex items-center gap-3 mt-1">
                <span className="text-lg font-bold text-neutral-900">
                  ₦{currentPriceNaira.toLocaleString("en-NG")}
                </span>
                {isLowStock && (
                  <span className="text-xs font-bold text-[#B45309]">
                    Only {stockRemaining} remaining
                  </span>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsShareModalOpen(true)}
              className="px-3 py-1.5 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-800 flex items-center gap-1.5 transition-all text-xs font-bold cursor-pointer shrink-0 active:scale-95 shadow-2xs mt-1"
              aria-label="Share product"
            >
              <Share2 className="w-3.5 h-3.5 text-[#00A859]" />
              <span>Share</span>
            </button>
          </div>

          {product.isPreorder && product.preorderNote && (
            <p className="text-xs text-indigo-950 bg-indigo-50 border border-indigo-200 rounded-xl p-3 font-medium">
              {product.preorderNote}
            </p>
          )}

          {product.description && (
            <p className="text-xs text-neutral-600 leading-relaxed pt-1 whitespace-pre-line">
              {product.description}
            </p>
          )}
        </div>

        {/* 4. REAL VARIANTS (only rendered if product has real variants in database) */}
        {hasVariants && (
          <div className="mb-6">
            <label className="block text-[11px] font-black tracking-[0.12em] text-neutral-900 uppercase mb-2.5">
              Select Option
            </label>
            <div className="flex flex-wrap gap-2">
              {product.variants.map((v) => {
                const isSelected = selectedVariantId === v.id;
                const vStock = Math.max(0, v.stockOnHand - v.stockReserved);
                const vOOS = vStock <= 0;

                return (
                  <button
                    key={v.id}
                    type="button"
                    disabled={vOOS}
                    onClick={() => setSelectedVariantId(v.id)}
                    className={`px-3.5 py-2 text-xs font-bold transition-all cursor-pointer border ${
                      vOOS
                        ? "border-neutral-200 bg-neutral-100 text-neutral-400 cursor-not-allowed line-through"
                        : isSelected
                        ? "border-black bg-black text-white"
                        : "border-neutral-300 bg-white text-neutral-800 hover:border-black"
                    }`}
                  >
                    {v.title}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 5. ADD TO BAG OR PRE-ORDER CTA */}
        <div className="space-y-3 mb-8">
          {isPreorder ? (
            <div className="border border-neutral-900 bg-neutral-50 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-black tracking-widest uppercase text-neutral-900">
                  Pre-order Enquiry
                </span>
                <span className="text-[10px] font-mono tracking-wider bg-black text-white px-2 py-0.5">
                  NO PAYMENT NOW
                </span>
              </div>
              <p className="text-xs text-neutral-600 leading-relaxed font-sans">
                This item is available for pre-order. Enter your name below to register interest directly with the merchant.
              </p>
              <input
                type="text"
                value={customerPreorderName}
                onChange={(e) => setCustomerPreorderName(e.target.value)}
                placeholder="Your name (optional)"
                className="w-full h-11 px-3 border border-neutral-300 bg-white text-xs text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:border-black font-sans"
              />
              {cleanWhatsapp ? (
                <a
                  href={`https://wa.me/${cleanWhatsapp}?text=${encodeURIComponent(
                    `Hello ${businessName}! I would like to pre-order "${product.name}" (₦${currentPriceNaira.toLocaleString("en-NG")})${
                      customerPreorderName.trim() ? " - My name is " + customerPreorderName.trim() : ""
                    }.`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-4 bg-[#25D366] hover:bg-[#20ba59] text-white text-xs font-black tracking-[0.15em] uppercase flex items-center justify-center gap-2 transition-all cursor-pointer shadow-md"
                >
                  <WhatsAppIcon className="w-4 h-4 text-white" />
                  <span>PRE-ORDER ON WHATSAPP</span>
                </a>
              ) : (
                <div className="w-full py-3.5 bg-neutral-200 text-neutral-700 text-xs font-black tracking-wider uppercase text-center">
                  PRE-ORDER ONLY · GENERAL ORDERS CLOSED
                </div>
              )}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={isOutOfStock}
                  onClick={handleAddToBag}
                  className={`w-full py-4 text-xs font-black tracking-wider transition-all flex items-center justify-center gap-1.5 cursor-pointer uppercase border ${
                    isOutOfStock
                      ? "bg-neutral-100 border-neutral-200 text-neutral-400 cursor-not-allowed"
                      : "bg-white border-black text-black hover:bg-neutral-50 active:scale-[0.99]"
                  }`}
                >
                  {addedToast ? (
                    <>
                      <Check className="w-4 h-4 stroke-[3]" />
                      <span>ADDED!</span>
                    </>
                  ) : isOutOfStock ? (
                    <span>SOLD OUT</span>
                  ) : (
                    <span>ADD TO BAG</span>
                  )}
                </button>

                <button
                  type="button"
                  disabled={isOutOfStock}
                  onClick={handleBuyNow}
                  className={`w-full py-4 text-xs font-black tracking-wider transition-all flex items-center justify-center gap-1.5 cursor-pointer uppercase ${
                    isOutOfStock
                      ? "bg-neutral-200 text-neutral-400 cursor-not-allowed"
                      : "bg-black hover:bg-neutral-800 text-white shadow-md active:scale-[0.99]"
                  }`}
                >
                  <span>{isOutOfStock ? "SOLD OUT" : "BUY NOW"}</span>
                </button>
              </div>

              {cleanWhatsapp && (
                <div className="text-center">
                  <a
                    href={`https://wa.me/${cleanWhatsapp}?text=${encodeURIComponent(
                      `Hello ${businessName}! I am interested in ${product.name}${
                        activeVariant ? ` (${activeVariant.title})` : ""
                      }. Is this available?`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block text-xs font-bold text-neutral-900 hover:text-neutral-600 underline underline-offset-4"
                  >
                    Inquire on WhatsApp
                  </a>
                </div>
              )}
            </>
          )}
        </div>

        {/* 6. STORE FULFILMENT & POLICIES */}
        <div className="p-4 bg-neutral-50 border border-neutral-200 text-xs text-neutral-600 space-y-1.5">
          <div className="flex items-center gap-2 text-neutral-900 font-bold">
            <ShieldCheck className="w-4 h-4 text-neutral-900" />
            <span>Store policies & shipping</span>
          </div>
          <p>
            Pickup available in {city}, {state}. Delivery fees computed at checkout.
          </p>
          <p className="pt-1"><Link href={`/s/${storeSlug}/policies`} className="text-neutral-900 font-bold underline underline-offset-4 inline-flex items-center gap-1"><FileText className="w-3.5 h-3.5" /><span>View store policies & returns →</span></Link></p>{false && (
            <p className="text-[11px] text-neutral-500 pt-1 border-t border-neutral-200/80">
              {returnPolicy}
            </p>
          )}
        </div>

        {/* 7. FOOTER */}
        <footer className="mt-12 py-6 border-t border-neutral-100 text-center text-neutral-400 text-[11px]">
          Powered by <span className="font-bold text-neutral-600">Ondar</span>
        </footer>
      </div>

      <ProductShareModal
        isOpen={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
        product={{
          name: product.name,
          slug: product.slug,
          priceKobo: product.priceKobo,
          imageUrl: product.images[0]?.url,
          category: product.category,
        }}
        businessName={businessName}
        storeSlug={storeSlug}
        variant="fashion-editorial"
        logoUrl={logoUrl}
      />

      <StorefrontFloatingWhatsapp
        whatsappNumber={whatsappNumber}
        phoneNumber={phoneNumber}
        businessName={businessName}
        productName={product.name}
        priceNaira={currentPriceNaira}
        bottomOffsetClass="bottom-6"
      />
    </main>
  );
}
