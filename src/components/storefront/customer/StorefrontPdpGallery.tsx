"use client";

import React, { useEffect, useRef, useState } from "react";
import { RotateCw } from "lucide-react";
import { getCloudinaryThumbUrl } from "@/lib/cloudinaryUrl";

interface StorefrontPdpGalleryProps {
  images: string[];
  alt: string;
  activeIndex: number;
  onSelectIndex: (idx: number) => void;
  autoFade?: boolean;
  onImageError?: React.ReactEventHandler<HTMLImageElement>;
  imgClassName?: string;
}

export function StorefrontPdpGallery({
  images,
  alt,
  activeIndex,
  onSelectIndex,
  autoFade = true,
  onImageError,
  imgClassName = "object-cover",
}: StorefrontPdpGalleryProps) {
  const [paused, setPaused] = useState(false);
  const [spinMode, setSpinMode] = useState(false);
  const [spinAngle, setSpinAngle] = useState(0);
  const dragStartX = useRef<number | null>(null);
  const dragStartAngle = useRef<number>(0);

  useEffect(() => {
    if (!autoFade || paused || spinMode || images.length <= 1) return;
    const id = setInterval(() => {
      onSelectIndex((activeIndex + 1) % images.length);
    }, 3500);
    return () => clearInterval(id);
  }, [autoFade, paused, spinMode, images.length, activeIndex, onSelectIndex]);

  // Smooth auto-spin when 3D Spin is toggled ON
  useEffect(() => {
    if (!spinMode) {
      setSpinAngle(0);
      return;
    }
    let rafId = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = now - last;
      last = now;
      setSpinAngle((prev) => {
        const next = prev + dt * 0.045;
        if (images.length > 1) {
          const normalized = ((next % 360) + 360) % 360;
          const step = 360 / images.length;
          const targetIdx = Math.floor(normalized / step) % images.length;
          if (targetIdx !== activeIndex) {
            onSelectIndex(targetIdx);
          }
        }
        return next;
      });
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [spinMode, images.length, activeIndex, onSelectIndex]);

  if (images.length === 0) return null;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!spinMode) return;
    dragStartX.current = e.clientX;
    dragStartAngle.current = spinAngle;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!spinMode || dragStartX.current === null) return;
    const deltaX = e.clientX - dragStartX.current;
    const nextAngle = dragStartAngle.current + deltaX * 0.7;
    setSpinAngle(nextAngle);
    if (images.length > 1) {
      const normalized = ((nextAngle % 360) + 360) % 360;
      const step = 360 / images.length;
      const targetIdx = Math.floor(normalized / step) % images.length;
      if (targetIdx !== activeIndex) {
        onSelectIndex(targetIdx);
      }
    }
  };

  const handlePointerUp = () => {
    dragStartX.current = null;
  };

  // Single photo uses gentle showcase sway (-18deg to +18deg); multi-photo spins full 360deg
  const displayRotateY =
    !spinMode
      ? 0
      : images.length === 1
      ? Math.sin((spinAngle * Math.PI) / 180) * 18
      : spinAngle;

  return (
    <div
      className="relative w-full h-full select-none"
      style={{ perspective: "1100px" }}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => {
        setPaused(false);
        handlePointerUp();
      }}
      onTouchStart={() => setPaused(true)}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
    >
      <div
        className="relative w-full h-full transition-transform duration-75"
        style={{
          transform: spinMode ? `rotateY(${displayRotateY}deg)` : "none",
          transformStyle: "preserve-3d",
        }}
      >
        {images.map((url, idx) => (
          <img
            key={`${url}-${idx}`}
            src={getCloudinaryThumbUrl(url, 1200)}
            alt={`${alt} ${idx + 1}`}
            decoding="async"
            draggable={false}
            onError={onImageError}
            className={`absolute inset-0 w-full h-full transition-opacity duration-500 ${imgClassName} ${
              idx === activeIndex
                ? `opacity-100 z-1 ${!spinMode ? "animate-ondar-pdp-zoom" : ""}`
                : "opacity-0 z-0 pointer-events-none"
            }`}
          />
        ))}
      </div>

      {/* Zero-credit 3D Spin toggle */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setSpinMode((prev) => !prev);
        }}
        className={`absolute top-3 right-3 z-10 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold backdrop-blur-xs border transition-colors cursor-pointer ${
          spinMode
            ? "bg-neutral-950 text-white border-neutral-950"
            : "bg-white/85 text-neutral-900 border-neutral-200 hover:bg-white"
        }`}
      >
        <RotateCw className={`w-3 h-3 ${spinMode ? "animate-spin" : ""}`} />
        <span>{spinMode ? "Spinning" : "3D Spin"}</span>
      </button>

      {images.length > 1 && (
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1.5 bg-black/45 backdrop-blur-xs px-2.5 py-1.5 rounded-full">
          {images.map((_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => {
                setPaused(true);
                setSpinMode(false);
                onSelectIndex(idx);
              }}
              aria-label={`Photo ${idx + 1}`}
              className={`h-1.5 rounded-full transition-all cursor-pointer ${
                idx === activeIndex ? "w-4 bg-white" : "w-1.5 bg-white/45"
              }`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
