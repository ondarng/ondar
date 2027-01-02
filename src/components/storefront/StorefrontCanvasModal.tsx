"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { Check, Eye, Image as ImageIcon, Loader2, Palette, Trash2, Upload, X } from "lucide-react";
import { compressImageFileToDataUrl } from "@/lib/imageCompress";
import { resolveStorefrontAccent } from "@/lib/storefrontTheme";
import { BANNER_MOTION_STYLES, normalizeBannerMotionStyle } from "@/lib/bannerMotion";
import { StorefrontHeroBanner } from "./StorefrontHeroBanner";

export interface StorefrontCanvasModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialBusinessName: string;
  initialDescription?: string | null;
  initialBannerUrl?: string | null;
  initialBannerImages?: string[];
  initialBannerOverlayEnabled?: boolean;
  initialBannerMotionStyle?: string | null;
  initialBannerTitle?: string | null;
  initialBannerSubtitle?: string | null;
  initialBrandColor?: string | null;
  initialTemplateId?: string | null;
  initialLogoUrl?: string | null;
  initialCity?: string;
  initialState?: string;
  storeSlug?: string;
  onSaved?: (updated: {
    businessName: string;
    description: string;
    bannerUrl: string | null;
    bannerImages?: string[];
    bannerOverlayEnabled?: boolean;
    bannerMotionStyle?: string;
    bannerTitle?: string | null;
    bannerSubtitle?: string | null;
    brandColor: string;
    templateId: string;
  }) => void;
}

const BRAND_PRESETS = [
  { hex: "#14110F", label: "Obsidian" },
  { hex: "#008751", label: "Ondar Green" },
  { hex: "#9A3412", label: "Terracotta" },
  { hex: "#1E3A8A", label: "Royal Navy" },
  { hex: "#581C87", label: "Plum" },
  { hex: "#115E59", label: "Deep Teal" },
];

