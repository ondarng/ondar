"use client";

import React, { useRef, useState } from "react";
import {
  Check,
  Copy,
  Download,
  Share2,
  Sparkles,
  X,
} from "lucide-react";
import {
  ProductShareCard,
  type ProductCardFormat,
} from "./ProductShareCard";
import {
  dataUrlToPngFile,
  downloadDataUrl,
  renderProductCardToPngDataUrl,
} from "@/lib/productCardImage";

const BADGE_PRESETS = [
  { label: "None", value: "" },
  { label: "New Arrival", value: "New Arrival" },
  { label: "Best Seller", value: "Best Seller" },
  { label: "Limited Stock", value: "Limited Stock" },
  { label: "Flash Sale", value: "Flash Sale" },
];

export interface ProductShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  businessName: string;
  storeSlug: string;
  logoUrl?: string | null;
  brandColor?: string | null;
  productName: string;
  productSlug: string;
  priceText: string;
  compareAtPriceText?: string | null;
  category?: string | null;
  images: Array<{ url: string }>;
  displayUrl: string;
  fullUrl: string;
}

export function ProductShareModal({
  isOpen,
  onClose,
  businessName,
  storeSlug,
  logoUrl,
  brandColor,
  productName,
  productSlug,
  priceText,
  compareAtPriceText,
  category,
  images,
  displayUrl,
  fullUrl,
}: ProductShareModalProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [format, setFormat] = useState<ProductCardFormat>("story");
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [badgeText, setBadgeText] = useState("");
  const [showPrice, setShowPrice] = useState(true);
  const [showQr, setShowQr] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  if (!isOpen) return null;

  const activeImageUrl =
    images[selectedImageIdx]?.url || images[0]?.url || null;
  const filename = `${storeSlug}-${productSlug}-${format}.png`;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleDownload = async () => {
    setIsExporting(true);
    setExportError(null);
    try {
      const dataUrl = await renderProductCardToPngDataUrl(cardRef.current);
      if (!dataUrl) {
        setExportError("Could not render card image. Please try again.");
        return;
      }
      downloadDataUrl(dataUrl, filename);
    } catch {
      setExportError("Image export failed. Please try again.");
    } finally {
      setIsExporting(false);
    }
  };

  const handleShare = async () => {
    setIsExporting(true);
    setExportError(null);
    try {
      const dataUrl = await renderProductCardToPngDataUrl(cardRef.current);
      if (!dataUrl) {
        setExportError("Could not render card image. Please try again.");
        return;
      }
      const file = await dataUrlToPngFile(dataUrl, filename);

      if (
        typeof navigator !== "undefined" &&
        typeof navigator.share === "function" &&
        navigator.canShare?.({ files: [file] })
      ) {
        await navigator.share({
          title: `${productName} — ${businessName}`,
          text: `${productName}${showPrice ? ` (${priceText})` : ""} — Order at ${fullUrl}`,
          files: [file],
        });
      } else {
        downloadDataUrl(dataUrl, filename);
      }
    } catch (err) {
      // User cancelling native share sheet is not an error
      if (err instanceof Error && err.name === "AbortError") return;
      setExportError("Could not share image. Try downloading instead.");
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in">
      <div className="w-full max-w-[440px] max-h-[92vh] overflow-y-auto bg-white rounded-t-3xl sm:rounded-3xl p-5 space-y-4 shadow-2xl border border-neutral-100">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#E8F8EF] text-[#00A859] flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-black text-neutral-950">
                Share Product Card
              </h3>
              <p className="text-[11px] text-neutral-500">
                Studio Editorial · Ready for Status &amp; IG
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-neutral-100 hover:bg-neutral-200 flex items-center justify-center text-neutral-600 cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Format Switcher */}
        <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-neutral-100">
          <button
            type="button"
            onClick={() => setFormat("story")}
            className={`py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              format === "story"
                ? "bg-white text-neutral-950 shadow-2xs"
                : "text-neutral-500 hover:text-neutral-800"
            }`}
          >
            Story · 9:16
          </button>
          <button
            type="button"
            onClick={() => setFormat("square")}
            className={`py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              format === "square"
                ? "bg-white text-neutral-950 shadow-2xs"
                : "text-neutral-500 hover:text-neutral-800"
            }`}
          >
            Square · 1:1
          </button>
        </div>

        {/* Live Card Preview */}
        <div className="rounded-2xl bg-neutral-100/90 border border-neutral-200/80 py-4 px-3 flex items-center justify-center overflow-hidden">
          <div
            style={{
              transform: format === "story" ? "scale(0.68)" : "scale(0.84)",
              transformOrigin: "center center",
              marginTop: format === "story" ? -102 : -28,
              marginBottom: format === "story" ? -102 : -28,
            }}
            className="rounded-[20px] overflow-hidden shadow-[0_18px_40px_-14px_rgba(0,0,0,0.28)]"
          >
            <ProductShareCard
              ref={cardRef}
              format={format}
              businessName={businessName}
              storeSlug={storeSlug}
              logoUrl={logoUrl}
              brandColor={brandColor}
              productName={productName}
              priceText={priceText}
              compareAtPriceText={compareAtPriceText}
              category={category}
              imageUrl={activeImageUrl}
              displayUrl={displayUrl}
              fullUrl={fullUrl}
              badgeText={badgeText || null}
              showPrice={showPrice}
              showQr={showQr}
            />
          </div>
        </div>

        {/* Photo Picker (when multiple images exist) */}
        {images.length > 1 && (
          <div className="space-y-1.5">
            <p className="text-[11px] font-bold text-neutral-600">
              Featured photo
            </p>
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {images.map((img, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setSelectedImageIdx(idx)}
                  className={`w-12 h-12 rounded-xl overflow-hidden border-2 flex-shrink-0 cursor-pointer transition-all ${
                    selectedImageIdx === idx
                      ? "border-[#00A859] scale-105"
                      : "border-neutral-200 opacity-70 hover:opacity-100"
                  }`}
                >
                  <img
                    src={img.url}
                    alt={`Option ${idx + 1}`}
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Quick Customization */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap gap-1.5">
            {BADGE_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => setBadgeText(preset.value)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition-colors cursor-pointer ${
                  badgeText === preset.value
                    ? "bg-neutral-900 text-white border-neutral-900"
                    : "bg-white text-neutral-600 border-neutral-200 hover:border-neutral-300"
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowPrice((v) => !v)}
              className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer ${
                showPrice
                  ? "bg-[#E8F8EF] text-[#00A859] border-[#00A859]/30"
                  : "bg-neutral-50 text-neutral-500 border-neutral-200"
              }`}
            >
              {showPrice ? "Price: Shown" : "Price: Hidden"}
            </button>
            <button
              type="button"
              onClick={() => setShowQr((v) => !v)}
              className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer ${
                showQr
                  ? "bg-[#E8F8EF] text-[#00A859] border-[#00A859]/30"
                  : "bg-neutral-50 text-neutral-500 border-neutral-200"
              }`}
            >
              {showQr ? "QR: Shown" : "QR: Hidden"}
            </button>
          </div>
        </div>

        {exportError && (
          <p className="text-xs font-medium text-red-600 text-center">
            {exportError}
          </p>
        )}

        {/* Actions */}
        <div className="space-y-2 pt-1">
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleShare}
              disabled={isExporting}
              className="h-11 rounded-2xl bg-[#00A859] hover:bg-[#00964E] disabled:opacity-60 text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-sm"
            >
              <Share2 className="w-4 h-4" />
              <span>{isExporting ? "Rendering…" : "Share Card"}</span>
            </button>

            <button
              type="button"
              onClick={handleDownload}
              disabled={isExporting}
              className="h-11 rounded-2xl bg-neutral-900 hover:bg-neutral-800 disabled:opacity-60 text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Download PNG</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleCopyLink}
            className="w-full h-10 rounded-2xl border border-neutral-200 hover:bg-neutral-50 text-neutral-700 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#00A859]" />
                <span className="text-[#00A859]">Product link copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copy product link</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
