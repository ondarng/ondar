"use client";

import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Check, Copy, Download, QrCode, Sparkles, X } from "lucide-react";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";
import { generateStoryFlyerDataUrl } from "@/lib/flyerGenerator";

interface StoreShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  businessName: string;
  storeSlug: string;
  fullStoreUrl: string;
  displayStoreUrl: string;
  description?: string | null;
  logoUrl?: string | null;
  featuredProduct?: {
    name: string;
    priceNaira: string;
    imageUrl?: string | null;
  } | null;
}

export function StoreShareModal({
  isOpen,
  onClose,
  businessName,
  storeSlug,
  fullStoreUrl,
  displayStoreUrl,
  description,
  logoUrl,
  featuredProduct,
}: StoreShareModalProps) {
  const [copied, setCopied] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [qrPreviewUrl, setQrPreviewUrl] = useState<string>("");

  useEffect(() => {
    if (!isOpen || !fullStoreUrl) return;
    let cancelled = false;
    QRCode.toDataURL(fullStoreUrl, { width: 200, margin: 1 })
      .then((url) => {
        if (!cancelled) setQrPreviewUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrPreviewUrl("");
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, fullStoreUrl]);

  if (!isOpen) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(fullStoreUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore
    }
  };

  const handleWhatsAppShare = () => {
    const text = `Shop ${businessName} online! Browse our catalog and order directly: ${fullStoreUrl}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
  };

  const handleDownloadStoryFlyer = async () => {
    setIsGenerating(true);
    try {
      const dataUrl = await generateStoryFlyerDataUrl({
        businessName,
        storeSlug,
        targetUrl: fullStoreUrl,
        displayPath: displayStoreUrl,
        subtitle: description,
        logoUrl,
        productName: featuredProduct?.name,
        priceNaira: featuredProduct?.priceNaira,
        imageUrl: featuredProduct?.imageUrl,
      });
      if (!dataUrl) return;
      const a = document.createElement("a");
      a.download = `${storeSlug}-status-flyer.png`;
      a.href = dataUrl;
      a.click();
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in">
      <div className="w-full max-w-[420px] bg-white rounded-t-3xl sm:rounded-3xl p-5 space-y-4 shadow-2xl border border-neutral-100">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-[#E8F8EF] text-[#00A859] flex items-center justify-center">
              <QrCode className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-black text-neutral-950">Store Launch Kit</h3>
              <p className="text-[11px] text-neutral-500">WhatsApp Status &amp; IG Story flyer</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-neutral-100 hover:bg-neutral-200 flex items-center justify-center text-neutral-600 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Live QR & Store Card Preview */}
        <div className="rounded-2xl bg-gradient-to-br from-[#05472A] to-[#008751] p-4 text-white flex items-center justify-between gap-4">
          <div className="min-w-0 space-y-1">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/15 text-[10px] font-bold text-emerald-100">
              <Sparkles className="w-3 h-3" />
              Ready to post
            </span>
            <p className="text-base font-black truncate">{businessName}</p>
            <p className="text-[11px] font-mono text-emerald-100 truncate">{displayStoreUrl}</p>
          </div>
          <div className="w-20 h-20 rounded-xl bg-white p-1.5 flex-shrink-0 shadow-md flex items-center justify-center">
            {qrPreviewUrl ? (
              <img
                src={qrPreviewUrl}
                alt={`QR code for ${businessName}`}
                className="w-full h-full object-contain"
              />
            ) : (
              <QrCode className="w-8 h-8 text-neutral-300" />
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="space-y-2.5">
          <button
            type="button"
            onClick={handleDownloadStoryFlyer}
            disabled={isGenerating}
            className="w-full py-3.5 rounded-xl bg-[#00A859] hover:bg-[#008f4c] disabled:opacity-70 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-sm cursor-pointer transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>
              {isGenerating
                ? "Generating 9:16 Flyer..."
                : "Download 9:16 Status / Story Flyer"}
            </span>
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleWhatsAppShare}
              className="py-3 rounded-xl bg-[#E8F8EF] hover:bg-[#D1F2E0] text-[#007A41] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <WhatsAppIcon className="w-4 h-4 text-[#25D366]" />
              <span>Share link</span>
            </button>

            <button
              type="button"
              onClick={handleCopy}
              className="py-3 rounded-xl border border-neutral-200 hover:bg-neutral-50 text-neutral-800 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4 text-[#00A859]" />
                  <span>Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  <span>Copy URL</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
