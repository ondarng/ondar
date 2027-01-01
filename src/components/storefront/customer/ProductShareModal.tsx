"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  Check,
  Copy,
  Download,
  Share2,
  X,
} from "lucide-react";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";
import {
  ProductShareCard,
  type ProductCardFormat,
  type ProductCardImageFit,
  type StorefrontCardVariant,
} from "@/components/storefront/ProductShareCard";
import {
  dataUrlToPngFile,
  downloadDataUrl,
  renderProductCardToPngDataUrl,
} from "@/lib/productCardImage";

export interface ProductShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  product: {
    name: string;
    slug: string;
    priceKobo: string;
    compareAtPriceKobo?: string | null;
    imageUrl?: string;
    category?: string | null;
  };
  businessName: string;
  storeSlug: string;
  variant?: StorefrontCardVariant;
  brandColor?: string | null;
  logoUrl?: string | null;
}

export function ProductShareModal({
  isOpen,
  onClose,
  product,
  businessName,
  storeSlug,
  variant = "base",
  brandColor,
  logoUrl,
}: ProductShareModalProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [format, setFormat] = useState<ProductCardFormat>("story");
  const [imageFit, setImageFit] = useState<ProductCardImageFit>("blurred");
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCaption, setCopiedCaption] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const nairaPrice = useMemo(
    () => Math.max(0, Math.round(Number(product.priceKobo || 0) / 100)).toLocaleString("en-NG"),
    [product.priceKobo]
  );

  const compareAtText = useMemo(() => {
    if (!product.compareAtPriceKobo) return null;
    const compareNaira = Math.round(Number(product.compareAtPriceKobo) / 100);
    const currentNaira = Math.round(Number(product.priceKobo || 0) / 100);
    if (!Number.isFinite(compareNaira) || compareNaira <= currentNaira) return null;
    return `₦${compareNaira.toLocaleString("en-NG")}`;
  }, [product.compareAtPriceKobo, product.priceKobo]);

  if (!isOpen) return null;

  const productPath = `${storeSlug}.ondar.ng/p/${product.slug}`;
  const fullUrl = `https://${productPath}`;
  const priceText = `₦${nairaPrice}`;
  const shopNowCaption = `Shop ${product.name} (${priceText}) from ${businessName} — order now: ${fullUrl}`;
  const filename = `${storeSlug}-${product.slug}-${format}.png`;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleCopyCaption = async () => {
    try {
      await navigator.clipboard.writeText(shopNowCaption);
      setCopiedCaption(true);
      setTimeout(() => setCopiedCaption(false), 2200);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleShareToSocials = async () => {
    setIsExporting(true);
    setExportError(null);
    try {
      const dataUrl = await renderProductCardToPngDataUrl(cardRef.current);
      if (!dataUrl) {
        setExportError("Could not generate card image. Try copying the link instead.");
        return;
      }

      const file = await dataUrlToPngFile(dataUrl, filename);

      if (
        typeof navigator !== "undefined" &&
        typeof navigator.share === "function" &&
        navigator.canShare?.({ files: [file] })
      ) {
        await navigator.share({
          title: `${product.name} — ${businessName}`,
          text: shopNowCaption,
          files: [file],
        });
        return;
      }

      // Desktop / unsupported browser fallback: copy caption + download image
      try {
        await navigator.clipboard.writeText(shopNowCaption);
        setCopiedCaption(true);
        setTimeout(() => setCopiedCaption(false), 2500);
      } catch {
        // Ignore clipboard failure
      }
      downloadDataUrl(dataUrl, filename);
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return;
      setExportError("Could not open share sheet. Try downloading the image.");
    } finally {
      setIsExporting(false);
    }
  };

  const handleWhatsAppShare = () => {
    const waUrl = `https://wa.me/?text=${encodeURIComponent(shopNowCaption)}`;
    window.open(waUrl, "_blank", "noopener,noreferrer");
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
      setExportError("Image download failed. Please try again.");
    } finally {
      setIsExporting(false);
    }
  };

  const isStory = format === "story";

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="w-full max-w-[440px] max-h-[92vh] overflow-y-auto bg-white rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl border border-neutral-100 flex flex-col space-y-3.5">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-emerald-50 text-[#00A859] flex items-center justify-center">
              <Share2 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-black text-neutral-900">Share Product</h3>
              <p className="text-[11px] text-neutral-500">
                {variant === "fashion-editorial" ? "Fashion Editorial Card" : "Storefront Product Card"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-neutral-100 hover:bg-neutral-200 flex items-center justify-center text-neutral-500 hover:text-neutral-900 transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Format & Framing Switchers */}
        <div className="flex items-center justify-between gap-2">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-neutral-100 flex-1">
            <button
              type="button"
              onClick={() => setFormat("story")}
              className={`py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                isStory ? "bg-white text-neutral-950 shadow-2xs" : "text-neutral-500 hover:text-neutral-800"
              }`}
            >
              Story · 9:16
            </button>
            <button
              type="button"
              onClick={() => setFormat("square")}
              className={`py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                !isStory ? "bg-white text-neutral-950 shadow-2xs" : "text-neutral-500 hover:text-neutral-800"
              }`}
            >
              Square · 1:1
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-neutral-100 flex-1">
            <button
              type="button"
              onClick={() => setImageFit("blurred")}
              className={`py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                imageFit === "blurred"
                  ? "bg-white text-neutral-950 shadow-2xs"
                  : "text-neutral-500 hover:text-neutral-800"
              }`}
            >
              Blurred
            </button>
            <button
              type="button"
              onClick={() => setImageFit("cover")}
              className={`py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                imageFit === "cover"
                  ? "bg-white text-neutral-950 shadow-2xs"
                  : "text-neutral-500 hover:text-neutral-800"
              }`}
            >
              Fill
            </button>
          </div>
        </div>

        {/* Live Card Preview */}
        <div className="rounded-2xl bg-neutral-100/90 border border-neutral-200/80 py-3 px-2 flex items-center justify-center overflow-hidden">
          <div
            style={{
              transform: isStory ? "scale(0.62)" : "scale(0.76)",
              transformOrigin: "center center",
              marginTop: isStory ? -121 : -50,
              marginBottom: isStory ? -121 : -50,
            }}
            className="rounded-[20px] overflow-hidden shadow-[0_18px_40px_-14px_rgba(0,0,0,0.28)]"
          >
            <ProductShareCard
              ref={cardRef}
              variant={variant}
              format={format}
              imageFit={imageFit}
              businessName={businessName}
              storeSlug={storeSlug}
              logoUrl={logoUrl}
              brandColor={brandColor}
              productName={product.name}
              priceText={priceText}
              compareAtPriceText={compareAtText}
              category={product.category}
              imageUrl={product.imageUrl || null}
              displayUrl={productPath}
              fullUrl={fullUrl}
            />
          </div>
        </div>

        {/* Ready-to-post Shop Now Caption */}
        <div className="rounded-xl bg-[#F8FAF9] border border-neutral-200/80 p-2.5 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">
              Shop-now caption (included when sharing)
            </span>
            <button
              type="button"
              onClick={handleCopyCaption}
              className="text-[11px] font-bold text-[#00A859] hover:underline flex items-center gap-1 cursor-pointer"
            >
              {copiedCaption ? (
                <>
                  <Check className="w-3 h-3" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" />
                  <span>Copy text</span>
                </>
              )}
            </button>
          </div>
          <p className="text-[11px] text-neutral-700 leading-snug break-words">
            {shopNowCaption}
          </p>
        </div>

        {exportError && (
          <p className="text-xs font-medium text-red-600 text-center">{exportError}</p>
        )}

        {/* Action Buttons */}
        <div className="space-y-2">
          <button
            type="button"
            onClick={handleShareToSocials}
            disabled={isExporting}
            className="w-full h-11 rounded-xl bg-neutral-950 hover:bg-neutral-800 disabled:opacity-60 text-white font-bold text-xs flex items-center justify-center gap-2 transition-all active:scale-[0.99] cursor-pointer shadow-sm"
          >
            <Share2 className="w-4 h-4" />
            <span>{isExporting ? "Preparing card…" : "Share Card + Shop Now Text"}</span>
          </button>

          <button
            type="button"
            onClick={handleWhatsAppShare}
            className="w-full h-10 rounded-xl bg-[#25D366] hover:bg-[#20bd5a] text-white font-bold text-xs flex items-center justify-center gap-2 transition-all active:scale-[0.99] cursor-pointer"
          >
            <WhatsAppIcon className="w-4 h-4 text-white" />
            <span>Send Shop Link on WhatsApp</span>
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleDownload}
              disabled={isExporting}
              className="h-10 rounded-xl border border-neutral-200 hover:bg-neutral-50 disabled:opacity-60 text-neutral-800 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-neutral-600" />
              <span>Download PNG</span>
            </button>

            <button
              type="button"
              onClick={handleCopyLink}
              className="h-10 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-800 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              {copiedLink ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span className="text-emerald-700">Link Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-neutral-600" />
                  <span>Copy Link</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
