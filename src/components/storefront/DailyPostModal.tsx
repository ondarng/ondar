"use client";

import React, { useEffect, useState } from "react";
import { X, Download, Sparkles, Loader2, Copy, Check, Share2 } from "lucide-react";
import { generateDailyBusinessCardDataUrl } from "@/lib/flyerGenerator";

interface DailyPostModalProps {
  isOpen: boolean;
  onClose: () => void;
  businessName: string;
  logoUrl?: string | null;
  displayUrl: string;
  fullUrl: string;
  products: Array<{
    id: string;
    name: string;
    priceKobo: string;
    images?: { url: string }[];
  }>;
}

export function DailyPostModal({
  isOpen,
  onClose,
  businessName,
  logoUrl,
  displayUrl,
  fullUrl,
  products,
}: DailyPostModalProps) {
  const [version, setVersion] = useState<"grid" | "festive">("grid");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setIsGenerating(true);

    const cardProducts = products.slice(0, 6).map((p) => ({
      name: p.name,
      priceNaira: Math.round(Number(p.priceKobo || 0) / 100).toLocaleString("en-NG"),
      imageUrl: p.images?.[0]?.url || "/sample-product.png",
    }));

    generateDailyBusinessCardDataUrl({
      businessName,
      logoUrl,
      displayPath: displayUrl,
      targetUrl: fullUrl,
      products: cardProducts,
      version,
    })
      .then((url) => {
        if (active) setPreviewUrl(url);
      })
      .catch((err) => console.error("Daily card generation failed:", err))
      .finally(() => {
        if (active) setIsGenerating(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen, version, businessName, logoUrl, displayUrl, fullUrl, products]);

  if (!isOpen) return null;

  const handleDownload = () => {
    if (!previewUrl) return;
    const link = document.createElement("a");
    link.href = previewUrl;
    link.download = `${businessName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${version}-card.png`;
    link.click();
  };

  const handleShareWhatsApp = () => {
    const text = `Shop ${businessName} today! Browse all items & order directly: ${fullUrl}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4">
      <div className="w-full max-w-[430px] bg-white rounded-t-3xl sm:rounded-3xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden text-neutral-900">
        <div className="p-4 border-b border-neutral-100 flex items-center justify-between">
          <div>
            <h2 className="text-base font-extrabold text-neutral-900 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-[#00A859]" />
              <span>Post My Business Today</span>
            </h2>
            <p className="text-[11px] text-neutral-500">
              2 ready-designed daily cards for WhatsApp Status &amp; IG
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-neutral-100 flex items-center justify-center text-neutral-500 hover:text-neutral-900 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-4">
          {/* 2 Version Switcher */}
          <div className="grid grid-cols-2 p-1 bg-neutral-100 rounded-2xl text-xs font-bold">
            <button
              type="button"
              onClick={() => setVersion("grid")}
              className={`py-2 rounded-xl transition-all cursor-pointer ${
                version === "grid" ? "bg-white text-neutral-900 shadow-xs" : "text-neutral-500"
              }`}
            >
              Version 1 · Editorial Lookbook
            </button>
            <button
              type="button"
              onClick={() => setVersion("festive")}
              className={`py-2 rounded-xl transition-all cursor-pointer ${
                version === "festive" ? "bg-[#064E3B] text-amber-200 shadow-xs" : "text-neutral-500"
              }`}
            >
              Version 2 · Midnight Gold
            </button>
          </div>

          {/* Card Preview */}
          <div className="rounded-2xl border border-neutral-200 bg-neutral-50 overflow-hidden flex items-center justify-center min-h-[280px]">
            {isGenerating ? (
              <div className="flex flex-col items-center gap-2 py-12 text-neutral-500 text-xs">
                <Loader2 className="w-6 h-6 animate-spin text-[#00A859]" />
                <span>Generating today&apos;s card...</span>
              </div>
            ) : previewUrl ? (
              <img
                src={previewUrl}
                alt={`${businessName} daily business card`}
                className="w-full h-auto max-h-[380px] object-contain"
              />
            ) : (
              <p className="text-xs text-neutral-400">Add products to generate your daily card.</p>
            )}
          </div>

          <div className="space-y-2">
            <button
              type="button"
              disabled={!previewUrl || isGenerating}
              onClick={handleDownload}
              className="w-full h-12 bg-[#00A859] hover:bg-[#00964E] text-white rounded-2xl text-sm font-bold flex items-center justify-center gap-2 shadow-sm disabled:opacity-50 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Download {version === "festive" ? "Festive" : "Grid"} Card (PNG)</span>
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleShareWhatsApp}
                className="h-11 bg-[#25D366] hover:bg-[#20ba59] text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Share Link</span>
              </button>
              <button
                type="button"
                onClick={handleCopy}
                className="h-11 border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-800 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-[#00A859]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? "Copied!" : "Copy Store Link"}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
