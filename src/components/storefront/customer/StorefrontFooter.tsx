"use client";

import React, { useState } from "react";
import Link from "next/link";
import { MapPin, Phone, X, ShieldCheck, FileText } from "lucide-react";
import { formatToWhatsappNumber, getWhatsappChatUrl } from "@/lib/phone";
import { StorefrontSocialLinks } from "../StorefrontSocialLinks";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";

interface StorefrontFooterProps {
  businessName: string;
  storeSlug?: string;
  whatsappNumber?: string;
  phoneNumber?: string;
  instagram?: string | null;
  tiktok?: string | null;
  twitter?: string | null;
  city?: string;
  state?: string;
  address?: string;
  returnPolicy?: string;
}

export function StorefrontFooter({
  businessName,
  storeSlug,
  whatsappNumber,
  phoneNumber,
  instagram,
  tiktok,
  twitter,
  city = "Lagos",
  state = "Nigeria",
  returnPolicy,
}: StorefrontFooterProps) {
  const [modalType, setModalType] = useState<"info" | "contact" | null>(null);

  const cleanWhatsapp = formatToWhatsappNumber(whatsappNumber || phoneNumber);
  const waUrl = getWhatsappChatUrl(
    cleanWhatsapp,
    `Hello ${businessName}, I'm browsing your store on Ondar and have a question.`
  );

  return (
    <>
      <footer className="mt-10 pt-6 border-t border-[#ECE6DC] text-center pb-10 text-[11.5px] text-[#8B847C] leading-relaxed">
        <p className="font-extrabold text-[#4A4540] text-xs">{businessName}</p>
        <p className="mt-0.5">
          {returnPolicy ? returnPolicy : "Message us on WhatsApp for questions or order help"}
        </p>

        <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs font-bold text-[#0B6B4B] mt-3">
          {storeSlug ? (
            <Link
              href={`/s/${storeSlug}/policies`}
              className="hover:underline flex items-center gap-1 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Store policies</span>
            </Link>
          ) : null}
          <button
            type="button"
            onClick={() => setModalType("info")}
            className="hover:underline cursor-pointer"
          >
            Store info
          </button>
          <button
            type="button"
            onClick={() => setModalType("contact")}
            className="hover:underline cursor-pointer"
          >
            Contact seller
          </button>
        </div>

        <div className="flex justify-center mt-3.5">
          <StorefrontSocialLinks
            instagram={instagram}
            tiktok={tiktok}
            twitter={twitter}
            whatsappNumber={whatsappNumber || phoneNumber}
            variant="compact"
          />
        </div>

        <p className="text-[11.5px] text-[#8B847C] mt-4 flex items-center justify-center gap-1">
          <span>Powered by</span>
          <span className="font-black text-[#14110F] tracking-tight">
            ondar<span className="text-[#0B6B4B]">.</span>
          </span>
        </p>
      </footer>

      {/* Store Information Bottom Sheet */}
      {modalType === "info" && (
        <div
          onClick={() => setModalType(null)}
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#14110F]/50 backdrop-blur-[3px]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[440px] rounded-t-[30px] bg-[#FBF8F3] px-5 pt-2.5 pb-6 space-y-4 animate-in slide-in-from-bottom-5"
          >
            <div className="w-11 h-1.5 rounded-full bg-[#D9D2C6] mx-auto mb-2" />
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-black text-[#14110F]">Store information</h3>
              <button
                type="button"
                onClick={() => setModalType(null)}
                className="w-8 h-8 rounded-full bg-white border border-[#ECE6DC] flex items-center justify-center text-[#4A4540] hover:text-[#14110F] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-[#4A4540]">
              <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-white border border-[#ECE6DC]">
                <MapPin className="w-4 h-4 text-[#0B6B4B] flex-shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-[#14110F]">{businessName}</p>
                  <p className="text-[#8B847C]">
                    {city}, {state}
                  </p>
                </div>
              </div>

              {returnPolicy && (
                <div className="p-3.5 rounded-2xl bg-white border border-[#ECE6DC]">
                  <p className="font-bold text-[#14110F] mb-1">Return policy</p>
                  <p className="text-[#4A4540] leading-relaxed">{returnPolicy}</p>
                </div>
              )}

              {storeSlug && (
                <div>
                  <Link
                    href={`/s/${storeSlug}/policies`}
                    onClick={() => setModalType(null)}
                    className="w-full py-3 px-3.5 rounded-2xl bg-white hover:bg-[#F6F1E8] border border-[#ECE6DC] text-[#0B6B4B] font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>View full store policies →</span>
                  </Link>
                </div>
              )}

              <div className="flex items-center gap-2 text-[#8B847C] pt-1">
                <ShieldCheck className="w-4 h-4 text-[#0B6B4B]" />
                <span>Verified Ondar Merchant Store</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setModalType(null)}
              className="w-full h-11 rounded-2xl bg-white border border-[#ECE6DC] text-[#14110F] text-xs font-extrabold hover:bg-[#F6F1E8] cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* Contact Seller Bottom Sheet */}
      {modalType === "contact" && (
        <div
          onClick={() => setModalType(null)}
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#14110F]/50 backdrop-blur-[3px]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[440px] rounded-t-[30px] bg-[#FBF8F3] px-5 pt-2.5 pb-6 space-y-4 animate-in slide-in-from-bottom-5"
          >
            <div className="w-11 h-1.5 rounded-full bg-[#D9D2C6] mx-auto mb-2" />
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-black text-[#14110F]">Contact seller</h3>
              <button
                type="button"
                onClick={() => setModalType(null)}
                className="w-8 h-8 rounded-full bg-white border border-[#ECE6DC] flex items-center justify-center text-[#4A4540] hover:text-[#14110F] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-[#8B847C] leading-relaxed">
              Have questions about products, custom orders, or delivery timing? Reach out directly.
            </p>

            <div className="space-y-2.5">
              {cleanWhatsapp && (
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full h-12 rounded-2xl bg-[#25D366] hover:bg-[#20ba59] text-white font-extrabold text-xs flex items-center justify-center gap-2 shadow-[0_10px_20px_-8px_rgba(37,211,102,0.6)] transition-colors"
                >
                  <WhatsAppIcon className="w-4 h-4 text-white" />
                  <span>Chat on WhatsApp</span>
                </a>
              )}

              {phoneNumber && (
                <a
                  href={`tel:${phoneNumber}`}
                  className="w-full h-12 rounded-2xl border border-[#ECE6DC] hover:bg-[#F6F1E8] bg-white text-[#14110F] font-bold text-xs flex items-center justify-center gap-2"
                >
                  <Phone className="w-4 h-4 text-[#0B6B4B]" />
                  <span>Call {phoneNumber}</span>
                </a>
              )}

              <div className="pt-1">
                <StorefrontSocialLinks
                  instagram={instagram}
                  tiktok={tiktok}
                  twitter={twitter}
                  whatsappNumber={null}
                  variant="pills"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => setModalType(null)}
              className="w-full h-11 rounded-2xl bg-white border border-[#ECE6DC] text-[#4A4540] text-xs font-bold hover:text-[#14110F] cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </>
  );
}
