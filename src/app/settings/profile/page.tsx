"use client";

import React, { useState, useEffect, useId } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { OndarLogo } from "@/components/OndarLogo";
import { NIGERIAN_STATES } from "@/lib/constants";
import { validateAndNormalizeCustomerPhone, formatNigerianInputSubscriber } from "@/lib/phone";
import {
  HelpCircle,
  Store,
  Upload,
  ArrowRight,
  ArrowLeft,
  Loader2,
  ChevronDown,
  CheckCircle2,
  Palette,
  Sparkles,
} from "lucide-react";
import { StorefrontCanvasModal } from "@/components/storefront/StorefrontCanvasModal";
import { compressImageFileToDataUrl } from "@/lib/imageCompress";
import { XIcon } from "@/components/icons/XIcon";

const POLICY_PRESETS = [
  {
    label: "Standard 7-Day Returns",
    text: "Returns accepted within 7 days of delivery. Items must be unused, unwashed, and in their original packaging with tags attached. Message us on WhatsApp to arrange a return. Return delivery is paid by the customer unless the item arrived faulty or incorrect.",
  },
  {
    label: "Exchanges Only",
    text: "No monetary refunds. We gladly offer size exchanges or store credit within 5 days of delivery. Items must be unworn and in original condition. Contact us on WhatsApp with your order number to arrange an exchange.",
  },
  {
    label: "Made-to-Order / Custom",
    text: "All custom and made-to-order pieces are tailored specifically for you and cannot be returned or refunded once production begins. If you notice any fit issues upon receipt, please message us on WhatsApp within 48 hours for complimentary alterations.",
  },
  {
    label: "Final Sale",
    text: "All sales are final due to hygiene and clearance considerations. Please verify all product details and sizing carefully before purchasing. Feel free to chat with us on WhatsApp if you have any questions before ordering.",
  },
];

