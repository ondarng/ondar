"use client";

import React from "react";
import Link from "next/link";
import { handleProductImageError } from "@/lib/productImageUrl";
import { ArrowLeft, ArrowRight, ShoppingBag, Truck, Minus, Plus, X } from "lucide-react";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";
import { getWhatsappChatUrl } from "@/lib/phone";
import { StorefrontHeader } from "./StorefrontHeader";
import { resolveStorefrontAccent } from "@/lib/storefrontTheme";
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
  returnPolicy?: string | null;
  coveragePreview?: string;
  previewTemplate?: string;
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
  city = "Ikeja",
  state = "Lagos",
  tagline,
  whatsappNumber,
  phoneNumber,
  coveragePreview,
  previewTemplate,
}: StorefrontCartClientProps) {
  const { items, totalCount, subtotalNaira, removeItem, updateQuantity, isLoaded } = useCart();
  const theme = resolveStorefrontAccent(brandColor);

  const storeUrl = previewTemplate
    ? `/s/${storeSlug}?previewTemplate=${previewTemplate}`
    : `/s/${storeSlug}`;
  const checkoutUrl = previewTemplate
    ? `/s/${storeSlug}/checkout?previewTemplate=${previewTemplate}`
    : `/s/${storeSlug}/checkout`;

  const waLink = getWhatsappChatUrl(
    whatsappNumber || phoneNumber,
    `Hello ${businessName}, I have a question about my bag / order.`
  );

  return (
    <div className="min-h-screen bg-[#E9E4DA] antialiased text-[#14110F] flex justify-center">
      <div className="w-full max-w-[440px] bg-[#FBF8F3] min-h-screen flex flex-col justify-between shadow-[0_0_80px_rgba(0,0,0,0.1)] pb-32">
        <div>
          <StorefrontHeader
            businessName={businessName}
            storeSlug={storeSlug}
            city={city}
            logoUrl={logoUrl}
            brandColor={brandColor}
            subtitle={tagline}
            previewTemplate={previewTemplate}
          />

          <div className="px-4 pt-4 flex flex-col">
            <Link
              href={storeUrl}
              className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#0B6B4B] hover:underline mb-3"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Keep shopping</span>
            </Link>

            <h1 className="text-[22px] font-black text-[#14110F] tracking-[-0.02em]">
              Your bag
            </h1>
            <p className="text-[12.5px] text-[#8B847C] mt-0.5 mb-4">
              Review, change quantity, or remove anything.
            </p>

            {/* Delivery & Pickup Banner Card */}
            <div className="rounded-[18px] bg-white p-3.5 border border-[#ECE6DC] space-y-1.5 mb-5">
              <div className="flex items-center gap-2 text-[#0B6B4B]">
                <Truck className="w-4 h-4 stroke-[2.2]" />
                <h2 className="text-xs font-extrabold text-[#14110F]">
                  Delivery &amp; pickup
                </h2>
              </div>
              <p className="text-xs text-[#4A4540] leading-relaxed">
                {coveragePreview || "Ask the seller about delivery."}
              </p>
            </div>

            {!isLoaded ? (
              <div className="py-10 rounded-[22px] border border-[#ECE6DC] bg-white p-6 animate-pulse h-32" />
            ) : items.length === 0 ? (
              <div className="py-10 text-center rounded-[22px] border border-[#ECE6DC] bg-white p-6">
                <ShoppingBag className="w-8 h-8 text-[#8B847C] mx-auto mb-2" />
                <p className="text-sm font-bold text-[#14110F]">Your bag is empty</p>
                <Link
                  href={storeUrl}
                  className="mt-3 inline-block text-xs font-extrabold text-[#0B6B4B] hover:underline"
                >
                  Browse store items →
                </Link>
              </div>
            ) : (
              <div className="space-y-2.5">
                {items.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-[18px] border border-[#ECE6DC] bg-white p-2.5 flex items-center gap-3"
                  >
                    <div className="w-14 h-14 rounded-[14px] bg-neutral-100 overflow-hidden flex-shrink-0 flex items-center justify-center">
                      {item.imageUrl ? (
                        <img
                          src={item.imageUrl}
                          alt={item.productName} width={80} height={80} decoding="async" onError={handleProductImageError}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <ShoppingBag className="w-6 h-6 text-[#8B847C]" />
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <h3 className="font-bold text-[#14110F] text-[13.5px] leading-snug line-clamp-2">
                        {item.productName}
                      </h3>
                      {item.variantTitle && (
                        <p className="text-[11px] text-[#8B847C] truncate">
                          {item.variantTitle}
                        </p>
                      )}
                      <p className="text-[13px] font-extrabold text-[#0B6B4B] mt-0.5">
                        ₦{((item.priceKobo * item.quantity) / 100).toLocaleString("en-NG")}
                      </p>
                    </div>

                    <div className="flex items-center gap-1 bg-[#F3EEE5] rounded-xl p-[3px] shrink-0">
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.id, -1)}
                        aria-label={`Decrease ${item.productName} quantity`}
                        className="w-7 h-7 rounded-[9px] bg-white flex items-center justify-center text-[#14110F] font-extrabold shadow-2xs cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="text-[13px] font-extrabold text-[#14110F] min-w-[20px] text-center">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.id, 1)}
                        aria-label={`Increase ${item.productName} quantity`}
                        className="w-7 h-7 rounded-[9px] bg-white flex items-center justify-center text-[#14110F] font-extrabold shadow-2xs cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      aria-label={`Remove ${item.productName} from bag`}
                      className="w-8 h-8 rounded-[10px] text-[#E4572E] bg-[#FDECE7] flex items-center justify-center flex-shrink-0 cursor-pointer hover:brightness-95"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}

                {waLink !== "#" && (
                  <a
                    href={waLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-3.5 rounded-2xl border border-[#ECE6DC] bg-white hover:bg-[#F6F1E8] text-[#14110F] font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer mt-3"
                  >
                    <WhatsAppIcon className="w-4 h-4 text-[#25D366]" />
                    <span>Contact {businessName} on WhatsApp</span>
                  </a>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Sticky Bottom Bar */}
        {items.length > 0 && (
          <div className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[440px] bg-[#FBF8F3]/95 backdrop-blur-md border-t border-[#ECE6DC] p-4 z-40">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between px-1">
                <span className="text-sm font-extrabold text-[#14110F]">
                  Your bag · {totalCount} {totalCount === 1 ? "item" : "items"}
                </span>
                <span className="text-lg font-black text-[#14110F] tracking-tight">
                  ₦{subtotalNaira}
                </span>
              </div>

              <Link
                href={checkoutUrl}
                style={{ backgroundColor: theme.accentHex, color: theme.accentTextHex }}
                className="w-full py-4 rounded-[17px] font-extrabold text-[15px] flex items-center justify-center gap-2 transition-opacity hover:opacity-95 cursor-pointer active:scale-[0.99]"
              >
                <span>Continue to delivery</span>
                <ArrowRight className="w-4 h-4 stroke-[2.5]" />
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
