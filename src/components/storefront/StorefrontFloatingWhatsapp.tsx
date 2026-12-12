"use client";

import React from "react";
import Link from "next/link";
import { Share2 } from "lucide-react";
import { resolveStorefrontAccent } from "@/lib/storefrontTheme";

interface StorefrontFloatingWhatsappProps {
  whatsappNumber?: string | null;
  phoneNumber?: string | null;
  businessName: string;
  productName?: string;
  priceNaira?: number | string;
  bottomOffsetClass?: string; // e.g. "bottom-5" or "bottom-24"
}

import { formatToWhatsappNumber, getWhatsappChatUrl } from "@/lib/phone";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";

export function StorefrontFloatingWhatsapp({
  whatsappNumber,
  phoneNumber,
  businessName,
  productName,
  priceNaira,
  bottomOffsetClass = "bottom-24",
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
      className={`fixed ${bottomOffsetClass} left-1/2 -translate-x-1/2 w-full max-w-[440px] px-4 z-40 flex items-center justify-end pointer-events-none select-none transition-[bottom] duration-300 print:hidden`}
    >
      <a
        href={waUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Chat with ${businessName} on WhatsApp`}
        title="Chat on WhatsApp"
        className="pointer-events-auto group relative flex items-center justify-center w-11 h-11 rounded-full bg-[#25D366] hover:bg-[#20ba59] text-white shadow-[0_6px_18px_rgba(37,211,102,0.38)] transition-all duration-200 hover:scale-105 active:scale-95"
      >
        <WhatsAppIcon className="w-5 h-5 text-white" />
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

export function StorefrontHeaderShareButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-10 h-10 rounded-[14px] bg-white border border-[#ECE6DC] text-[#14110F] flex items-center justify-center transition-transform active:scale-95 flex-shrink-0 cursor-pointer hover:bg-[#F6F1E8]"
      aria-label="Share product"
    >
      <Share2 className="w-4 h-4" />
    </button>
  );
}

export function StorefrontHeaderLinkPlaceholder() {
  return <Link href="/" className="sr-only">Ondar</Link>;
}
