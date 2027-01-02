"use client";

import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import { resolveStorefrontAccent } from "@/lib/storefrontTheme";

export type ProductCardFormat = "story" | "square";
export type ProductCardImageFit = "cover" | "blurred" | "mat";
export type StorefrontCardVariant = "base" | "fashion-editorial";

export interface ProductShareCardProps {
  variant?: StorefrontCardVariant;
  format?: ProductCardFormat;
  imageFit?: ProductCardImageFit;
  businessName: string;
  storeSlug: string;
  logoUrl?: string | null;
  brandColor?: string | null;
  productName: string;
  priceText: string;
  compareAtPriceText?: string | null;
  category?: string | null;
  imageUrl?: string | null;
  displayUrl: string;
  fullUrl: string;
  badgeText?: string | null;
  showPrice?: boolean;
  showQr?: boolean;
}

/**
 * Customer-facing storefront product share cards:
 * - "base": Ondar Minimal (clean white, store accent, rounded-2xl)
 * - "fashion-editorial": Zuri Luxe Fashion (sharp boutique frame, serif typography)
 *
 * Rendered at 360x640 (9:16 Story) or 420x420 (1:1 Square) and exported at 3x PNG.
 */
export const ProductShareCard = React.forwardRef<
  HTMLDivElement,
  ProductShareCardProps
