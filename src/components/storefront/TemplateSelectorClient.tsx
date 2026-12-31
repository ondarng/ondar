"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, ExternalLink, Image as ImageIcon, Loader2, Palette, Trash2, Upload } from "lucide-react";
import { compressImageFileToDataUrl } from "@/lib/imageCompress";
import { resolveStorefrontAccent } from "@/lib/storefrontTheme";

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
  bannerOverlayEnabled?: boolean;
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
  bannerOverlayEnabled: initialBannerOverlayEnabled = true,
  city = "Lagos",
  state = "Nigeria",
}: TemplateSelectorProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [selectedTemplate, setSelectedTemplate] = useState<"default" | "fashion">(
    currentTemplateId === "fashion" ? "fashion" : "default"
  );
  const [brandColor, setBrandColor] = useState<string>(initialBrandColor || "#14110F");
  const [bannerImageUrl, setBannerImageUrl] = useState<string | null>(initialBannerImageUrl || null);
  const [bannerOverlayEnabled, setBannerOverlayEnabled] = useState<boolean>(
    initialBannerOverlayEnabled
  );
  const [bannerHeadline, setBannerHeadline] = useState<string>(
    initialAnnouncement || description || ""
  );

  const [isCompressing, setIsCompressing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const theme = resolveStorefrontAccent(brandColor);

  const handleBannerUpload = async (file: File) => {
    setSaveError(null);
    setIsCompressing(true);
    try {
      const compressed = await compressImageFileToDataUrl(file, {
        maxWidth: 1200,
        maxHeight: 1200,
        quality: 0.82,
      });
      setBannerImageUrl(compressed);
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
          brandColor,
          bannerImageUrl,
          bannerOverlayEnabled,
          announcementText: bannerHeadline.trim() || null,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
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

  const initials = businessName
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
        <Link
          href={`/s/${storeSlug}`}
          target="_blank"
          className="h-10 px-3 rounded-full border border-neutral-200 text-xs font-semibold text-neutral-700 hover:text-neutral-950 inline-flex items-center gap-1"
        >
          <span>View</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </Link>
      </div>

      <div className="max-w-md mx-auto px-4 py-5 space-y-5">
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

        {/* Live Mini Storefront Preview */}
        <div className="rounded-2xl border border-neutral-200 bg-white overflow-hidden shadow-xs">
          <div className="px-3.5 py-2 bg-neutral-50 border-b border-neutral-100 text-[11px] font-semibold text-neutral-500 flex items-center justify-between">
            <span>Live Storefront Preview</span>
            <span className="uppercase tracking-wider text-[10px] text-neutral-400">
              {selectedTemplate === "fashion" ? "Fashion Editorial" : "Ondar Minimal"}
            </span>
          </div>
          {selectedTemplate === "fashion" ? (
            <div className="p-3.5 space-y-3 bg-[#FDFCFB]">
              <div className="flex items-center justify-between border-b border-neutral-200/80 pb-2.5">
                <span className="text-[11px] text-neutral-500">Search</span>
                <span
                  style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
                  className="text-xs font-bold tracking-[0.18em] uppercase text-neutral-950 truncate max-w-[160px]"
                >
                  {businessName}
                </span>
                <span className="text-[10px] font-bold text-neutral-950">
                  BAG <span className="px-1.5 py-0.5 rounded-full bg-neutral-950 text-white">2</span>
                </span>
              </div>
              <div className="relative rounded-xl overflow-hidden bg-neutral-900 text-white min-h-[104px] flex items-end">
                {bannerImageUrl && (
                  <img
                    src={bannerImageUrl}
                    alt="Banner"
                    className={`absolute inset-0 w-full h-full object-cover ${
                      bannerOverlayEnabled ? "opacity-75" : "opacity-100"
                    }`}
                  />
                )}
                {(bannerOverlayEnabled || !bannerImageUrl) && (
                  <>
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
                    <div className="relative z-10 p-3.5">
                      <div className="text-[9px] uppercase tracking-[0.2em] text-white/75 font-semibold">
                        {businessName} · {city}
                      </div>
                      <p
                        style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
                        className="text-sm leading-snug mt-0.5 line-clamp-2"
                      >
                        {bannerHeadline.trim() || description || `Curated Collection by ${businessName}`}
                      </p>
                    </div>
                  </>
                )}
              </div>
            </div>
          ) : (
          <div className="p-3.5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                {logoUrl ? (
                  <img
                    src={logoUrl}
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
                  <div className="text-xs font-bold text-neutral-950 leading-tight">{businessName}</div>
                  <div className="text-[11px] text-neutral-500 leading-tight">
                    {city}, {state}
                  </div>
                </div>
              </div>
              <div className="h-8 px-2.5 rounded-full border border-neutral-200 text-[11px] font-bold flex items-center gap-1">
                <span>Bag</span>
                <span
                  style={{ backgroundColor: theme.accentHex, color: theme.accentTextHex }}
                  className="px-1.5 py-0.5 rounded-full text-[10px]"
                >
                  2
                </span>
              </div>
            </div>

            {/* Banner Preview */}
            <div
              style={{ backgroundColor: theme.accentHex, color: theme.accentTextHex }}
              className="rounded-xl overflow-hidden flex items-stretch justify-between min-h-[96px]"
            >
              <div className="p-3.5 flex-1 min-w-0 flex flex-col justify-center">
                <div className="text-[10px] font-semibold uppercase tracking-wider opacity-80">
                  {bannerHeadline.trim() ? "Highlight" : businessName}
                </div>
                <p className="text-xs font-bold leading-snug mt-0.5 line-clamp-2">
                  {bannerHeadline.trim() || description || `Browse and order directly from ${businessName}.`}
                </p>
              </div>
              <div className="w-24 shrink-0 bg-black/15 flex items-center justify-center overflow-hidden">
                {bannerImageUrl ? (
                  <img src={bannerImageUrl} alt="Banner" className="w-full h-full object-cover" />
                ) : (
                  <ImageIcon className="w-5 h-5 opacity-60" />
                )}
              </div>
            </div>
          </div>
          )}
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

        {/* 2. Banner Image & Headline */}
        <div className="rounded-2xl border border-neutral-200 bg-white p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-neutral-950">Storefront banner</h2>
            {bannerImageUrl && (
              <button
                type="button"
                onClick={() => setBannerImageUrl(null)}
                className="text-xs font-semibold text-red-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Remove photo</span>
              </button>
            )}
          </div>
          <p className="text-xs text-neutral-500">
            Upload a featured banner image. If left empty, your store automatically shows your first active product photo.
          </p>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleBannerUpload(f);
              e.target.value = "";
            }}
            className="hidden"
          />

          <button
            type="button"
            disabled={isCompressing}
            onClick={() => fileInputRef.current?.click()}
            className="w-full h-11 rounded-xl border border-dashed border-neutral-300 bg-neutral-50 hover:bg-neutral-100 text-xs font-semibold text-neutral-800 flex items-center justify-center gap-2 cursor-pointer"
          >
            {isCompressing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Optimizing photo...</span>
              </>
            ) : (
              <>
                <Upload className="w-4 h-4" />
                <span>{bannerImageUrl ? "Change banner photo" : "Upload banner photo"}</span>
              </>
            )}
          </button>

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
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Banner text <span className="font-normal text-neutral-400">(optional)</span>
              </label>
              <input
                type="text"
                value={bannerHeadline}
                onChange={(e) => setBannerHeadline(e.target.value)}
                maxLength={120}
                placeholder={`Browse and order directly from ${businessName}.`}
                className="w-full h-11 px-3.5 rounded-xl border border-neutral-200 bg-white text-sm text-neutral-950 placeholder:text-neutral-400 focus:outline-none focus:border-neutral-900"
              />
            </div>
          )}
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
          className="w-full h-12 rounded-2xl bg-neutral-950 hover:bg-neutral-800 disabled:opacity-50 text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors"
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
  );
}
