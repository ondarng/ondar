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
  state?: string;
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
        className={`${sizeClass} rounded-full overflow-hidden border border-neutral-200 bg-white shrink-0`}
      >
        <img
          src={logoUrl}
          alt={businessName}
          width={36}
          height={36}
          decoding="async"
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      style={{ backgroundColor: theme.accentHex, color: theme.accentTextHex }}
      className={`${sizeClass} rounded-full flex items-center justify-center font-bold text-xs tracking-tight shrink-0`}
    >
      {initials}
    </div>
  );
}

export function StorefrontHeader({
  businessName,
  storeSlug,
  city = "Lagos",
  state,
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

  const locationLabel =
    city && state && city.toLowerCase() !== state.toLowerCase()
      ? `${city}, ${state}`
      : city || state || "Nigeria";

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-neutral-100">
      <div className="w-full max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
        <Link
          href={storeUrl}
          className="h-11 flex items-center gap-2.5 min-w-0 hover:opacity-90 transition-opacity"
        >
          <StorefrontMerchantAvatar
            businessName={businessName}
            logoUrl={logoUrl}
            brandColor={brandColor}
          />
          <div className="min-w-0">
            <span className="block text-sm font-bold text-neutral-950 truncate leading-tight">
              {businessName}
            </span>
            <span className="block text-xs text-neutral-500 truncate leading-tight">
              {locationLabel}
            </span>
          </div>
        </Link>

        <div className="flex items-center gap-2 shrink-0">
          {onShare && (
            <button
              type="button"
              onClick={onShare}
              className="h-11 px-3.5 rounded-full bg-white border border-neutral-200 text-neutral-800 hover:bg-neutral-50 inline-flex items-center gap-1.5 text-xs font-semibold transition-transform active:scale-95 shrink-0 cursor-pointer"
              aria-label="Share product"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Share</span>
            </button>
          )}

          {onOpenBag ? (
            <button
              type="button"
              onClick={onOpenBag}
              className="h-11 px-3.5 rounded-full border border-neutral-200 bg-white hover:bg-neutral-50 flex items-center gap-2 text-neutral-950 font-semibold text-xs transition-transform active:scale-95 shrink-0 cursor-pointer"
              aria-label="Shopping bag"
            >
              <ShoppingBag className="w-4 h-4" />
              <span
                style={
                  totalCount > 0
                    ? { backgroundColor: theme.accentHex, color: theme.accentTextHex }
                    : undefined
                }
                className={`tabular-nums font-bold ${
                  totalCount > 0
                    ? "min-w-[20px] h-5 px-1.5 rounded-full text-[11px] inline-flex items-center justify-center"
                    : ""
                }`}
              >
                {totalCount}
              </span>
            </button>
          ) : (
            <Link
              href={cartUrl}
              className="h-11 px-3.5 rounded-full border border-neutral-200 bg-white hover:bg-neutral-50 flex items-center gap-2 text-neutral-950 font-semibold text-xs transition-transform active:scale-95 shrink-0"
              aria-label="Shopping bag"
            >
              <ShoppingBag className="w-4 h-4" />
              <span
                style={
                  totalCount > 0
                    ? { backgroundColor: theme.accentHex, color: theme.accentTextHex }
                    : undefined
                }
                className={`tabular-nums font-bold ${
                  totalCount > 0
                    ? "min-w-[20px] h-5 px-1.5 rounded-full text-[11px] inline-flex items-center justify-center"
                    : ""
                }`}
              >
                {totalCount}
              </span>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