export function StorefrontCanvasModal({
  isOpen,
  onClose,
  initialBusinessName,
  initialDescription,
  initialBannerUrl,
  initialBannerImages = [],
  initialBannerOverlayEnabled = true,
  initialBannerMotionStyle = "none",
  initialBannerTitle = "",
  initialBannerSubtitle = "",
  initialBrandColor,
  initialTemplateId = "default",
  initialLogoUrl,
  initialCity = "Lagos",
  initialState = "Nigeria",
  storeSlug = "shop",
  onSaved,
}: StorefrontCanvasModalProps) {
  const fileInputId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const resolvedInitialImages =
    initialBannerImages && initialBannerImages.length > 0
      ? initialBannerImages
      : initialBannerUrl
      ? [initialBannerUrl]
      : [];

  const [businessName, setBusinessName] = useState(initialBusinessName || "My Store");
  const [description, setDescription] = useState(initialDescription || "");
  const [bannerImages, setBannerImages] = useState<string[]>(resolvedInitialImages);
  const [bannerOverlayEnabled, setBannerOverlayEnabled] = useState<boolean>(
    initialBannerOverlayEnabled
  );
  const [bannerMotionStyle, setBannerMotionStyle] = useState<string>(
    normalizeBannerMotionStyle(initialBannerMotionStyle)
  );
  const [bannerTitle, setBannerTitle] = useState<string>(initialBannerTitle || "");
  const [bannerSubtitle, setBannerSubtitle] = useState<string>(initialBannerSubtitle || "");
  const [brandColor, setBrandColor] = useState<string>(initialBrandColor || "#14110F");
  const [templateId, setTemplateId] = useState<"default" | "fashion">(
    initialTemplateId === "fashion" ? "fashion" : "default"
  );

  const [isCompressing, setIsCompressing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setBusinessName(initialBusinessName || "My Store");
      setDescription(initialDescription || "");
      setBannerImages(
        initialBannerImages && initialBannerImages.length > 0
          ? initialBannerImages
          : initialBannerUrl
          ? [initialBannerUrl]
          : []
      );
      setBannerOverlayEnabled(initialBannerOverlayEnabled);
      setBannerMotionStyle(normalizeBannerMotionStyle(initialBannerMotionStyle));
      setBannerTitle(initialBannerTitle || "");
      setBannerSubtitle(initialBannerSubtitle || "");
      setBrandColor(initialBrandColor || "#14110F");
      setTemplateId(initialTemplateId === "fashion" ? "fashion" : "default");
      setSaveSuccess(false);
      setErrorMessage(null);
    }
  }, [
    isOpen,
    initialBusinessName,
    initialDescription,
    initialBannerUrl,
    initialBannerImages,
    initialBannerOverlayEnabled,
    initialBannerMotionStyle,
    initialBannerTitle,
    initialBannerSubtitle,
    initialBrandColor,
    initialTemplateId,
  ]);

  if (!isOpen) return null;

  const theme = resolveStorefrontAccent(brandColor);
  const initials =
    (businessName || "Store")
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0])
      .join("")
      .toUpperCase() || "ST";

  const handleImageFiles = async (files: FileList | File[]) => {
    const fileArr = Array.from(files).filter((f) => f.type.startsWith("image/"));
    if (fileArr.length === 0) return;

    setErrorMessage(null);
    setIsCompressing(true);
    try {
      const remainingSlots = Math.max(0, 5 - bannerImages.length);
      const toProcess = fileArr.slice(0, remainingSlots || 1);
      const compressedList: string[] = [];
      for (const file of toProcess) {
        const compressed = await compressImageFileToDataUrl(file, {
          maxWidth: 1200,
          maxHeight: 1200,
          quality: 0.82,
        });
        compressedList.push(compressed);
      }
      setBannerImages((prev) => [...prev, ...compressedList].slice(0, 5));
    } catch (err: any) {
      setErrorMessage(
        err?.message || "Could not process that image. Please choose a JPG, PNG, or WebP photo."
      );
    } finally {
      setIsCompressing(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files?.length) {
      handleImageFiles(e.dataTransfer.files);
    }
  };

  const handleSave = async () => {
    if (isSaving || isCompressing) return;
    setIsSaving(true);
    setSaveSuccess(false);
    setErrorMessage(null);

    try {
      const primaryBanner = bannerImages[0] || null;
      const res = await fetch("/api/settings/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          templateId,
          businessName: businessName.trim(),
          description: description.trim(),
          brandColor,
          bannerImageUrl: primaryBanner,
          bannerImages,
          bannerOverlayEnabled,
          bannerMotionStyle,
          bannerTitle: bannerTitle.trim() || null,
          bannerSubtitle: bannerSubtitle.trim() || null,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        const savedImages: string[] =
          Array.isArray(data.profile?.bannerImages) && data.profile.bannerImages.length > 0
            ? data.profile.bannerImages
            : data.profile?.bannerImageUrl
            ? [data.profile.bannerImageUrl]
            : bannerImages;
        setBannerImages(savedImages);
        setSaveSuccess(true);
        if (onSaved) {
          onSaved({
            businessName: businessName.trim(),
            description: description.trim(),
            bannerUrl: savedImages[0] || null,
            bannerImages: savedImages,
            bannerOverlayEnabled,
            bannerMotionStyle,
            bannerTitle: bannerTitle.trim() || null,
            bannerSubtitle: bannerSubtitle.trim() || null,
            brandColor,
            templateId,
          });
        }
        setTimeout(() => {
          setSaveSuccess(false);
        }, 2500);
      } else {
        setErrorMessage(data.error || "Could not save storefront appearance.");
      }
    } catch {
      setErrorMessage("Network error. Please try again.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs"
    >
      <div
        className="w-full max-w-[520px] max-h-[92vh] bg-white rounded-3xl shadow-2xl flex flex-col overflow-hidden border border-neutral-200 text-neutral-950"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 px-5 border-b border-neutral-100 flex items-center justify-between bg-neutral-50/60">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-[#008751] flex items-center justify-center">
              <Palette className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-neutral-950 leading-none">
                Customize Storefront Appearance
              </h2>
              <p className="text-[11px] text-neutral-500 mt-1">
                Brand color, banner photo, and headline
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-neutral-100 hover:bg-neutral-200 flex items-center justify-center text-neutral-500 hover:text-neutral-900 transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* 0. Storefront Template */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-neutral-900">
              Storefront template
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setTemplateId("default")}
                className={`p-3 rounded-xl border text-left cursor-pointer transition-colors ${
                  templateId === "default"
                    ? "border-neutral-950 bg-neutral-950 text-white"
                    : "border-neutral-200 bg-white text-neutral-900 hover:bg-neutral-50"
                }`}
              >
                <div className="text-xs font-bold">Ondar Minimal</div>
                <div
                  className={`text-[11px] mt-0.5 ${
                    templateId === "default" ? "text-white/75" : "text-neutral-500"
                  }`}
                >
                  Clean universal shop
                </div>
              </button>

              <button
                type="button"
                onClick={() => setTemplateId("fashion")}
                className={`p-3 rounded-xl border text-left cursor-pointer transition-colors ${
                  templateId === "fashion"
                    ? "border-neutral-950 bg-neutral-950 text-white"
                    : "border-neutral-200 bg-[#FDFCFB] text-neutral-900 hover:bg-neutral-50"
                }`}
              >
                <div
                  style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
                  className="text-xs font-bold tracking-wider uppercase"
                >
                  Fashion Editorial
                </div>
                <div
                  className={`text-[11px] mt-0.5 ${
                    templateId === "fashion" ? "text-white/75" : "text-neutral-500"
                  }`}
                >
                  3:4 lookbook &amp; swatches
                </div>
              </button>
            </div>
          </div>

          {/* 1. Accurate Live Storefront v2 Preview */}
          <div>
            <div className="flex items-center gap-1.5 text-xs font-bold text-neutral-700 mb-2">
              <Eye className="w-3.5 h-3.5 text-[#008751]" />
              <span>Live Storefront Preview</span>
            </div>

            <div className="rounded-2xl border border-neutral-200 bg-white p-3.5 space-y-3 shadow-2xs">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {initialLogoUrl ? (
                    <img
                      src={initialLogoUrl}
                      alt={businessName}
                      className="w-8 h-8 rounded-full object-cover border border-neutral-200"
                    />
                  ) : (
                    <div
                      style={{ backgroundColor: theme.accentHex, color: theme.accentTextHex }}
                      className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold"
                    >
                      {initials}
                    </div>
                  )}
                  <div>
                    <div className="text-xs font-bold text-neutral-950 leading-tight">
                      {businessName || "Your Store"}
                    </div>
                    <div className="text-[11px] text-neutral-500 leading-tight">
                      {initialCity}, {initialState}
                    </div>
                  </div>
                </div>
                <div className="h-8 px-2.5 rounded-full border border-neutral-200 text-[11px] font-bold flex items-center gap-1.5">
                  <span>Bag</span>
                  <span
                    style={{ backgroundColor: theme.accentHex, color: theme.accentTextHex }}
                    className="px-1.5 py-0.5 rounded-full text-[10px]"
                  >
                    1
                  </span>
                </div>
              </div>

              {bannerImages.length > 0 ? (
                <StorefrontHeroBanner
                  images={bannerImages}
                  alt="Banner preview"
                  motionStyle={bannerMotionStyle}
                  overlayEnabled={bannerOverlayEnabled}
                  tagLabel={businessName || "Storefront"}
                  title={
                    bannerTitle.trim() ||
                    description.trim() ||
                    `Browse and order directly from ${businessName || "our store"}.`
                  }
                  subtitle={bannerSubtitle.trim() || `${initialCity}, ${initialState}`}
                  accentHex={theme.accentHex}
                  accentTextHex={theme.accentTextHex}
                />
              ) : (
                <div
                  style={{ backgroundColor: theme.accentHex, color: theme.accentTextHex }}
                  className="rounded-xl overflow-hidden flex items-stretch justify-between min-h-[104px]"
                >
                  <div className="p-3.5 flex-1 min-w-0 flex flex-col justify-center">
                    <div className="text-[10px] font-semibold uppercase tracking-wider opacity-80">
                      {businessName || "Storefront"}
                    </div>
                    <p className="text-xs font-bold leading-snug mt-1 line-clamp-2">
                      {bannerTitle.trim() ||
                        description.trim() ||
                        `Browse and order directly from ${businessName || "our store"}.`}
                    </p>
                  </div>
                  <div className="w-24 sm:w-28 shrink-0 bg-black/15 flex items-center justify-center overflow-hidden">
                    <ImageIcon className="w-5 h-5 opacity-60" />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 2. Brand Color */}
          <div className="space-y-2.5">
            <label className="block text-xs font-bold text-neutral-900">Brand color</label>
            <div className="grid grid-cols-3 gap-2">
              {BRAND_PRESETS.map((preset) => {
                const active = brandColor.toUpperCase() === preset.hex.toUpperCase();
                return (
                  <button
                    key={preset.hex}
                    type="button"
                    onClick={() => setBrandColor(preset.hex)}
                    className={`h-10 px-2.5 rounded-xl border text-xs font-semibold flex items-center gap-2 cursor-pointer transition-colors ${
                      active
                        ? "border-neutral-950 bg-neutral-50 text-neutral-950"
                        : "border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50"
                    }`}
                  >
                    <span
                      className="w-4 h-4 rounded-full shrink-0 border border-black/10"
                      style={{ backgroundColor: preset.hex }}
                    />
                    <span className="truncate">{preset.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 pt-1">
              <span className="text-xs font-semibold text-neutral-600">Custom:</span>
              <input
                type="color"
                value={/^#[0-9a-fA-F]{6}$/.test(brandColor) ? brandColor : "#14110F"}
                onChange={(e) => setBrandColor(e.target.value.toUpperCase())}
                className="w-9 h-9 rounded-lg border border-neutral-200 cursor-pointer bg-white p-0.5"
              />
              <input
                type="text"
                value={brandColor}
                onChange={(e) => setBrandColor(e.target.value)}
                placeholder="#14110F"
                className="w-28 h-9 px-3 rounded-xl border border-neutral-200 bg-white text-xs font-mono font-bold text-neutral-950 uppercase focus:outline-none focus:border-neutral-900"
              />
            </div>
          </div>

          {/* 3. Banner Photos (up to 5) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-bold text-neutral-900">
                Banner photos <span className="font-normal text-neutral-400">({bannerImages.length}/5)</span>
              </label>
              {bannerImages.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setBannerImages([]);
                    if (fileInputRef.current) fileInputRef.current.value = "";
                  }}
                  className="text-xs font-semibold text-red-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear all</span>
                </button>
              )}
            </div>

            {bannerImages.length > 0 && (
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {bannerImages.map((imgUrl, idx) => (
                  <div
                    key={`${imgUrl.slice(0, 32)}-${idx}`}
                    className="relative w-16 h-12 rounded-xl overflow-hidden border border-neutral-200 shrink-0 bg-neutral-100"
                  >
                    <img src={imgUrl} alt={`Banner ${idx + 1}`} className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() =>
                        setBannerImages((prev) => prev.filter((_, itemIdx) => itemIdx !== idx))
                      }
                      className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-black/70 text-white flex items-center justify-center text-[10px] cursor-pointer"
                      aria-label={`Remove banner ${idx + 1}`}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}

            {bannerImages.length < 5 && (
              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className="border border-dashed border-neutral-300 hover:border-neutral-900 rounded-2xl p-3.5 text-center cursor-pointer transition-colors bg-neutral-50/70"
              >
                <input
                  ref={fileInputRef}
                  id={fileInputId}
                  type="file"
                  multiple
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files?.length) handleImageFiles(e.target.files);
                    e.target.value = "";
                  }}
                />
                <div className="flex items-center justify-center gap-2 text-xs font-semibold text-neutral-800">
                  {isCompressing ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Optimizing photos...</span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-4 h-4" />
                      <span>
                        {bannerImages.length > 0
                          ? `Add more banner photos (${5 - bannerImages.length} left)`
                          : "Upload 1–5 banner photos"}
                      </span>
                    </>
                  )}
                </div>
                <p className="text-[11px] text-neutral-500 mt-1">
                  Upload 2+ photos to unlock Auto-Fade, Curtain Wipe, Card Stack &amp; Dual Drift motion.
                </p>
              </div>
            )}

            <div className="pt-2 space-y-1.5">
              <label className="block text-xs font-bold text-neutral-900">
                Banner style
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setBannerOverlayEnabled(true)}
                  className={`p-2.5 rounded-xl border text-left cursor-pointer transition-colors ${
                    bannerOverlayEnabled
                      ? "border-neutral-950 bg-neutral-950 text-white"
                      : "border-neutral-200 bg-white text-neutral-700 hover:border-neutral-400"
                  }`}
                >
                  <div className="text-xs font-bold">Ondar Overlay</div>
                  <div
                    className={`text-[10.5px] mt-0.5 ${
                      bannerOverlayEnabled ? "text-white/75" : "text-neutral-500"
                    }`}
                  >
                    Editable text + subtle dim
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setBannerOverlayEnabled(false)}
                  className={`p-2.5 rounded-xl border text-left cursor-pointer transition-colors ${
                    !bannerOverlayEnabled
                      ? "border-neutral-950 bg-neutral-950 text-white"
                      : "border-neutral-200 bg-white text-neutral-700 hover:border-neutral-400"
                  }`}
                >
                  <div className="text-xs font-bold">Clean Banner</div>
                  <div
                    className={`text-[10.5px] mt-0.5 ${
                      !bannerOverlayEnabled ? "text-white/75" : "text-neutral-500"
                    }`}
                  >
                    Full control, no overlay
                  </div>
                </button>
              </div>
            </div>

            {bannerOverlayEnabled && (
              <div className="pt-2 space-y-2 rounded-2xl border border-neutral-200 bg-neutral-50/70 p-3">
                <label className="block text-xs font-bold text-neutral-900">
                  Banner overlay text <span className="font-normal text-neutral-400">(optional)</span>
                </label>
                <input
                  type="text"
                  value={bannerTitle}
                  onChange={(e) => setBannerTitle(e.target.value)}
                  maxLength={100}
                  placeholder="Headline (e.g. New Harmattan Drop — 20% Off)"
                  className="w-full h-9 px-3 rounded-xl border border-neutral-200 bg-white text-xs font-medium text-neutral-900 focus:outline-none focus:border-neutral-900"
                />
                <input
                  type="text"
                  value={bannerSubtitle}
                  onChange={(e) => setBannerSubtitle(e.target.value)}
                  maxLength={100}
                  placeholder="Pill / Subtitle (e.g. Same-day Lagos delivery)"
                  className="w-full h-9 px-3 rounded-xl border border-neutral-200 bg-white text-xs font-medium text-neutral-900 focus:outline-none focus:border-neutral-900"
                />
              </div>
            )}

            <div className="pt-2 space-y-1.5">
              <label className="block text-xs font-bold text-neutral-900">
                Banner motion style <span className="font-normal text-neutral-400">(0 credits)</span>
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {BANNER_MOTION_STYLES.map((preset) => {
                  const active = bannerMotionStyle === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setBannerMotionStyle(preset.id)}
                      className={`p-2 rounded-xl border text-left cursor-pointer transition-colors ${
                        active
                          ? "border-neutral-950 bg-neutral-950 text-white"
                          : "border-neutral-200 bg-white text-neutral-700 hover:border-neutral-400"
                      }`}
                    >
                      <div className="text-[11.5px] font-bold leading-tight">{preset.label}</div>
                      <div
                        className={`text-[10px] mt-0.5 leading-tight ${
                          active ? "text-white/75" : "text-neutral-500"
                        }`}
                      >
                        {preset.hint}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 4. Store Name & Banner Text */}
          <div className="space-y-3 pt-1 border-t border-neutral-100">
            <div>
              <label className="block text-xs font-bold text-neutral-900 mb-1">
                Store display name
              </label>
              <input
                type="text"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-neutral-200 bg-white text-sm text-neutral-950 focus:outline-none focus:border-neutral-900"
                placeholder="e.g. Amara Studio"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-neutral-900 mb-1">
                Banner text / short description
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full p-3 rounded-xl border border-neutral-200 bg-white text-sm text-neutral-950 focus:outline-none focus:border-neutral-900 resize-none"
                placeholder="Small-batch resort wear & leather goods made in Lagos."
              />
            </div>
          </div>

          {errorMessage && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
              {errorMessage}
            </div>
          )}

          {saveSuccess && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
              <Check className="w-4 h-4 stroke-[2.5]" />
              <span>Saved! Your storefront appearance is live.</span>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-4 px-5 border-t border-neutral-100 bg-neutral-50 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="h-10 px-4 rounded-xl border border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-100 text-xs font-bold cursor-pointer"
          >
            Close
          </button>

          <div className="flex items-center gap-2">
            <a
              href={`/s/${storeSlug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="h-10 px-3.5 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-100 text-neutral-800 text-xs font-bold inline-flex items-center"
            >
              View Storefront
            </a>

            <button
              type="button"
              disabled={isSaving || isCompressing}
              onClick={handleSave}
              className="h-10 px-5 rounded-xl bg-neutral-950 hover:bg-neutral-800 text-white text-xs font-bold flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span>Save appearance</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
