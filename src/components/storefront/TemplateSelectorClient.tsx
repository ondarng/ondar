"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, ExternalLink, Image as ImageIcon, Loader2, Palette, Trash2, Upload } from "lucide-react";
import { compressImageFileToDataUrl } from "@/lib/imageCompress";
import { resolveStorefrontAccent } from "@/lib/storefrontTheme";
import { BANNER_MOTION_STYLES, normalizeBannerMotionStyle } from "@/lib/bannerMotion";
import { StorefrontHeroBanner } from "./StorefrontHeroBanner";

const BRAND_PRESETS = [
  { hex: "#14110F", label: "Obsidian" },
  { hex: "#008751", label: "Ondar Green" },
  { hex: "#9A3412", label: "Terracotta" },
  { hex: "#1E3A8A", label: "Royal Navy" },
  { hex: "#581C87", label: "Plum" },
  { hex: "#115E59", label: "Deep Teal" },
];

interface TemplateSelectorProps {
  currentTemplateId: string;
  storeSlug: string;
  businessName?: string;
  description?: string | null;
  announcementText?: string | null;
  logoUrl?: string | null;
  brandColor?: string | null;
  bannerImageUrl?: string | null;
  bannerImages?: string[];
  bannerOverlayEnabled?: boolean;
  bannerMotionStyle?: string | null;
  bannerTitle?: string | null;
  bannerSubtitle?: string | null;
  city?: string;
  state?: string;
}

