"use client";

import React, { useEffect, useState } from "react";
import { getCloudinaryThumbUrl } from "@/lib/cloudinaryUrl";
import { normalizeBannerMotionStyle, type BannerMotionStyle } from "@/lib/bannerMotion";

interface StorefrontHeroBannerProps {
  images: string[];
  alt: string;
  motionStyle?: string | null;
  overlayEnabled?: boolean;
  title?: string | null;
  subtitle?: string | null;
  tagLabel?: string | null;
  accentHex?: string;
  accentTextHex?: string;
  compact?: boolean;
  onImageError?: React.ReactEventHandler<HTMLImageElement>;
}

export function StorefrontHeroBanner({
  images,
  alt,
  motionStyle,
  overlayEnabled = true,
  title,
  subtitle,
  tagLabel,
  accentHex = "#14110F",
  accentTextHex = "#FFFFFF",
  compact = false,
  onImageError,
}: StorefrontHeroBannerProps) {
  const validImages = images.filter((u) => typeof u === "string" && u.trim().length > 0);
  const style: BannerMotionStyle = normalizeBannerMotionStyle(motionStyle);
  const [slideIdx, setSlideIdx] = useState(0);

  useEffect(() => {
    setSlideIdx(0);
  }, [validImages.length, style]);

  useEffect(() => {
    if (validImages.length <= 1) return;
    if (style !== "auto_fade" && style !== "card_stack") return;
    const id = setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % validImages.length);
    }, 3500);
    return () => clearInterval(id);
  }, [validImages.length, style]);

  if (validImages.length === 0) {
    return null;
  }

  const primaryImg = getCloudinaryThumbUrl(validImages[0], 1200);
  const secondImg = getCloudinaryThumbUrl(validImages[1] || validImages[0], 1200);
  const cleanTitle = title?.trim() || "";
  const cleanSubtitle = subtitle?.trim() || "";
  const cleanTag = tagLabel?.trim() || "";

  const renderOverlay = () => {
    if (!overlayEnabled) return null;
    return (
      <div className="pointer-events-none absolute inset-0 z-10 bg-gradient-to-t from-black/75 via-black/25 to-transparent flex flex-col justify-end p-4 sm:p-5 text-white">
        {cleanTag && (
          <div className={style === "magazine_reveal" ? "overflow-hidden" : ""}>
            <span
              className={`inline-block text-[10px] font-extrabold uppercase tracking-[0.18em] text-white/85 ${
                style === "magazine_reveal" ? "animate-ondar-mag-slide-up" : ""
              }`}
            >
              {cleanTag}
            </span>
          </div>
        )}
        {cleanTitle && (
          <div className={style === "magazine_reveal" ? "overflow-hidden" : ""}>
            <h2
              className={`text-base sm:text-lg font-extrabold leading-snug mt-0.5 line-clamp-2 ${
                style === "magazine_reveal" ? "animate-ondar-mag-slide-up" : ""
              }`}
            >
              {cleanTitle}
            </h2>
          </div>
        )}
        {cleanSubtitle && (
          <div className="mt-2">
            <span
              style={{
                backgroundColor:
                  accentTextHex === "#FFFFFF" ? "rgba(255,255,255,0.16)" : "rgba(20,17,15,0.22)",
              }}
              className="inline-block px-2.5 py-1 rounded-full text-[11px] font-semibold text-white backdrop-blur-xs"
            >
              {cleanSubtitle}
            </span>
          </div>
        )}
      </div>
    );
  };

  // Style 6: Card Stack Shuffle
  if (style === "card_stack" && validImages.length >= 2) {
    const stackSubset = validImages.slice(0, 4);
    const transforms = [
      "translate3d(0, 0, 0) rotate(0deg) scale(1)",
      "translate3d(14px, 6px, 0) rotate(4deg) scale(0.95)",
      "translate3d(-14px, 8px, 0) rotate(-4deg) scale(0.9)",
      "translate3d(6px, 10px, 0) rotate(2deg) scale(0.86)",
    ];
    return (
      <section
        onClick={() => setSlideIdx((prev) => (prev + 1) % stackSubset.length)}
        className={`${compact ? "mb-0 h-28 lg:h-auto lg:aspect-[16/9]" : "mb-4 aspect-[16/9] sm:aspect-[21/9]"} relative rounded-2xl overflow-hidden border border-neutral-200 bg-neutral-950 flex items-center justify-center cursor-pointer`}
      >
        {stackSubset.map((img, i) => {
          const pos = (i - slideIdx + stackSubset.length) % stackSubset.length;
          return (
            <div
              key={`${img}-${i}`}
              style={{
                zIndex: stackSubset.length - pos,
                transform: transforms[pos] || transforms[3],
                opacity: pos === 0 ? 1 : pos === 1 ? 0.88 : 0.72,
              }}
              className="absolute w-[78%] h-[86%] rounded-xl overflow-hidden border-2 border-white/90 shadow-xl transition-all duration-700 ease-out"
            >
              <img
                src={getCloudinaryThumbUrl(img, 900)}
                alt={alt}
                onError={onImageError}
                className="w-full h-full object-cover"
              />
            </div>
          );
        })}
        {renderOverlay()}
      </section>
    );
  }

  // Style 9: Dual-Track Editorial Drift
  if (style === "dual_track") {
    const leftImgs = validImages.filter((_, i) => i % 2 === 0);
    const rightImgs = validImages.filter((_, i) => i % 2 === 1);
    const colA = leftImgs.length > 0 ? leftImgs : [validImages[0]];
    const colB = rightImgs.length > 0 ? rightImgs : [validImages[0]];
    const loopA = [...colA, ...colA, ...colA, ...colA].slice(0, 6);
    const loopB = [...colB, ...colB, ...colB, ...colB].slice(0, 6);

    return (
      <section className={`${compact ? "mb-0 h-28 lg:h-52" : "mb-4 h-52 sm:h-64"} relative rounded-2xl overflow-hidden border border-neutral-200 bg-[#14110F] p-2`}>
        <div className="grid grid-cols-2 gap-2 h-full overflow-hidden">
          <div className="flex flex-col gap-2 animate-ondar-dual-up">
            {loopA.map((u, idx) => (
              <img
                key={`a-${idx}`}
                src={getCloudinaryThumbUrl(u, 600)}
                alt={alt}
                onError={onImageError}
                className="w-full aspect-[4/3] object-cover rounded-xl shrink-0"
              />
            ))}
          </div>
          <div className="flex flex-col gap-2 animate-ondar-dual-down">
            {loopB.map((u, idx) => (
              <img
                key={`b-${idx}`}
                src={getCloudinaryThumbUrl(u, 600)}
                alt={alt}
                onError={onImageError}
                className="w-full aspect-[4/3] object-cover rounded-xl shrink-0"
              />
            ))}
          </div>
        </div>
        {renderOverlay()}
      </section>
    );
  }

  // Style 3: Lookbook Curtain Wipe
  if (style === "curtain_wipe" && validImages.length >= 2) {
    return (
      <section className={`${compact ? "mb-0 h-28 lg:h-auto lg:aspect-[16/9]" : "mb-4 aspect-[16/9] sm:aspect-[21/9]"} relative rounded-2xl overflow-hidden border border-neutral-200 bg-neutral-950`}>
        <img
          src={secondImg}
          alt={alt}
          onError={onImageError}
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 overflow-hidden animate-ondar-lookbook-wipe">
          <img
            src={primaryImg}
            alt={alt}
            onError={onImageError}
            className="w-full h-full object-cover"
          />
        </div>
        <div className="absolute top-0 bottom-0 w-0.5 bg-white/85 shadow-md z-10 animate-ondar-lookbook-line" />
        {renderOverlay()}
      </section>
    );
  }

  // Style 2: Auto-Fade Multi-Image Hero
  if (style === "auto_fade" && validImages.length >= 2) {
    return (
      <section className={`${compact ? "mb-0 h-28 lg:h-auto lg:aspect-[16/9]" : "mb-4 aspect-[16/9] sm:aspect-[21/9]"} relative rounded-2xl overflow-hidden border border-neutral-200 bg-neutral-950`}>
        {validImages.map((u, idx) => (
          <img
            key={`${u}-${idx}`}
            src={getCloudinaryThumbUrl(u, 1200)}
            alt={alt}
            onError={onImageError}
            className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-700 ${
              idx === slideIdx ? "opacity-100 animate-ondar-pdp-zoom" : "opacity-0"
            }`}
          />
        ))}
        <div className="absolute top-3 right-3 z-20 flex gap-1.5 bg-black/40 backdrop-blur-xs px-2 py-1 rounded-full">
          {validImages.map((_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setSlideIdx(idx)}
              className={`h-1.5 rounded-full transition-all cursor-pointer ${
                idx === slideIdx ? "w-4 bg-white" : "w-1.5 bg-white/50"
              }`}
              aria-label={`Slide ${idx + 1}`}
            />
          ))}
        </div>
        {renderOverlay()}
      </section>
    );
  }

  // Single-image motion styles: ken_burns, float_3d, shimmer, focus_pull, magazine_reveal, or none
  const imgClass =
    style === "ken_burns"
      ? "animate-ondar-ken-burns"
      : style === "focus_pull"
      ? "animate-ondar-focus-pull"
      : style === "magazine_reveal"
      ? "animate-ondar-mag-scale"
      : "";

  const wrapperClass =
    style === "float_3d"
      ? "animate-ondar-float-3d shadow-xl"
      : "";

  return (
    <section
      style={{ backgroundColor: accentHex }}
      className={`${compact ? "mb-0 h-28 lg:h-auto lg:aspect-[16/9]" : "mb-4 aspect-[16/9] sm:aspect-[21/9]"} relative rounded-2xl overflow-hidden border border-neutral-200 ${wrapperClass}`}
    >
      <img
        src={primaryImg}
        alt={alt}
        loading="lazy"
        decoding="async"
        onError={onImageError}
        className={`w-full h-full object-cover ${imgClass}`}
      />
      {style === "shimmer" && (
        <div
          className="pointer-events-none absolute inset-0 z-10 animate-ondar-shimmer-sweep"
          style={{
            background:
              "linear-gradient(115deg, transparent 35%, rgba(255,255,255,0.28) 50%, transparent 65%)",
          }}
        />
      )}
      {renderOverlay()}
    </section>
  );
}
