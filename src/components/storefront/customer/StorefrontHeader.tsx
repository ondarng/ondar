"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { ShoppingBag } from "lucide-react";
import { useCart } from "@/context/StorefrontCartContext";

interface StorefrontHeaderProps {
  businessName: string;
  storeSlug: string;
  city?: string;
  subtitle?: string | null;
  logoUrl?: string | null;
  previewTemplate?: string;
  onOpenBag?: () => void;
}

export function StorefrontHeader({
  businessName,
  storeSlug,
  city = "Lagos",
  logoUrl,
  previewTemplate,
  onOpenBag,
}: StorefrontHeaderProps) {
  const { totalCount } = useCart();
  const storeUrl = previewTemplate
    ? `/s/${storeSlug}?previewTemplate=${previewTemplate}`
    : `/s/${storeSlug}`;
  const cartUrl = previewTemplate
    ? `/s/${storeSlug}/cart?previewTemplate=${previewTemplate}`
    : `/s/${storeSlug}/cart`;

  const initials = useMemo(() => {
    const parts = (businessName || "Store").trim().split(/\s+/);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return `${(businessName || "ST").slice(0, 2)}`.toUpperCase();
  }, [businessName]);

  return (
    <header className="sticky top-0 z-30 bg-[#FBF8F3]/90 backdrop-blur-md border-b border-[#ECE6DC]">
      <div className="w-full max-w-[440px] mx-auto px-4 py-3 flex items-center justify-between gap-3">
        <Link
          href={storeUrl}
          className="flex items-center gap-2.5 min-w-0 hover:opacity-90 transition-opacity"
        >
          {logoUrl ? (
            <div className="w-9 h-9 rounded-xl overflow-hidden border border-[#ECE6DC] bg-white flex-shrink-0">
              <img src={logoUrl} alt={businessName} className="w-full h-full object-cover" />
            </div>
          ) : (
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#0B6B4B] to-[#12A06E] text-white flex items-center justify-center font-black text-xs tracking-wide flex-shrink-0">
              {initials}
            </div>
          )}
          <div className="min-w-0">
            <span className="block text-[15px] font-extrabold text-[#14110F] tracking-tight truncate leading-tight">
              {businessName}
            </span>
            <span className="block text-[11px] text-[#8B847C] truncate mt-0.5">
              {city} · @{storeSlug}
            </span>
          </div>
        </Link>

        {onOpenBag ? (
          <button
            type="button"
            onClick={onOpenBag}
            className="w-10 h-10 rounded-[14px] bg-[#14110F] text-white flex items-center justify-center relative transition-transform active:scale-95 flex-shrink-0 cursor-pointer"
            aria-label="Shopping bag"
          >
            <ShoppingBag className="w-[18px] h-[18px]" />
            {totalCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-[19px] h-[19px] px-1 bg-[#E9B44C] text-[#14110F] text-[10.5px] font-black rounded-full flex items-center justify-center">
                {totalCount}
              </span>
            )}
          </button>
        ) : (
          <Link
            href={cartUrl}
            className="w-10 h-10 rounded-[14px] bg-[#14110F] text-white flex items-center justify-center relative transition-transform active:scale-95 flex-shrink-0"
            aria-label="Shopping bag"
          >
            <ShoppingBag className="w-[18px] h-[18px]" />
            {totalCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-[19px] h-[19px] px-1 bg-[#E9B44C] text-[#14110F] text-[10.5px] font-black rounded-full flex items-center justify-center">
                {totalCount}
              </span>
            )}
          </Link>
        )}
      </div>
    </header>
  );
}
