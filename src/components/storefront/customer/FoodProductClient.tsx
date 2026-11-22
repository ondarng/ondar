"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, Minus, Plus, ShieldCheck, UtensilsCrossed, FileText, Clock, MessageCircle, Share2 } from "lucide-react";
import { formatToWhatsappNumber, getWhatsappChatUrl } from "@/lib/phone";
import { CartProvider, useCart } from "@/context/StorefrontCartContext";
import { ProductShareModal } from "./ProductShareModal";
import { StorefrontFloatingWhatsapp } from "../StorefrontFloatingWhatsapp";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";
import type { ProductDetailProps } from "./StorefrontProductClient";

export function FoodProductClient(props: ProductDetailProps) {
  return (
    <CartProvider storeSlug={props.storeSlug}>
      <FoodProductContent {...props} />
    </CartProvider>
  );
}

function FoodProductContent({
  businessName,
  storeSlug,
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

  // Price calculation
  const unitPriceKobo = activeVariant?.priceKobo
    ? Number(activeVariant.priceKobo)
    : Number(product.priceKobo);
  const unitPriceNaira = Math.round(unitPriceKobo / 100);

  // Quantity Stepper & Pre-order
  const [quantity, setQuantity] = useState(1);
  const totalPriceNaira = unitPriceNaira * quantity;
  const [customerPreorderName, setCustomerPreorderName] = useState("");

  // Added visual feedback
  const [addedToast, setAddedToast] = useState(false);

  const handleAddToOrder = () => {
    if (isOutOfStock) return;

    addItem(
      {
        id: activeVariant ? `${product.id}-${activeVariant.id}` : product.id,
        productId: product.id,
        productName: product.name,
        productSlug: product.slug,
        imageUrl: product.images[0]?.url || "/sample-product.png",
        priceKobo: unitPriceKobo,
        variantTitle: activeVariant ? activeVariant.title : undefined,
        availableStock: stockRemaining,
      },
      quantity
    );

    setAddedToast(true);
    setTimeout(() => {
      setAddedToast(false);
    }, 2000);
  };

  const handleBuyNow = () => {
    if (isOutOfStock) return;

    addItem(
      {
        id: activeVariant ? `${product.id}-${activeVariant.id}` : product.id,
        productId: product.id,
        productName: product.name,
        productSlug: product.slug,
        imageUrl: product.images[0]?.url || "/sample-product.png",
        priceKobo: unitPriceKobo,
        variantTitle: activeVariant ? activeVariant.title : undefined,
        availableStock: stockRemaining,
      },
      quantity
    );

    const queryParams = new URLSearchParams();
    queryParams.set("buy", product.id);
    queryParams.set("qty", String(quantity));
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
    <main className="min-h-screen bg-[#FDFDFD] text-neutral-900 pb-20 font-sans selection:bg-[#BA3C1D] selection:text-white">
      {/* 1. TOP HEADER */}
      <header className="sticky top-0 z-30 bg-[#FDFDFD]/95 backdrop-blur-md px-4 py-3.5 flex items-center justify-between border-b border-neutral-100">
        <Link
          href={storeUrl}
          className="w-9 h-9 rounded-full bg-neutral-100 flex items-center justify-center text-neutral-700 hover:bg-neutral-200 transition-colors"
          aria-label="Back to menu"
        >
          <ArrowLeft className="w-4 h-4" />
        </Link>

        <Link
          href={storeUrl}
          className="font-serif font-black text-xl text-neutral-900 tracking-tight"
        >
          {businessName}
        </Link>

        <Link
          href={cartUrl}
          className="text-xs font-bold text-neutral-900 hover:text-neutral-600 transition-colors flex items-center gap-1.5"
        >
          <span>Cart</span>
          {totalCount > 0 && (
            <span className="w-5 h-5 rounded-full bg-[#BA3C1D] text-white text-[10px] font-bold flex items-center justify-center">
              {totalCount}
            </span>
          )}
        </Link>
      </header>

      <div className="max-w-[440px] mx-auto px-4 pt-2">
        {/* 2. FOOD PHOTO */}
        <div className="relative aspect-[16/10] w-full bg-[#FCE7D2]/40 rounded-2xl overflow-hidden mb-5 border border-neutral-100">
          {product.images[0]?.url ? (
            <img
              src={product.images[0].url}
              alt={product.name}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-neutral-400">
              <UtensilsCrossed className="w-10 h-10 text-[#BA3C1D]/40" />
            </div>
          )}

          {isPreorder ? (
            <div className="absolute top-3 left-3 bg-indigo-600 text-white text-[10px] font-bold px-2.5 py-1 rounded-md tracking-wider uppercase shadow-xs">
              Pre-order
            </div>
          ) : isOutOfStock ? (
            <div className="absolute top-3 left-3 bg-neutral-900/90 text-white text-[10px] font-bold px-2.5 py-1 rounded-md tracking-wider uppercase">
              Sold out
            </div>
          ) : null}
        </div>

        {/* 3. DISH TITLE & DESCRIPTION */}
        <div className="space-y-1.5 mb-6">
          {product.category && (
            <span className="text-[10px] font-mono tracking-wider text-[#BA3C1D] uppercase font-bold">
              {product.category}
            </span>
          )}

          <div className="flex items-start justify-between gap-3">
            <div>
              <h1 className="font-serif font-black text-2xl text-neutral-900 tracking-tight">
                {product.name}
              </h1>
              <p className="text-base font-bold text-neutral-900 pt-0.5">
                ₦{unitPriceNaira.toLocaleString("en-NG")}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsShareModalOpen(true)}
              className="px-3 py-1.5 rounded-xl bg-orange-50 hover:bg-orange-100 text-[#BA3C1D] border border-orange-200/60 flex items-center gap-1.5 transition-all text-xs font-bold cursor-pointer shrink-0 active:scale-95 shadow-2xs mt-1"
              aria-label="Share dish"
            >
              <Share2 className="w-3.5 h-3.5 text-[#BA3C1D]" />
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

        {/* 4. REAL VARIANTS (if configured by merchant) */}
        {hasVariants && (
          <div className="mb-6">
            <label className="block text-xs font-bold text-neutral-900 mb-2">
              Select Option
            </label>
            <div className="grid grid-cols-2 gap-2">
              {product.variants.map((v) => {
                const isSelected = selectedVariantId === v.id;
                const vStock = Math.max(0, v.stockOnHand - v.stockReserved);
                const vOOS = vStock <= 0;
                const vPriceNaira = v.priceKobo
                  ? Math.round(Number(v.priceKobo) / 100)
                  : unitPriceNaira;

                return (
                  <button
                    key={v.id}
                    type="button"
                    disabled={vOOS}
                    onClick={() => setSelectedVariantId(v.id)}
                    className={`p-3 rounded-xl text-xs font-bold transition-all cursor-pointer border text-left ${
                      vOOS
                        ? "border-neutral-200 bg-neutral-100 text-neutral-400 cursor-not-allowed line-through"
                        : isSelected
                        ? "border-[#BA3C1D] bg-[#FCE7D2]/40 text-[#BA3C1D]"
                        : "border-neutral-200 bg-white text-neutral-800 hover:border-neutral-300"
                    }`}
                  >
                    <div>{v.title}</div>
                    <div className="text-[11px] text-neutral-500 font-normal mt-0.5">
                      ₦{vPriceNaira.toLocaleString("en-NG")}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 5. PRE-ORDER ENQUIRY OR QUANTITY STEPPER + ORDER CTA */}
        {isPreorder ? (
          <div className="rounded-2xl border border-[#BA3C1D]/30 bg-[#FCE7D2]/40 p-4 space-y-3 mb-8">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-neutral-900">
                Pre-order Reservation
              </span>
              <span className="text-[10px] font-bold text-[#BA3C1D] bg-white px-2 py-0.5 rounded-full border border-[#BA3C1D]/20">
                NO PAYMENT NOW
              </span>
            </div>
            <p className="text-xs text-neutral-600 leading-relaxed">
              This meal or item is available for pre-order. You can leave your name below to reserve or message us directly on WhatsApp.
            </p>
            <input
              type="text"
              value={customerPreorderName}
              onChange={(e) => setCustomerPreorderName(e.target.value)}
              placeholder="Your name (optional)"
              className="w-full h-11 px-3 rounded-xl border border-neutral-300 bg-white text-xs text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:border-[#BA3C1D]"
            />
            {cleanWhatsapp ? (
              <a
                href={`https://wa.me/${cleanWhatsapp}?text=${encodeURIComponent(
                  `Hello ${businessName}! I would like to pre-order "${product.name}" (₦${unitPriceNaira.toLocaleString("en-NG")})${
                    customerPreorderName.trim() ? " - My name is " + customerPreorderName.trim() : ""
                  }.`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-3.5 rounded-2xl bg-[#25D366] hover:bg-[#20ba59] text-white text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-md"
              >
                <WhatsAppIcon className="w-4 h-4 text-white" />
                <span>Pre-order on WhatsApp</span>
              </a>
            ) : (
              <div className="w-full py-3 bg-neutral-200 text-neutral-700 text-xs font-bold rounded-xl text-center">
                Pre-order Only · General ordering disabled
              </div>
            )}
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between p-3.5 rounded-2xl bg-neutral-100/80 mb-6">
          <span className="text-xs font-bold text-neutral-800">Quantity</span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              disabled={quantity <= 1 || isOutOfStock}
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              className="w-8 h-8 rounded-full bg-white shadow-2xs flex items-center justify-center text-neutral-700 disabled:opacity-30 disabled:cursor-not-allowed hover:bg-neutral-50 cursor-pointer"
              aria-label="Decrease quantity"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="font-bold text-sm text-neutral-900 w-4 text-center">
              {quantity}
            </span>
            <button
              type="button"
              disabled={isOutOfStock || quantity >= stockRemaining}
              onClick={() => setQuantity((q) => Math.min(stockRemaining, q + 1))}
              className="w-8 h-8 rounded-full bg-white shadow-2xs flex items-center justify-center text-neutral-700 disabled:opacity-30 disabled:cursor-not-allowed hover:bg-neutral-50 cursor-pointer"
              aria-label="Increase quantity"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* 6. ADD TO ORDER CTA BUTTON */}
        <div className="space-y-3 mb-8">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={isOutOfStock}
              onClick={handleAddToOrder}
              className={`w-full py-3.5 rounded-2xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer border ${
                isOutOfStock
                  ? "bg-neutral-100 border-neutral-200 text-neutral-400 cursor-not-allowed"
                  : "bg-white border-[#BA3C1D] text-[#BA3C1D] hover:bg-orange-50 active:scale-[0.99]"
              }`}
            >
              {addedToast ? (
                <>
                  <Check className="w-4 h-4 stroke-[3]" />
                  <span>Added!</span>
                </>
              ) : isOutOfStock ? (
                <span>Sold out</span>
              ) : (
                <span>Add to order</span>
              )}
            </button>

            <button
              type="button"
              disabled={isOutOfStock}
              onClick={handleBuyNow}
              className={`w-full py-3.5 rounded-2xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-md active:scale-[0.99] ${
                isOutOfStock
                  ? "bg-neutral-200 text-neutral-400 cursor-not-allowed"
                  : "bg-[#BA3C1D] hover:bg-[#A33014] text-white"
              }`}
            >
              <span>{isOutOfStock ? "Sold out" : "Buy Now"}</span>
            </button>
          </div>

          {cleanWhatsapp && (
            <div className="text-center">
              <a
                href={`https://wa.me/${cleanWhatsapp}?text=${encodeURIComponent(
                  `Hello ${businessName}! I am inquiring about ${product.name}${
                    activeVariant ? ` (${activeVariant.title})` : ""
                  }.`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block text-xs font-bold text-[#BA3C1D] hover:opacity-80 underline underline-offset-4"
              >
                Inquire on WhatsApp
              </a>
            </div>
          )}
        </div>
      </>
    )}

        {/* 7. STORE POLICIES */}
        <div className="p-4 rounded-2xl bg-neutral-50 border border-neutral-200 text-xs text-neutral-600 space-y-1.5">
          <div className="flex items-center gap-2 text-neutral-900 font-bold">
            <ShieldCheck className="w-4 h-4 text-[#BA3C1D]" />
            <span>Fulfilment & Policies</span>
          </div>
          <p>
            Pickup available in {city}, {state}. Delivery fees computed at checkout.
          </p>
          <p className="pt-1"><Link href={`/s/${storeSlug}/policies`} className="text-[#BA3C1D] font-bold underline underline-offset-4 inline-flex items-center gap-1"><FileText className="w-3.5 h-3.5" /><span>View store policies & delivery terms →</span></Link></p>{false && (
            <p className="text-[11px] text-neutral-500 pt-1 border-t border-neutral-200/80">
              {returnPolicy}
            </p>
          )}
        </div>

        {/* 8. FOOTER */}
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
      />

      <StorefrontFloatingWhatsapp
        whatsappNumber={whatsappNumber}
        phoneNumber={phoneNumber}
        businessName={businessName}
        productName={product.name}
        priceNaira={unitPriceNaira}
        bottomOffsetClass="bottom-6"
      />
    </main>
  );
}
