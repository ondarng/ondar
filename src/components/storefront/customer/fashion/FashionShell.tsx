"use client";

import React from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { useCart } from "@/context/StorefrontCartContext";
import { CONFIG } from "@/lib/config";
import { InstagramIcon, TikTokIcon } from "../../StorefrontSocialLinks";
import { XIcon } from "@/components/icons/XIcon";

export const FASHION_EDITORIAL_FONT: React.CSSProperties = {
  fontFamily: 'Georgia, "Times New Roman", serif',
};

function cleanSocialUrl(
  raw: string | null | undefined,
  platform: "instagram" | "tiktok" | "twitter"
) {
  if (!raw || !raw.trim()) return null;
  let handle = raw.trim();
  if (platform === "instagram") {
    handle = handle.replace(/^https?:\/\/(www\.)?instagram\.com\//i, "");
  } else if (platform === "tiktok") {
    handle = handle.replace(/^https?:\/\/(www\.)?tiktok\.com\/@?/i, "");
  } else {
    handle = handle.replace(/^https?:\/\/(www\.)?(twitter|x)\.com\//i, "");
  }
  handle = handle.replace(/^@+/, "").replace(/[/?#].*$/, "").trim();
  if (!handle) return null;
  if (platform === "instagram")
    return { handle: `@${handle}`, url: `https://instagram.com/${handle}` };
  if (platform === "tiktok")
    return { handle: `@${handle}`, url: `https://tiktok.com/@${handle}` };
  return { handle: `@${handle}`, url: `https://x.com/${handle}` };
}

export function buildFashionHref(basePath: string, previewTemplate?: string): string {
  if (!previewTemplate) return basePath;
  const sep = basePath.includes("?") ? "&" : "?";
  return `${basePath}${sep}previewTemplate=${encodeURIComponent(previewTemplate)}`;
}

export interface FashionHeaderProps {
  businessName: string;
  storeSlug: string;
  previewTemplate?: string;
  brandColor?: string | null;
  onToggleSearch?: () => void;
}

export function FashionHeader({
  businessName,
  storeSlug,
  previewTemplate,
  brandColor,
  onToggleSearch,
}: FashionHeaderProps) {
  const { totalCount } = useCart();
  const homeHref = buildFashionHref(`/s/${storeSlug}`, previewTemplate);
  const searchHomeHref = buildFashionHref(`/s/${storeSlug}?search=1`, previewTemplate);
  const bagHref = buildFashionHref(`/s/${storeSlug}/cart`, previewTemplate);
  const badgeStyle = brandColor
    ? { backgroundColor: brandColor, color: "#FFFFFF" }
    : undefined;

  return (
    <header className="sticky top-0 z-30 bg-[#FDFCFB]/95 backdrop-blur border-b border-neutral-200/80">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 h-14 grid grid-cols-3 items-center">
        <div className="flex items-center justify-start">
          {onToggleSearch ? (
            <button
              type="button"
              onClick={onToggleSearch}
              aria-label="Search collection"
              className="w-11 h-11 flex items-center justify-start text-neutral-700 hover:text-neutral-950 transition-colors cursor-pointer"
            >
              <Search className="w-4 h-4 stroke-[1.8]" />
            </button>
          ) : (
            <Link
              href={searchHomeHref}
              aria-label="Search collection"
              className="w-11 h-11 flex items-center justify-start text-neutral-700 hover:text-neutral-950 transition-colors"
            >
              <Search className="w-4 h-4 stroke-[1.8]" />
            </Link>
          )}
        </div>

        <div className="flex items-center justify-center min-w-0">
          <Link
            href={homeHref}
            style={FASHION_EDITORIAL_FONT}
            className="text-sm sm:text-base font-bold tracking-[0.18em] uppercase text-neutral-950 truncate text-center hover:opacity-80 transition-opacity"
          >
            {businessName}
          </Link>
        </div>

        <div className="flex items-center justify-end">
          <Link
            href={bagHref}
            aria-label="Shopping bag"
            className="h-11 pl-3 inline-flex items-center justify-end gap-1.5 text-xs font-semibold text-neutral-900 hover:text-neutral-950"
          >
            <span>BAG</span>
            <span
              style={badgeStyle}
              className="px-1.5 py-0.5 rounded-full bg-neutral-950 text-white text-[10px] font-bold tabular-nums min-w-[20px] text-center"
            >
              {totalCount}
            </span>
          </Link>
        </div>
      </div>
    </header>
  );
}

export interface FashionFooterProps {
  businessName: string;
  storeSlug: string;
  instagram?: string | null;
  tiktok?: string | null;
  twitter?: string | null;
  previewTemplate?: string;
  onOpenPolicy?: () => void;
}

export function FashionFooter({
  businessName,
  storeSlug,
  instagram,
  tiktok,
  twitter,
  previewTemplate,
  onOpenPolicy,
}: FashionFooterProps) {
  const ig = cleanSocialUrl(instagram, "instagram");
  const tt = cleanSocialUrl(tiktok, "tiktok");
  const tw = cleanSocialUrl(twitter, "twitter");
  const policyHref = buildFashionHref(`/s/${storeSlug}/policies`, previewTemplate);

  return (
    <footer className="border-t border-neutral-200/80 bg-[#F7F4EF] px-4 sm:px-6 py-6 text-xs text-neutral-500">
      <div className="max-w-4xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3">
          <span
            style={FASHION_EDITORIAL_FONT}
            className="font-bold tracking-widest uppercase text-neutral-900"
          >
            {businessName}
          </span>
          <span>·</span>
          {onOpenPolicy ? (
            <button
              type="button"
              onClick={onOpenPolicy}
              className="text-neutral-700 hover:text-neutral-950 hover:underline cursor-pointer"
            >
              Store policy
            </button>
          ) : (
            <Link
              href={policyHref}
              className="text-neutral-700 hover:text-neutral-950 hover:underline"
            >
              Store policy
            </Link>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2.5">
          {ig && (
            <a
              href={ig.url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Instagram ${ig.handle}`}
              className="w-8 h-8 rounded-full border border-neutral-300/80 bg-[#FDFCFB] hover:border-neutral-950 flex items-center justify-center text-neutral-700 hover:text-neutral-950 transition-colors"
            >
              <InstagramIcon className="w-3.5 h-3.5" />
            </a>
          )}
          {tt && (
            <a
              href={tt.url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`TikTok ${tt.handle}`}
              className="w-8 h-8 rounded-full border border-neutral-300/80 bg-[#FDFCFB] hover:border-neutral-950 flex items-center justify-center text-neutral-700 hover:text-neutral-950 transition-colors"
            >
              <TikTokIcon className="w-3.5 h-3.5" />
            </a>
          )}
          {tw && (
            <a
              href={tw.url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`X ${tw.handle}`}
              className="w-8 h-8 rounded-full border border-neutral-300/80 bg-[#FDFCFB] hover:border-neutral-950 flex items-center justify-center text-neutral-700 hover:text-neutral-950 transition-colors"
            >
              <XIcon className="w-3 h-3" />
            </a>
          )}
          {(ig || tt || tw) && <span className="text-neutral-300">·</span>}
          <span>
            Powered by <strong className="text-neutral-900">Ondar</strong>
          </span>
        </div>
      </div>
    </footer>
  );
}

export interface FashionPolicyModalProps {
  isOpen: boolean;
  onClose: () => void;
  businessName: string;
  city?: string;
  state?: string;
  deliverySummary?: string | null;
  pickupEnabled?: boolean;
  returnPolicy?: string | null;
}

export function FashionPolicyModal({
  isOpen,
  onClose,
  businessName,
  city = "Lagos",
  state = "Lagos",
  deliverySummary,
  pickupEnabled,
  returnPolicy,
}: FashionPolicyModalProps) {
  if (!isOpen) return null;

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-4"
    >
      <div className="bg-white text-neutral-950 rounded-2xl max-w-md w-full p-5 space-y-3.5 shadow-xl border border-neutral-200">
        <div className="flex items-center justify-between">
          <h3 style={FASHION_EDITORIAL_FONT} className="text-lg text-neutral-950">
            Store Policy · {businessName}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-xs font-bold text-neutral-500 hover:text-neutral-950 cursor-pointer"
          >
            Close
          </button>
        </div>
        <div className="text-xs text-neutral-600 space-y-2.5 leading-relaxed">
          <p>
            <strong className="text-neutral-950">Delivery:</strong>{" "}
            {deliverySummary ||
              `Dispatch available across ${city}${state && state !== city ? `, ${state}` : ""} and nationwide.`}
            {pickupEnabled ? ` Store pickup available in ${city}.` : ""}
          </p>
          <p>
            <strong className="text-neutral-950">Returns &amp; Exchanges:</strong>{" "}
            {returnPolicy ||
              "Unworn items in their original condition may be returned or exchanged within 7 days of delivery. Message us on WhatsApp with your order number."}
          </p>
          <p>
            <strong className="text-neutral-950">Stock Hold:</strong> Items in unpaid orders are
            reserved for {CONFIG.HOLD_HOURS} hours while you complete your bank transfer.
          </p>
        </div>
      </div>
    </div>
  );
}