export default function BusinessProfileSettingsPage() {
  const router = useRouter();
  const logoInputId = useId();

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isCanvasModalOpen, setIsCanvasModalOpen] = useState(false);

  // Profile Form States
  const [businessName, setBusinessName] = useState("");
  const [slug, setSlug] = useState("");
  const [initialSlug, setInitialSlug] = useState("");
  const [slugStatus, setSlugStatus] = useState<"idle" | "checking" | "available" | "taken">("idle");
  const [slugError, setSlugError] = useState<string | null>(null);
  const [showOpenStatus, setShowOpenStatus] = useState(false);
  const [dispatchNote, setDispatchNote] = useState("");
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [bannerPreview, setBannerPreview] = useState<string | null>(null);
  const [brandColor, setBrandColor] = useState<string>("#14110F");
  const [description, setDescription] = useState("");

  // Customer Contact
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [secondaryPhone, setSecondaryPhone] = useState("");
  const [publicEmail, setPublicEmail] = useState("");

  // Social Links
  const [instagram, setInstagram] = useState("");
  const [tiktok, setTiktok] = useState("");
  const [twitter, setTwitter] = useState("");

  // Business Location
  const [city, setCity] = useState("");
  const [selectedState, setSelectedState] = useState("Lagos");
  const [address, setAddress] = useState("");

  // Return policy & moving announcement
  const [returnPolicy, setReturnPolicy] = useState("");
  const [announcementText, setAnnouncementText] = useState("");
  const [deliveryCoverageText, setDeliveryCoverageText] = useState("Loading shipping settings...");

  useEffect(() => {
    async function loadProfile() {
      try {
        const res = await fetch("/api/settings/profile");
        if (res.ok) {
          const data = await res.json();
          if (data.profile) {
            const p = data.profile;
            // Always set DB values so form reflects real saved state (empty string is valid)
            setBusinessName(p.businessName ?? "");
            setSlug(p.slug ?? "");
            setInitialSlug(p.slug ?? "");
            setShowOpenStatus(Boolean(p.showOpenStatus));
            setDispatchNote(p.dispatchNote ?? "");
            setLogoPreview(p.logoUrl ?? null);
            setBannerPreview(p.bannerImageUrl ?? null);
            setBrandColor(p.brandColor || "#14110F");
            setDescription(p.description ?? "");
            setWhatsappNumber(formatNigerianInputSubscriber(p.whatsappNumber ?? ""));
            setSecondaryPhone(p.secondaryPhone ?? "");
            setPublicEmail(p.publicEmail ?? "");
            setInstagram(p.instagram ?? "");
            setTiktok(p.tiktok ?? "");
            setTwitter(p.twitter ?? "");
            setCity(p.city ?? "");
            if (p.state) setSelectedState(p.state);
            setAddress(p.address ?? "");
            setReturnPolicy(p.returnPolicy ?? "");
            setAnnouncementText(p.announcementText ?? "");
          }
        }
        const shipRes = await fetch("/api/shipping");
        if (shipRes.ok) {
          const shipData = await shipRes.json();
          if (shipData.coveragePreview) {
            setDeliveryCoverageText(shipData.coveragePreview);
          } else {
            setDeliveryCoverageText("Configured in Shipping");
          }
        }
      } catch (err) {
        console.error("Failed to load business profile:", err);
      } finally {
        setIsLoading(false);
      }
    }
    loadProfile();
  }, []);

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMessage(null);
    try {
      const compressed = await compressImageFileToDataUrl(file, {
        maxWidth: 600,
        maxHeight: 600,
        quality: 0.85,
      });
      setLogoPreview(compressed);
    } catch (err: any) {
      setErrorMessage(err?.message || "Could not process logo image. Use JPG, PNG, or WebP.");
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsSaving(true);

    try {
      const res = await fetch("/api/settings/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessName,
          slug,
          description,
          logoUrl: logoPreview,
          whatsappNumber,
          secondaryPhone,
          publicEmail,
          instagram,
          tiktok,
          twitter,
          city,
          state: selectedState,
          address,
          returnPolicy,
          announcementText,
          showOpenStatus,
          dispatchNote,
          brandColor,
          bannerImageUrl: bannerPreview,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMessage(data.error || "Failed to update profile.");
        return;
      }

      setSuccessMessage("Changes saved successfully!");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setErrorMessage("Network error. Please try again.");
    } finally {
      setIsSaving(false);
    }
  };

  const initials =
    businessName
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase())
      .join("") || "OS";

  return (
    <main className="min-h-screen bg-[#FDFDFD] flex flex-col justify-between items-center px-6 py-8 antialiased selection:bg-[#00A859]/20 selection:text-[#00A859] pb-16">
      <div className="w-full max-w-[390px] mx-auto flex flex-col">
        {/* Top Header */}
        <header className="flex items-center justify-between pt-2 pb-6">
          <OndarLogo />
          <button
            type="button"
            className="flex items-center gap-1.5 text-neutral-500 hover:text-neutral-900 transition-colors text-sm font-medium py-1 px-2 rounded-lg"
          >
            <HelpCircle className="w-4 h-4 text-neutral-500" />
            <span>Help</span>
          </button>
        </header>

        {/* Title & Subtitle */}
        <div className="mb-5">
          <h1 className="text-[34px] leading-[1.12] font-black tracking-tight text-neutral-900 mb-2">
            Business profile<span className="text-[#00A859]">.</span>
          </h1>
          <p className="text-[13px] leading-relaxed text-neutral-500 font-normal">
            Make your store feel like you. These details are optional after launch and won’t hold up your sales.
          </p>
        </div>

        {/* Green Notification Banner */}
        <div className="p-4 rounded-2xl bg-[#ECFDF5] border border-emerald-100 flex items-start gap-3.5 mb-7">
          <div className="p-1 text-[#059669] mt-0.5">
            <Store className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xs font-bold text-[#065F46]">Your shop is already open</h2>
            <p className="text-xs text-[#047857] leading-relaxed mt-0.5 font-normal">
              Edit your public profile whenever you like. You can keep selling while you do.
            </p>
          </div>
        </div>

        {/* Success Alert */}
        {successMessage && (
          <div className="mb-5 p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl font-bold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#00A859]" />
            <span>{successMessage}</span>
          </div>
        )}

        {/* Error Alert */}
        {errorMessage && (
          <div className="mb-5 p-3.5 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl font-medium">
            {errorMessage}
          </div>
        )}

        <form onSubmit={handleSave} className="flex flex-col">
          {/* SECTION 1: About your business */}
          <div className="mb-8">
            <h2 className="text-base font-bold text-neutral-900 mb-4">About your business</h2>

            {/* Business name */}
            <div className="mb-2">
              <label htmlFor="businessNameInput" className="block text-xs font-bold text-neutral-900 mb-1.5">
                Business name
              </label>
              <input
                id="businessNameInput"
                type="text"
                required
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="Ada's Edit"
                className="w-full px-4 py-3.5 rounded-2xl border border-neutral-200 bg-white text-neutral-900 text-[15px] focus:outline-none focus:ring-2 focus:ring-[#00A859]/20 focus:border-[#00A859] transition-all shadow-xs"
              />
              <div className="mt-3">
                <label htmlFor="storeSlugInput" className="block text-xs font-bold text-neutral-900 mb-1.5">
                  Store link
                </label>
                <div className="flex items-center rounded-2xl border border-neutral-200 bg-white overflow-hidden focus-within:ring-2 focus-within:ring-[#00A859]/20 focus-within:border-[#00A859]">
                  <input
                    id="storeSlugInput"
                    type="text"
                    value={slug}
                    onChange={(e) => {
                      const next = e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "");
                      setSlug(next);
                      setSlugError(null);
                      if (!next || next === initialSlug) {
                        setSlugStatus("idle");
                        return;
                      }
                      setSlugStatus("checking");
                      fetch(`/api/slug/check?slug=${encodeURIComponent(next)}`)
                        .then((r) => r.json())
                        .then((d) => {
                          if (d.available) {
                            setSlugStatus("available");
                          } else {
                            setSlugStatus("taken");
                            setSlugError(d.error || "Not available");
                          }
                        })
                        .catch(() => setSlugStatus("idle"));
                    }}
                    className="flex-1 px-4 py-3 text-[14px] text-neutral-900 focus:outline-none bg-transparent"
                  />
                  <span className="pr-4 text-xs font-semibold text-neutral-400">.ondar.ng</span>
                </div>
                {slugStatus === "checking" && (
                  <p className="text-[11px] text-neutral-500 mt-1">Checking availability...</p>
                )}
                {slugStatus === "available" && (
                  <p className="text-[11px] text-[#00A859] font-semibold mt-1">Available</p>
                )}
                {slugStatus === "taken" && (
                  <p className="text-[11px] text-red-600 font-semibold mt-1">{slugError || "Unavailable"}</p>
                )}
              </div>

              <div className="mt-4 p-3.5 rounded-2xl border border-neutral-200 bg-white space-y-3">
                <label className="flex items-center justify-between gap-3 cursor-pointer">
                  <div>
                    <span className="block text-xs font-bold text-neutral-900">Show &ldquo;Open now&rdquo; badge</span>
                    <span className="block text-[11px] text-neutral-400">Off by default. Shows on your storefront header.</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={showOpenStatus}
                    onChange={(e) => setShowOpenStatus(e.target.checked)}
                    className="w-4 h-4 accent-[#00A859]"
                  />
                </label>

                <div>
                  <label htmlFor="dispatchNoteInput" className="block text-xs font-bold text-neutral-900 mb-1">
                    Featured dispatch note <span className="text-neutral-400 font-normal">(optional)</span>
                  </label>
                  <input
                    id="dispatchNoteInput"
                    type="text"
                    value={dispatchNote}
                    onChange={(e) => setDispatchNote(e.target.value)}
                    placeholder="e.g. Same-day dispatch in Lagos"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 bg-white text-neutral-900 text-xs focus:outline-none focus:border-[#00A859]"
                  />
                </div>
              </div>
            </div>

            {/* Business logo */}
            <div className="mt-4 mb-5">
              <label className="block text-xs font-bold text-neutral-900 mb-1.5">
                Business logo <span className="text-neutral-400 font-normal">(optional)</span>
              </label>

              <input
                id={logoInputId}
                type="file"
                accept="image/png, image/jpeg, image/webp"
                onChange={handleLogoUpload}
                className="hidden"
              />

              <label
                htmlFor={logoInputId}
                className="w-full p-3.5 rounded-2xl border border-neutral-200 bg-white hover:bg-neutral-50 transition-all flex items-center justify-between cursor-pointer shadow-xs group"
              >
                <div className="flex items-center gap-3">
                  {logoPreview ? (
                    <img
                      src={logoPreview}
                      alt="Logo preview"
                      className="w-12 h-12 rounded-xl object-cover border border-neutral-200"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-xl bg-[#E6F7EF] flex items-center justify-center font-bold text-base text-[#00A859]">
                      {initials}
                    </div>
                  )}

                  <div className="text-left">
                    <p className="text-sm font-bold text-[#00A859] group-hover:underline">Upload logo</p>
                    <p className="text-xs text-neutral-500 mt-0.5">JPG or PNG · up to 5 MB</p>
                  </div>
                </div>

                <div className="text-neutral-400 group-hover:text-neutral-600 transition-colors p-2">
                  <Upload className="w-5 h-5" />
                </div>
              </label>

              <button
                type="button"
                onClick={() => setIsCanvasModalOpen(true)}
                className="mt-2 w-full py-2.5 px-3 rounded-xl border border-neutral-200 bg-neutral-50 hover:bg-neutral-100 text-xs font-bold text-neutral-800 transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-2xs"
              >
                <Palette className="w-3.5 h-3.5 text-[#00A859]" />
                <span>Customize Brand Color &amp; Storefront Banner</span>
              </button>
            </div>

            {/* Short description */}
            <div>
              <label htmlFor="descriptionInput" className="block text-xs font-bold text-neutral-900 mb-1.5">
                Short description
              </label>
              <textarea
                id="descriptionInput"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Everyday bags, thoughtfully picked for work, weekends and everything in between."
                className="w-full p-3.5 rounded-2xl border border-neutral-200 bg-white text-neutral-900 text-[14px] leading-relaxed placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-[#00A859]/20 focus:border-[#00A859] transition-all shadow-xs resize-none"
              />
            </div>
          </div>

          {/* SECTION 2: Customer contact */}
          <div className="mb-8">
            <h2 className="text-base font-bold text-neutral-900 mb-4">Customer contact</h2>

            {/* WhatsApp number */}
            <div className="mb-4">
              <label htmlFor="whatsappInput" className="block text-xs font-bold text-neutral-900 mb-1.5">
                WhatsApp number
              </label>
              <div className="flex items-center rounded-2xl border border-neutral-200 bg-white focus-within:ring-2 focus-within:ring-[#00A859]/20 focus-within:border-[#00A859] transition-all shadow-xs overflow-hidden">
                <span className="px-3.5 py-3.5 bg-neutral-50 border-r border-neutral-200 text-xs font-bold text-neutral-700 shrink-0 select-none">
                  🇳🇬 +234
                </span>
                <input
                  id="whatsappInput"
                  type="tel"
                  inputMode="tel"
                  required
                  value={whatsappNumber}
                  onChange={(e) => setWhatsappNumber(e.target.value)}
                  onBlur={() => {
                    if (whatsappNumber.trim()) {
                      setWhatsappNumber(formatNigerianInputSubscriber(whatsappNumber));
                    }
                  }}
                  placeholder="803 456 7890"
                  className="w-full px-3.5 py-3.5 bg-white text-neutral-900 text-[15px] focus:outline-none"
                />
              </div>
              {(() => {
                if (!whatsappNumber.trim()) return null;
                const check = validateAndNormalizeCustomerPhone(whatsappNumber);
                return check.isValid ? (
                  <p className="text-[11px] text-[#00A859] font-semibold mt-1">
                    ✓ Valid WhatsApp format: {check.normalized} (wa.me/{check.whatsappDigits})
                  </p>
                ) : (
                  <p className="text-[11px] text-amber-700 font-medium mt-1">
                    {check.error}
                  </p>
                );
              })()}
              <p className="text-[11px] text-neutral-400 mt-1 font-normal">
                For customer click-to-chat and order notifications.
              </p>
            </div>

            {/* Secondary phone (optional) */}
            <div className="mb-4">
              <label htmlFor="secondaryPhoneInput" className="block text-xs font-bold text-neutral-900 mb-1.5">
                Secondary phone <span className="text-neutral-400 font-normal">(optional)</span>
              </label>
              <input
                id="secondaryPhoneInput"
                type="tel"
                value={secondaryPhone}
                onChange={(e) => setSecondaryPhone(e.target.value)}
                placeholder="Add another contact number"
                className="w-full px-4 py-3.5 rounded-2xl border border-neutral-200 bg-white text-neutral-900 text-[15px] placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-[#00A859]/20 focus:border-[#00A859] transition-all shadow-xs"
              />
            </div>

            {/* Public business email (optional) */}
            <div className="mb-4">
              <label htmlFor="publicEmailInput" className="block text-xs font-bold text-neutral-900 mb-1.5">
                Public business email <span className="text-neutral-400 font-normal">(optional)</span>
              </label>
              <input
                id="publicEmailInput"
                type="email"
                value={publicEmail}
                onChange={(e) => setPublicEmail(e.target.value)}
                placeholder="ada@adasedit.com"
                className="w-full px-4 py-3.5 rounded-2xl border border-neutral-200 bg-white text-neutral-900 text-[15px] placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-[#00A859]/20 focus:border-[#00A859] transition-all shadow-xs"
              />
              <p className="text-[11px] text-neutral-400 mt-1 font-normal">
                Shown to customers on your shop.
              </p>
            </div>

            {/* Moving Storefront Announcement Bar */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="announcementInput" className="block text-xs font-bold text-neutral-900">
                  Top moving announcement bar <span className="text-neutral-400 font-normal">(optional)</span>
                </label>
                <button
                  type="button"
                  onClick={() => setAnnouncementText("🎄 Xmas Sale: Order now for fast dispatch & direct bank transfer!")}
                  className="text-[11px] font-bold text-[#00A859] hover:underline cursor-pointer"
                >
                  Use Xmas preset
                </button>
              </div>
              <input
                id="announcementInput"
                type="text"
                maxLength={140}
                value={announcementText}
                onChange={(e) => setAnnouncementText(e.target.value)}
                placeholder="e.g. 🎄 December Sale: Free Lagos delivery on orders over ₦30,000!"
                className="w-full px-4 py-3.5 rounded-2xl border border-neutral-200 bg-white text-neutral-900 text-[14px] placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-[#00A859]/20 focus:border-[#00A859] transition-all shadow-xs"
              />
              <p className="text-[11px] text-neutral-400 mt-1 font-normal">
                Scrolls across the very top of your storefront. Leave blank to hide.
              </p>
            </div>
          </div>

          {/* SECTION 3: Social handles */}
          <div className="mb-8">
            <h2 className="text-base font-bold text-neutral-900 mb-1">Social handles</h2>
            <p className="text-xs text-neutral-400 mb-4 font-normal">
              Optional — just enter your username (no full link needed).
            </p>

            {/* Instagram */}
            <div className="mb-4">
              <label htmlFor="igInput" className="block text-xs font-bold text-neutral-900 mb-1.5">
                Instagram username
              </label>
              <div className="flex items-center rounded-2xl border border-neutral-200 bg-white focus-within:ring-2 focus-within:ring-[#00A859]/20 focus-within:border-[#00A859] transition-all shadow-xs overflow-hidden">
                <span className="px-3.5 py-3.5 bg-neutral-50 border-r border-neutral-200 text-xs font-bold text-neutral-500 shrink-0 select-none">
                  @
                </span>
                <input
                  id="igInput"
                  type="text"
                  value={instagram}
                  onChange={(e) => setInstagram(e.target.value)}
                  onBlur={() =>
                    setInstagram((prev) =>
                      prev
                        .trim()
                        .replace(/^https?:\/\/(www\.)?instagram\.com\//i, "")
                        .replace(/^@+/, "")
                        .replace(/[/?#].*$/, "")
                    )
                  }
                  placeholder="adas.edit"
                  className="w-full px-3.5 py-3.5 bg-white text-neutral-900 text-[15px] placeholder:text-neutral-400 focus:outline-none"
                />
              </div>
            </div>

            {/* X (formerly Twitter) */}
            <div className="mb-4">
              <label htmlFor="twitterInput" className="block text-xs font-bold text-neutral-900 mb-1.5 flex items-center gap-1.5">
                <span>X (formerly Twitter) username</span>
              </label>
              <div className="flex items-center rounded-2xl border border-neutral-200 bg-white focus-within:ring-2 focus-within:ring-[#00A859]/20 focus-within:border-[#00A859] transition-all shadow-xs overflow-hidden">
                <span className="px-3.5 py-3.5 bg-neutral-50 border-r border-neutral-200 text-neutral-700 shrink-0 flex items-center gap-1">
                  <XIcon className="w-3.5 h-3.5" />
                  <span className="text-xs font-bold text-neutral-500">@</span>
                </span>
                <input
                  id="twitterInput"
                  type="text"
                  value={twitter}
                  onChange={(e) => setTwitter(e.target.value)}
                  onBlur={() =>
                    setTwitter((prev) =>
                      prev
                        .trim()
                        .replace(/^https?:\/\/(www\.)?(twitter|x)\.com\//i, "")
                        .replace(/^@+/, "")
                        .replace(/[/?#].*$/, "")
                    )
                  }
                  placeholder="adas_edit"
                  className="w-full px-3.5 py-3.5 bg-white text-neutral-900 text-[15px] placeholder:text-neutral-400 focus:outline-none"
                />
              </div>
            </div>

            {/* TikTok */}
            <div>
              <label htmlFor="tiktokInput" className="block text-xs font-bold text-neutral-900 mb-1.5">
                TikTok username
              </label>
              <div className="flex items-center rounded-2xl border border-neutral-200 bg-white focus-within:ring-2 focus-within:ring-[#00A859]/20 focus-within:border-[#00A859] transition-all shadow-xs overflow-hidden">
                <span className="px-3.5 py-3.5 bg-neutral-50 border-r border-neutral-200 text-xs font-bold text-neutral-500 shrink-0 select-none">
                  @
                </span>
                <input
                  id="tiktokInput"
                  type="text"
                  value={tiktok}
                  onChange={(e) => setTiktok(e.target.value)}
                  onBlur={() =>
                    setTiktok((prev) =>
                      prev
                        .trim()
                        .replace(/^https?:\/\/(www\.)?tiktok\.com\/@?/i, "")
                        .replace(/^@+/, "")
                        .replace(/[/?#].*$/, "")
                    )
                  }
                  placeholder="adasedit"
                  className="w-full px-3.5 py-3.5 bg-white text-neutral-900 text-[15px] placeholder:text-neutral-400 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* SECTION 4: Business location */}
          <div className="mb-8">
            <h2 className="text-base font-bold text-neutral-900 mb-1">Business location</h2>
            <p className="text-xs text-neutral-400 mb-4 font-normal">
              One location for your shop.
            </p>

            {/* City */}
            <div className="mb-4">
              <label htmlFor="citySettingsInput" className="block text-xs font-bold text-neutral-900 mb-1.5">
                City
              </label>
              <input
                id="citySettingsInput"
                type="text"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Ikeja"
                className="w-full px-4 py-3.5 rounded-2xl border border-neutral-200 bg-white text-neutral-900 text-[15px] focus:outline-none focus:ring-2 focus:ring-[#00A859]/20 focus:border-[#00A859] transition-all shadow-xs"
              />
            </div>

            {/* State */}
            <div className="mb-4">
              <label htmlFor="stateSettingsSelect" className="block text-xs font-bold text-neutral-900 mb-1.5">
                State
              </label>
              <div className="relative">
                <select
                  id="stateSettingsSelect"
                  value={selectedState}
                  onChange={(e) => setSelectedState(e.target.value)}
                  className="w-full appearance-none px-4 py-3.5 rounded-2xl border border-neutral-200 bg-white text-neutral-900 text-[15px] focus:outline-none focus:ring-2 focus:ring-[#00A859]/20 focus:border-[#00A859] transition-all shadow-xs pr-10 cursor-pointer"
                >
                  {NIGERIAN_STATES.map((state) => (
                    <option key={state} value={state}>
                      {state}
                    </option>
                  ))}
                </select>
                <div className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-neutral-500">
                  <ChevronDown className="w-5 h-5" />
                </div>
              </div>
            </div>

            {/* Pickup address (optional) */}
            <div>
              <label htmlFor="addressSettingsInput" className="block text-xs font-bold text-neutral-900 mb-1.5">
                Pickup address <span className="text-neutral-400 font-normal">(optional)</span>
              </label>
              <textarea
                id="addressSettingsInput"
                rows={2}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="14 Allen Avenue, Ikeja, Lagos"
                className="w-full p-3.5 rounded-2xl border border-neutral-200 bg-white text-neutral-900 text-[14px] leading-relaxed placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-[#00A859]/20 focus:border-[#00A859] transition-all shadow-xs resize-none"
              />
              <p className="text-[11px] text-neutral-400 mt-1 font-normal leading-relaxed">
                Your pickup address is revealed to customers only after payment. It is not shown publicly on your storefront.
              </p>
            </div>
          </div>

          {/* SECTION 5: Delivery coverage */}
          <div className="mb-8">
            <h2 className="text-base font-bold text-neutral-900 mb-3">Delivery coverage</h2>

            <div className="p-4 rounded-2xl border border-neutral-200 bg-[#FAFAFA] mb-3">
              <span className="text-[10px] font-black tracking-wider text-neutral-400 uppercase">
                FROM SHIPPING SETTINGS · READ ONLY
              </span>
              <p className="text-sm font-bold text-neutral-900 mt-1">{deliveryCoverageText}</p>
              <p className="text-xs text-neutral-400 mt-0.5 leading-relaxed">
                Coverage updates automatically from Shipping. You don’t need to enter it here again.
              </p>
            </div>

            <Link
              href="/settings/shipping"
              className="w-full py-3.5 px-4 rounded-2xl border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-900 font-bold text-sm flex items-center justify-center gap-2 transition-all shadow-xs"
            >
              <span>Manage in Shipping</span>
              <ArrowRight className="w-4 h-4 text-neutral-500" />
            </Link>
          </div>

          {/* SECTION 6: Returns & Store Policy */}
          <div className="mb-8">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-base font-bold text-neutral-900">Returns & Policy</h2>
              <span className="text-[11px] text-neutral-400 font-normal">Shown on checkout & footer</span>
            </div>

            {/* Policy Presets */}
            <div className="mb-3">
              <div className="flex items-center gap-1.5 mb-2">
                <Sparkles className="w-3.5 h-3.5 text-[#00A859]" />
                <span className="text-[11px] font-bold text-neutral-700">Quick presets (click to apply)</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {POLICY_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setReturnPolicy(preset.text)}
                    className="px-2.5 py-1 rounded-lg bg-neutral-50 hover:bg-[#E8F8EF] border border-neutral-200 hover:border-[#00A859]/50 text-neutral-700 hover:text-[#00A859] text-[11px] font-semibold transition-colors cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <label htmlFor="returnPolicyInput" className="block text-xs font-bold text-neutral-900 mb-1.5">
              Store return policy
            </label>
            <textarea
              id="returnPolicyInput"
              rows={4}
              value={returnPolicy}
              onChange={(e) => setReturnPolicy(e.target.value)}
              placeholder="Explain how returns, exchanges, or refunds are handled..."
              className="w-full p-3.5 rounded-2xl border border-neutral-200 bg-white text-neutral-900 text-[13px] leading-relaxed placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-[#00A859]/20 focus:border-[#00A859] transition-all shadow-xs resize-none"
            />
            <p className="text-[11px] text-neutral-400 mt-1 font-normal">
              Customers will see this policy during checkout and on your storefront.
            </p>
          </div>

          {/* Save Changes Primary CTA */}
          <button
            type="submit"
            disabled={isSaving}
            className="w-full py-4 px-6 rounded-2xl bg-[#00A859] hover:bg-[#00964E] text-white font-bold text-base flex items-center justify-center gap-2 transition-all shadow-sm hover:shadow active:scale-[0.99] disabled:opacity-60 cursor-pointer"
          >
            {isSaving ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>Saving changes...</span>
              </>
            ) : (
              <span>Save changes</span>
            )}
          </button>

          {/* Back to Home link */}
          <div className="mt-6 text-center">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 text-xs font-bold text-neutral-600 hover:text-neutral-900 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Home</span>
            </Link>
          </div>
        </form>
      </div>

      {/* Storefront Appearance & Banner Editor Modal */}
      <StorefrontCanvasModal
        isOpen={isCanvasModalOpen}
        onClose={() => setIsCanvasModalOpen(false)}
        initialBusinessName={businessName}
        initialDescription={description}
        initialBannerUrl={bannerPreview}
        initialBrandColor={brandColor}
        initialLogoUrl={logoPreview}
        initialCity={city}
        initialState={selectedState}
        storeSlug={slug}
        onSaved={({ businessName: bName, description: bDesc, bannerUrl: bBanner, brandColor: bColor }) => {
          setBusinessName(bName);
          setDescription(bDesc);
          setBannerPreview(bBanner);
          setBrandColor(bColor);
        }}
      />
    </main>
  );
}