export function TemplateSelectorClient({
  currentTemplateId,
  storeSlug,
  businessName = "My Store",
  description,
  announcementText: initialAnnouncement,
  logoUrl,
  brandColor: initialBrandColor,
  bannerImageUrl: initialBannerImageUrl,
  bannerImages: initialBannerImages = [],
  bannerOverlayEnabled: initialBannerOverlayEnabled = true,
  bannerMotionStyle: initialBannerMotionStyle = "none",
  bannerTitle: initialBannerTitle = "",
  bannerSubtitle: initialBannerSubtitle = "",
  city = "Lagos",
  state = "Nigeria",
}: TemplateSelectorProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [storeName, setStoreName] = useState(businessName || "My Store");
  const [storeTagline, setStoreTagline] = useState(description || "");
  const [selectedTemplate, setSelectedTemplate] = useState<"default" | "fashion">(
    currentTemplateId === "fashion" ? "fashion" : "default"
  );
  const [brandColor, setBrandColor] = useState<string>(initialBrandColor || "#14110F");
  const [bannerImages, setBannerImages] = useState<string[]>(
    initialBannerImages.length > 0
      ? initialBannerImages
      : initialBannerImageUrl
      ? [initialBannerImageUrl]
      : []
  );
  const [bannerOverlayEnabled, setBannerOverlayEnabled] = useState<boolean>(
    initialBannerOverlayEnabled
  );
  const [bannerMotionStyle, setBannerMotionStyle] = useState<string>(
    normalizeBannerMotionStyle(initialBannerMotionStyle)
  );
  const [bannerTitle, setBannerTitle] = useState<string>(
    initialBannerTitle || initialAnnouncement || ""
  );
  const [bannerSubtitle, setBannerSubtitle] = useState<string>(initialBannerSubtitle || "");

  const [isCompressing, setIsCompressing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [pinPreview, setPinPreview] = useState(true);

  const theme = resolveStorefrontAccent(brandColor);

  const handleBannerUpload = async (files: FileList | File[]) => {
    const validFiles = Array.from(files).filter((f) => f.type.startsWith("image/"));
    if (validFiles.length === 0) return;

    setSaveError(null);
    setIsCompressing(true);
    try {
      const remainingSlots = Math.max(0, 5 - bannerImages.length);
      const toProcess = validFiles.slice(0, remainingSlots || 1);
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
      setSaveError(err?.message || "Could not process that image. Please choose a JPG, PNG, or WebP photo.");
    } finally {
      setIsCompressing(false);
    }
  };

  const handleSaveAppearance = async () => {
    if (isSaving) return;
    setIsSaving(true);
    setSavedSuccess(false);
    setSaveError(null);

    try {
      const res = await fetch("/api/settings/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          templateId: selectedTemplate,
          businessName: storeName.trim() || businessName,
          description: storeTagline.trim(),
          brandColor,
          bannerImageUrl: bannerImages[0] || null,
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
        setSavedSuccess(true);
        setTimeout(() => setSavedSuccess(false), 3500);
      } else {
        setSaveError(data.error || "Could not save storefront appearance.");
      }
    } catch {
      setSaveError("Network error saving appearance. Check your connection and try again.");
    } finally {
      setIsSaving(false);
    }
  };

  const initials = storeName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase() || "ST";

  return (
    <div className="min-h-screen bg-neutral-50 pb-24 text-neutral-950 antialiased">
      <div className="sticky top-0 z-30 bg-white border-b border-neutral-200 px-4 h-14 flex items-center justify-between">
        <Link
          href="/more"
          aria-label="Back"
          className="w-10 h-10 rounded-full bg-neutral-100 flex items-center justify-center text-neutral-700 hover:bg-neutral-200 transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <span className="text-sm font-bold text-neutral-950">Storefront Appearance</span>
        <a
          href={`/s/${storeSlug}`}
          target="_blank"
          rel="noopener noreferrer"
          className="h-10 px-3 rounded-full border border-neutral-200 text-xs font-semibold text-neutral-700 hover:text-neutral-950 inline-flex items-center gap-1"
        >
          <span>View</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>

      <div className="max-w-5xl mx-auto px-4 py-5 lg:grid lg:grid-cols-[380px_1fr] lg:gap-6 lg:items-start">
        {/* Sticky Live Preview Column (pinned on both mobile and desktop) */}
        <div className="sticky top-14 lg:top-20 z-20 mb-5 lg:mb-0">
          <div className="rounded-2xl border border-neutral-200 bg-white overflow-hidden shadow-md">
            <div className="px-3.5 py-2 bg-neutral-50 border-b border-neutral-100 text-[11px] font-semibold text-neutral-600 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-2 h-2 rounded-full bg-[#00A859] shrink-0" />
                <span className="truncate">Live Preview</span>
                <span className="uppercase tracking-wider text-[10px] text-neutral-400 hidden sm:inline">
                  · {selectedTemplate === "fashion" ? "Fashion" : "Minimal"}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPinPreview((v) => !v)}
                className="lg:hidden px-2 py-0.5 rounded-full border border-neutral-200 bg-white text-[10px] font-bold text-neutral-700 cursor-pointer"
              >
                {pinPreview ? "Collapse" : "Show"}
              </button>
            </div>
            {pinPreview && (
              selectedTemplate === "fashion" ? (
                <div className="p-2.5 lg:p-3 space-y-2.5 bg-[#FDFCFB]">
                  <div className="hidden lg:flex items-center justify-between border-b border-neutral-200/80 pb-2">
                    <span className="text-[10px] text-neutral-500">Search</span>
                    <span
                      style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
                      className="text-xs font-bold tracking-[0.18em] uppercase text-neutral-950 truncate max-w-[160px]"
                    >
                      {storeName}
                    </span>
                    <span className="text-[10px] font-bold text-neutral-950">
                      BAG <span className="px-1.5 py-0.5 rounded-full bg-neutral-950 text-white">2</span>
                    </span>
                  </div>
                  {bannerImages.length > 0 ? (
                    <StorefrontHeroBanner
                      compact
                      images={bannerImages}
                      alt={storeName}
                      motionStyle={bannerMotionStyle}
                      overlayEnabled={bannerOverlayEnabled}
                      tagLabel={`${storeName} · ${city}`}
                      title={
                        bannerTitle.trim() ||
                        storeTagline.trim() ||
                        `Curated Collection by ${storeName}`
                      }
                      subtitle={bannerSubtitle.trim() || null}
                      accentHex={theme.accentHex}
                      accentTextHex={theme.accentTextHex}
                    />
                  ) : (
                    <div className="relative rounded-xl overflow-hidden bg-neutral-900 text-white min-h-[104px] flex items-end">
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
                      <div className="relative z-10 p-3.5">
                        <div className="text-[9px] uppercase tracking-[0.2em] text-white/75 font-semibold">
                          {storeName} · {city}
                        </div>
                        <p
                          style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
                          className="text-sm leading-snug mt-0.5 line-clamp-2"
                        >
                          {bannerTitle.trim() || storeTagline.trim() || `Curated Collection by ${storeName}`}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-2.5 lg:p-3 space-y-2.5">
                  <div className="hidden lg:flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {logoUrl ? (
                        <img
                          src={logoUrl}
                          alt={storeName}
                          className="w-7 h-7 rounded-full object-cover border border-neutral-200"
                        />
                      ) : (
                        <div
                          style={{ backgroundColor: theme.accentHex, color: theme.accentTextHex }}
                          className="w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-bold"
                        >
                          {initials}
                        </div>
                      )}
                      <div>
                        <div className="text-xs font-bold text-neutral-950 leading-tight">{storeName}</div>
                        <div className="text-[10px] text-neutral-500 leading-tight">{city}, {state}</div>
                      </div>
                    </div>
                    <div className="h-7 px-2.5 rounded-full border border-neutral-200 text-[10px] font-bold flex items-center gap-1">
                      <span>Bag</span>
                      <span
                        style={{ backgroundColor: theme.accentHex, color: theme.accentTextHex }}
                        className="px-1.5 py-0.5 rounded-full text-[9px]"
                      >
                        2
                      </span>
                    </div>
                  </div>
                  {bannerImages.length > 0 ? (
                    <StorefrontHeroBanner
                      compact
                      images={bannerImages}
                      alt={storeName}
                      motionStyle={bannerMotionStyle}
                      overlayEnabled={bannerOverlayEnabled}
                      tagLabel={storeName || "Storefront"}
                      title={
                        bannerTitle.trim() ||
                        storeTagline.trim() ||
                        `Browse and order directly from ${storeName || "our store"}.`
                      }
                      subtitle={bannerSubtitle.trim() || `${city}, ${state}`}
                      accentHex={theme.accentHex}
                      accentTextHex={theme.accentTextHex}
                    />
                  ) : (
                    <div
                      style={{ backgroundColor: theme.accentHex, color: theme.accentTextHex }}
                      className="rounded-xl overflow-hidden flex items-stretch justify-between min-h-[92px]"
                    >
                      <div className="p-3 flex-1 min-w-0 flex flex-col justify-center">
                        <div className="text-[10px] font-semibold uppercase tracking-wider opacity-80">
                          {bannerTitle.trim() ? "Highlight" : storeName}
                        </div>
                        <p className="text-xs font-bold leading-snug mt-0.5 line-clamp-2">
                          {bannerTitle.trim() ||
                            storeTagline.trim() ||
                            `Browse and order directly from ${storeName}.`}
                        </p>
                      </div>
                      <div className="w-24 shrink-0 bg-black/15 flex items-center justify-center overflow-hidden">
                        <ImageIcon className="w-5 h-5 opacity-60" />
                      </div>
                    </div>
                  )}
                </div>
              )
            )}
          </div>
        </div>

        {/* Right Column: Customization Controls */}
        <div className="space-y-5">
        {/* Storefront Template Picker */}
        <div className="rounded-2xl border border-neutral-200 bg-white p-4 space-y-3">
          <div>
            <h2 className="text-sm font-bold text-neutral-950">Storefront template</h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              Applies to your entire storefront from product grid down to bag and checkout.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setSelectedTemplate("default")}
              className={`p-3 rounded-xl border text-left cursor-pointer transition-colors ${
                selectedTemplate === "default"
                  ? "border-neutral-950 bg-neutral-950 text-white"
                  : "border-neutral-200 bg-white text-neutral-900 hover:bg-neutral-50"
              }`}
            >
              <div className="text-xs font-bold">Ondar Minimal</div>
              <div
                className={`text-[11px] mt-0.5 ${
                  selectedTemplate === "default" ? "text-white/75" : "text-neutral-500"
                }`}
              >
                Clean universal shop
              </div>
            </button>

            <button
              type="button"
              onClick={() => setSelectedTemplate("fashion")}
              className={`p-3 rounded-xl border text-left cursor-pointer transition-colors ${
                selectedTemplate === "fashion"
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
                  selectedTemplate === "fashion" ? "text-white/75" : "text-neutral-500"
                }`}
              >
                3:4 lookbook &amp; swatches
              </div>
            </button>
          </div>
        </div>

        {/* Store Name & Bio */}
        <div className="rounded-2xl border border-neutral-200 bg-white p-4 space-y-3">
          <h2 className="text-sm font-bold text-neutral-950">Store name &amp; tagline</h2>
          <div className="space-y-2">
            <input
              type="text"
              value={storeName}
              onChange={(e) => setStoreName(e.target.value)}
              maxLength={60}
              placeholder="Store name"
              className="w-full h-11 px-3.5 rounded-xl border border-neutral-200 bg-white text-sm font-semibold text-neutral-950 focus:outline-none focus:border-neutral-900"
            />
            <textarea
              value={storeTagline}
              onChange={(e) => setStoreTagline(e.target.value)}
              rows={2}
              maxLength={180}
              placeholder="Short store description / tagline"
              className="w-full p-3 rounded-xl border border-neutral-200 bg-white text-xs text-neutral-900 focus:outline-none focus:border-neutral-900 resize-none"
            />
          </div>
        </div>

        {/* 1. Brand Color Picker */}
        <div className="rounded-2xl border border-neutral-200 bg-white p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Palette className="w-4 h-4 text-[#00A859]" />
            <h2 className="text-sm font-bold text-neutral-950">Brand color</h2>
          </div>
          <p className="text-xs text-neutral-500">
            Used on your storefront banner, active category pills, and checkout buttons. Text contrast adjusts automatically.
          </p>

          <div className="grid grid-cols-3 gap-2">
            {BRAND_PRESETS.map((preset) => {
              const active = brandColor.toUpperCase() === preset.hex.toUpperCase();
              return (
                <button
                  key={preset.hex}
                  type="button"
                  onClick={() => setBrandColor(preset.hex)}
                  className={`h-11 px-2.5 rounded-xl border text-xs font-semibold flex items-center gap-2 cursor-pointer transition-colors ${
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
            <label className="text-xs font-semibold text-neutral-600">Custom hex:</label>
            <input
              type="color"
              value={/^#[0-9a-fA-F]{6}$/.test(brandColor) ? brandColor : "#14110F"}
              onChange={(e) => setBrandColor(e.target.value.toUpperCase())}
              className="w-10 h-10 rounded-lg border border-neutral-200 cursor-pointer bg-white p-0.5"
            />
            <input
              type="text"
              value={brandColor}
              onChange={(e) => setBrandColor(e.target.value)}
              placeholder="#14110F"
              className="w-28 h-10 px-3 rounded-xl border border-neutral-200 bg-white text-xs font-mono font-bold text-neutral-950 uppercase focus:outline-none focus:border-neutral-900"
            />
          </div>
        </div>

        {/* 2. Banner Images, Style & Motion */}
        <div className="rounded-2xl border border-neutral-200 bg-white p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-neutral-950">
              Storefront banner <span className="font-normal text-neutral-400">({bannerImages.length}/5)</span>
            </h2>
            {bannerImages.length > 0 && (
              <button
                type="button"
                onClick={() => setBannerImages([])}
                className="text-xs font-semibold text-red-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear all</span>
              </button>
            )}
          </div>
          <p className="text-xs text-neutral-500">
            Upload 1–5 banner photos. Adding 2+ photos unlocks Auto-Fade, Curtain Wipe, Card Stack &amp; Dual Drift motion.
          </p>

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

          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => {
              if (e.target.files?.length) handleBannerUpload(e.target.files);
              e.target.value = "";
            }}
            className="hidden"
          />

          {bannerImages.length < 5 && (
            <button
              type="button"
              disabled={isCompressing}
              onClick={() => fileInputRef.current?.click()}
              className="w-full h-11 rounded-xl border border-dashed border-neutral-300 bg-neutral-50 hover:bg-neutral-100 text-xs font-semibold text-neutral-800 flex items-center justify-center gap-2 cursor-pointer"
            >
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
            </button>
          )}

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-neutral-700">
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
                  Text + subtle dimming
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
            <div className="space-y-2 rounded-xl border border-neutral-200 bg-neutral-50/70 p-3">
              <label className="block text-xs font-semibold text-neutral-700">
                Banner overlay text <span className="font-normal text-neutral-400">(optional)</span>
              </label>
              <input
                type="text"
                value={bannerTitle}
                onChange={(e) => setBannerTitle(e.target.value)}
                maxLength={100}
                placeholder={`Headline (e.g. Browse ${storeName})`}
                className="w-full h-10 px-3 rounded-xl border border-neutral-200 bg-white text-xs text-neutral-950 placeholder:text-neutral-400 focus:outline-none focus:border-neutral-900"
              />
              <input
                type="text"
                value={bannerSubtitle}
                onChange={(e) => setBannerSubtitle(e.target.value)}
                maxLength={100}
                placeholder="Subtitle / pill (e.g. Same-day Lagos delivery)"
                className="w-full h-10 px-3 rounded-xl border border-neutral-200 bg-white text-xs text-neutral-950 placeholder:text-neutral-400 focus:outline-none focus:border-neutral-900"
              />
            </div>
          )}

          <div className="space-y-1.5 pt-1">
            <label className="block text-xs font-semibold text-neutral-700">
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

        {savedSuccess && (
          <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3.5 flex items-center gap-2 text-xs font-bold text-emerald-800">
            <Check className="w-4 h-4 text-[#00A859]" />
            <span>Storefront appearance saved!</span>
          </div>
        )}

        {saveError && (
          <div className="rounded-2xl bg-red-50 border border-red-200 p-3.5 text-xs font-semibold text-red-700">
            {saveError}
          </div>
        )}

        <button
          type="button"
          disabled={isSaving || isCompressing}
          onClick={handleSaveAppearance}
          className="w-full h-12 rounded-2xl bg-neutral-950 hover:bg-neutral-800 disabled:opacity-50 text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-lg"
        >
          {isSaving ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Saving...</span>
            </>
          ) : (
            <span>Save storefront appearance</span>
          )}
        </button>
        </div>
      </div>
    </div>
  );
}
