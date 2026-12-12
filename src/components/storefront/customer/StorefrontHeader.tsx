"use client";

import React from "react";
import Link from "next/link";
import { ShoppingBag, Share2 } from "lucide-react";
import { useCart } from "@/context/StorefrontCartContext";
import { resolveStorefrontAccent } from "@/lib/storefrontTheme";

interface StorefrontHeaderProps {
  businessName: string;
  storeSlug: string;
  city?: string;
  subtitle?: string | null;
  logoUrl?: string | null;
  brandColor?: string | null;
  previewTemplate?: string;
  onOpenBag?: () => void;
  onShare?: () => void;
}

export function StorefrontMerchantAvatar({
  businessName,
  logoUrl,
  brandColor,
  sizeClass = "w-9 h-9",
}: {
  businessName: string;
  logoUrl?: string | null;
  brandColor?: string | null;
  sizeClass?: string;
}) {
  const parts = (businessName || "Store").trim().split(/\s+/);
  const initials =
    parts.length >= 2
      ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
      : `${(businessName || "ST").slice(0, 2)}`.toUpperCase();
  const theme = resolveStorefrontAccent(brandColor);

  if (logoUrl) {
    return (
      <div
        className={`${sizeClass} rounded-xl overflow-hidden border border-[#ECE6DC] bg-white flex-shrink-0`}
      >
        <img src={logoUrl} alt={businessName} className="w-full h-full object-cover" />
      </div>
    );
  }

  return (
    <div
      style={{ backgroundColor: theme.accentHex, color: theme.accentTextHex }}
      className={`${sizeClass} rounded-xl flex items-center justify-center font-black text-xs tracking-wide flex-shrink-0`}
    >
      {initials}
    </div>
  );
}

export function StorefrontHeader({
  businessName,
  storeSlug,
  city = "Lagos",
  logoUrl,
  brandColor,
  previewTemplate,
  onOpenBag,
  onShare,
}: StorefrontHeaderProps) {
  const { totalCount } = useCart();
  const theme = resolveStorefrontAccent(brandColor);
  const storeUrl = previewTemplate
    ? `/s/${storeSlug}?previewTemplate=${previewTemplate}`
    : `/s/${storeSlug}`;
  const cartUrl = previewTemplate
    ? `/s/${storeSlug}/cart?previewTemplate=${previewTemplate}`
    : `/s/${storeSlug}/cart`;

  return (
    <header className="sticky top-0 z-30 bg-[#FBF8F3]/90 backdrop-blur-md border-b border-[#ECE6DC]">
      <div className="w-full max-w-[440px] mx-auto px-4 py-3 flex items-center justify-between gap-3">
        <Link
          href={storeUrl}
          className="flex items-center gap-2.5 min-w-0 hover:opacity-90 transition-opacity"
        >
          <StorefrontMerchantAvatar
            businessName={businessName}
            logoUrl={logoUrl}
            brandColor={brandColor}
          />
          <div className="min-w-0">
            <span className="block text-[15px] font-extrabold text-[#14110F] tracking-tight truncate leading-tight">
              {businessName}
            </span>
            <span className="block text-[11px] text-[#8B847C] truncate mt-0.5">
              {city} · @{storeSlug}
            </span>
          </div>
        </Link>

        <div className="flex items-center gap-2 shrink-0">
          {onShare && (
            <button
              type="button"
              onClick={onShare}
              className="w-10 h-10 rounded-[14px] bg-white border border-[#ECE6DC] text-[#14110F] flex items-center justify-center transition-transform active:scale-95 flex-shrink-0 cursor-pointer hover:bg-[#F6F1E8]"
              aria-label="Share product"
            >
              <Share2 className="w-4 h-4" />
            </button>
          )}

          {onOpenBag ? (
            <button
              type="button"
              onClick={onOpenBag}
              style={{ backgroundColor: theme.accentHex, color: theme.accentTextHex }}
              className="w-10 h-10 rounded-[14px] flex items-center justify-center relative transition-transform active:scale-95 flex-shrink-0 cursor-pointer"
              aria-label="Shopping bag"
            >
              <ShoppingBag className="w-[18px] h-[18px]" />
              {totalCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[19px] h-[19px] px-1 bg-white text-[#14110F] border border-[#ECE6DC] text-[10.5px] font-black rounded-full flex items-center justify-center">
                  {totalCount}
                </span>
              )}
            </button>
          ) : (
            <Link
              href={cartUrl}
              style={{ backgroundColor: theme.accentHex, color: theme.accentTextHex }}
              className="w-10 h-10 rounded-[14px] flex items-center justify-center relative transition-transform active:scale-95 flex-shrink-0"
              aria-label="Shopping bag"
            >
              <ShoppingBag className="w-[18px] h-[18px]" />
              {totalCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[19px] h-[19px] px-1 bg-white text-[#14110F] border border-[#ECE6DC] text-[10.5px] font-black rounded-full flex items-center justify-center">
                  {totalCount}
                </span>
              )}
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
