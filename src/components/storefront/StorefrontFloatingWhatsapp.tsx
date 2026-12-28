"use client";

import React from "react";
import Link from "next/link";
import { Share2 } from "lucide-react";
import { resolveStorefrontAccent } from "@/lib/storefrontTheme";
import { formatToWhatsappNumber, getWhatsappChatUrl } from "@/lib/phone";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";

interface StorefrontFloatingWhatsappProps {
  whatsappNumber?: string | null;
  phoneNumber?: string | null;
  businessName: string;
  productName?: string;
  priceNaira?: number | string;
  bottomOffsetClass?: string; // e.g. "bottom-5" or "bottom-20"
}

export function StorefrontFloatingWhatsapp({
  whatsappNumber,
  phoneNumber,
  businessName,
  productName,
  priceNaira,
  bottomOffsetClass = "bottom-5",
}: StorefrontFloatingWhatsappProps) {
  const cleanNumber = formatToWhatsappNumber(whatsappNumber || phoneNumber);

  if (!cleanNumber) return null;

  const greeting = productName
    ? `Hello ${businessName}! I'm viewing "${productName}"${
        priceNaira ? ` (₦${Number(priceNaira).toLocaleString("en-NG")})` : ""
      } on your store and would like to ask a question.`
    : `Hello ${businessName}! I'm browsing your store on Ondar and have a question.`;

  const waUrl = getWhatsappChatUrl(cleanNumber, greeting);

  return (
    <aside
      aria-label="Contact store on WhatsApp"
      className={`fixed ${bottomOffsetClass} left-1/2 -translate-x-1/2 w-full max-w-5xl px-4 sm:px-6 z-40 flex items-center justify-end pointer-events-none select-none transition-[bottom] duration-200 print:hidden`}
    >
      <a
        href={waUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Chat with ${businessName} on WhatsApp`}
        title="Chat on WhatsApp"
        className="pointer-events-auto flex items-center justify-center w-12 h-12 rounded-full bg-[#25D366] hover:bg-[#1ebe5d] text-white shadow-lg transition-transform duration-200 hover:scale-105 active:scale-95"
      >
        <WhatsAppIcon className="w-6 h-6 text-white" />
      </a>
    </aside>
  );
}

export function StorefrontMerchantLogo({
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

export function StorefrontHeaderShareButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="h-11 px-3.5 rounded-full bg-white border border-neutral-200 text-neutral-800 hover:bg-neutral-50 inline-flex items-center gap-1.5 text-xs font-semibold transition-transform active:scale-95 shrink-0 cursor-pointer"
      aria-label="Share product"
    >
      <Share2 className="w-3.5 h-3.5" />
      <span>Share</span>
    </button>
  );
}

export function StorefrontHeaderLinkPlaceholder() {
  return <Link href="/" className="sr-only">Ondar</Link>;
}