>(function ProductShareCard(
  {
    variant = "base",
    format = "story",
    imageFit = "blurred",
    businessName,
    logoUrl,
    brandColor,
    productName,
    priceText,
    compareAtPriceText,
    category,
    imageUrl,
    displayUrl,
    fullUrl,
    badgeText,
    showPrice = true,
    showQr = true,
  },
  ref
) {
  const accent = resolveStorefrontAccent(brandColor || "#00A859");
  const isStory = format === "story";
  const isBlurred = imageFit === "blurred";
  const isMat = imageFit === "mat";
  const isEditorial = variant === "fashion-editorial";
  const [logoFailed, setLogoFailed] = useState(false);

  useEffect(() => {
    setLogoFailed(false);
  }, [logoUrl]);

  const showLogo = Boolean(logoUrl && !logoFailed);

  const width = isStory ? 360 : 420;
  const height = isStory ? 640 : 420;

  const initials = (businessName || "O")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || "")
    .join("");

  const [qrUrl, setQrUrl] = useState<string>("");

  useEffect(() => {
    if (!fullUrl) return;
    let cancelled = false;
    QRCode.toDataURL(fullUrl, { width: 240, margin: 1 })
      .then((url) => {
        if (!cancelled) setQrUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrUrl("");
      });
    return () => {
      cancelled = true;
    };
  }, [fullUrl]);

  const renderMedia = (radiusClass: string, badgeClass: string) => (
    <div
      style={{ height: isStory ? (isEditorial ? 335 : 325) : 224 }}
      className={`relative w-full overflow-hidden ${
        isMat
          ? "bg-transparent flex items-center justify-center p-2"
          : `bg-neutral-100 ${radiusClass} ${
              isEditorial ? "" : "border border-neutral-200/80 shadow-sm"
            }`
      }`}
    >
      {imageUrl ? (
        isMat ? (
          <img
            src={imageUrl}
            alt={productName}
            style={{
              boxShadow: "0 16px 32px -10px rgba(0, 0, 0, 0.24)",
            }}
            className={`w-auto h-auto max-w-full max-h-full object-contain border-4 border-white ${
              isEditorial ? "rounded-none" : "rounded-[14px]"
            }`}
          />
        ) : (
          <>
            {isBlurred && (
              <img
                src={imageUrl}
                alt=""
                aria-hidden
                style={{
                  transform: "scale(1.18)",
                  filter: "blur(22px) brightness(0.8)",
                }}
                className="absolute inset-0 w-full h-full object-cover z-0"
              />
            )}
            <img
              src={imageUrl}
              alt={productName}
              style={
                isBlurred
                  ? { filter: "drop-shadow(0 12px 24px rgba(0, 0, 0, 0.3))" }
                  : undefined
              }
              className={`relative z-10 w-full h-full ${
                isBlurred ? "object-contain" : "object-cover"
              }`}
            />
          </>
        )
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center bg-neutral-100 text-neutral-400">
          <span className="text-3xl mb-1">🛍️</span>
          <span className="text-[11px] font-semibold">No product photo</span>
        </div>
      )}

      {badgeText && (
        <span
          style={
            isEditorial
              ? undefined
              : { backgroundColor: accent.accentHex, color: accent.accentTextHex }
          }
          className={`absolute z-20 top-2.5 left-2.5 px-2.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider shadow-sm ${badgeClass}`}
        >
          {badgeText}
        </span>
      )}
    </div>
  );

  // =====================================================================
  // VARIANT 1: FASHION EDITORIAL (Zuri Luxe)
  // =====================================================================
  if (isEditorial) {
    return (
      <div
        ref={ref}
        style={{
          width,
          height,
          backgroundColor: "#FDFDFD",
          fontFamily:
            "var(--font-geist-sans), system-ui, -apple-system, BlinkMacSystemFont, sans-serif",
        }}
        className="relative overflow-hidden flex flex-col justify-between select-none text-neutral-950"
      >
        <div
          className={`relative z-10 flex flex-col h-full justify-between ${
            isStory ? "px-6 pt-7 pb-6" : "px-5 py-4"
          }`}
        >
          {/* Editorial Top Header */}
          <div className="border-b border-neutral-900 pb-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {showLogo && logoUrl && (
                <img
                  src={logoUrl}
                  alt={businessName}
                  onError={() => setLogoFailed(true)}
                  className="w-6 h-6 object-cover border border-neutral-900/15 flex-shrink-0"
                />
              )}
              <p
                style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
                className="text-[19px] leading-none tracking-tight text-neutral-950 uppercase truncate"
              >
                {businessName}
              </p>
            </div>
            <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-neutral-500 flex-shrink-0">
              Lookbook
            </span>
          </div>

          {/* Sharp Portrait Image */}
          <div className="my-2">
            {renderMedia("rounded-none", "bg-neutral-950 text-white tracking-widest")}
          </div>

          {/* Editorial Caption & Price */}
          <div className="space-y-2.5">
            <div className="flex items-end justify-between gap-3">
              <div className="min-w-0 flex-1">
                {category && (
                  <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-neutral-500 mb-0.5 truncate">
                    {category}
                  </p>
                )}
                <h2
                  style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
                  className={`${
                    isStory ? "text-[26px]" : "text-[22px]"
                  } leading-[1.06] text-neutral-950 line-clamp-2`}
                >
                  {productName}
                </h2>
              </div>

              {showPrice && (
                <div className="text-right flex-shrink-0">
                  <p
                    className={`${
                      isStory ? "text-[20px]" : "text-[18px]"
                    } font-extrabold tracking-tight text-neutral-950`}
                  >
                    {priceText}
                  </p>
                  {compareAtPriceText && (
                    <p className="text-[10px] text-neutral-400 line-through">
                      {compareAtPriceText}
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="border-t border-neutral-200 pt-2.5 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-neutral-400">
                  Shop piece
                </p>
                <p className="text-[10.5px] font-bold text-neutral-900 break-all leading-snug mt-0.5">
                  {displayUrl}
                </p>
              </div>
              {showQr && (
                <div
                  className={`${
                    isStory ? "w-11 h-11" : "w-9 h-9"
                  } p-0.5 bg-white border border-neutral-300 flex-shrink-0`}
                >
                  <img
                    src={qrUrl}
                    alt="Product QR code"
                    crossOrigin="anonymous"
                    className="w-full h-full object-contain"
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =====================================================================
  // VARIANT 2: STOREFRONT BASE (Ondar Minimal)
  // =====================================================================
  return (
    <div
      ref={ref}
      style={{
        width,
        height,
        backgroundColor: "#FFFFFF",
        fontFamily:
          "var(--font-geist-sans), system-ui, -apple-system, BlinkMacSystemFont, sans-serif",
      }}
      className="relative overflow-hidden flex flex-col justify-between select-none text-neutral-900"
    >
      {/* Soft top accent tint */}
      <div
        aria-hidden
        style={{
          background: `linear-gradient(180deg, ${accent.accentSoftBg} 0%, transparent 100%)`,
        }}
        className="absolute top-0 inset-x-0 h-36 pointer-events-none"
      />

      <div
        className={`relative z-10 flex flex-col h-full justify-between ${
          isStory ? "px-6 pt-7 pb-6" : "px-5 py-4"
        }`}
      >
        {/* Top Store Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            {showLogo && logoUrl ? (
              <img
                src={logoUrl}
                alt={businessName}
                onError={() => setLogoFailed(true)}
                className="w-7 h-7 rounded-full object-cover border border-black/10 bg-white flex-shrink-0"
              />
            ) : (
              <div
                style={{
                  backgroundColor: accent.accentHex,
                  color: accent.accentTextHex,
                }}
                className="w-7 h-7 rounded-full text-[10px] font-black flex items-center justify-center flex-shrink-0"
              >
                {initials}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-[12.5px] font-extrabold tracking-tight text-neutral-900 truncate leading-tight">
                {businessName}
              </p>
              <p className="text-[10px] font-medium text-neutral-500 leading-tight truncate">
                Order online
              </p>
            </div>
          </div>

          <span
            style={{
              backgroundColor: accent.accentSoftBg,
              color: accent.accentHex,
            }}
            className="px-2.5 py-0.5 rounded-full text-[9px] font-extrabold uppercase tracking-wider flex-shrink-0"
          >
            In Stock
          </span>
        </div>

        {/* Hero Product Photo */}
        <div className="my-2">
          {renderMedia("rounded-2xl", "rounded-full")}
        </div>

        {/* Details & Footer */}
        <div className="space-y-2.5">
          <div className="flex items-end justify-between gap-3">
            <div className="min-w-0 flex-1">
              {category && (
                <span
                  style={{ color: accent.accentHex }}
                  className="inline-block text-[9.5px] font-bold uppercase tracking-wider truncate"
                >
                  {category}
                </span>
              )}
              <h2
                className={`${
                  isStory ? "text-[21px]" : "text-[18px]"
                } font-extrabold leading-tight tracking-tight text-neutral-900 line-clamp-2`}
              >
                {productName}
              </h2>
            </div>

            {showPrice && (
              <div className="text-right flex-shrink-0">
                <span
                  className={`${
                    isStory ? "text-[22px]" : "text-[19px]"
                  } font-black tracking-tight text-neutral-900`}
                >
                  {priceText}
                </span>
                {compareAtPriceText && (
                  <span className="block text-[10.5px] font-semibold text-neutral-400 line-through">
                    {compareAtPriceText}
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="rounded-xl bg-[#F7FAF8] border border-neutral-200/80 p-2.5 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[9px] font-bold text-neutral-500">
                Order on Ondar
              </p>
              <p
                style={{ color: accent.accentHex }}
                className="text-[10.5px] font-extrabold break-all leading-snug"
              >
                {displayUrl}
              </p>
            </div>
            {showQr && (
              <div
                className={`${
                  isStory ? "w-10 h-10" : "w-9 h-9"
                } p-0.5 rounded-lg bg-white border border-neutral-200 flex-shrink-0`}
              >
                <img
                  src={qrUrl}
                  alt="Product QR code"
                  crossOrigin="anonymous"
                  className="w-full h-full object-contain"
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
});
