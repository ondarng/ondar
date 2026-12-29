"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  Clock,
  Copy,
  Link2,
  Loader2,
  Plus,
  Sparkles,
  Tag,
  Trash2,
  Truck,
} from "lucide-react";

interface PromoItem {
  id: string;
  code: string;
  type: "PERCENT" | "FIXED_KOBO" | "FREE_SHIPPING";
  value: number;
  minOrderKobo: string | null;
  maxUses: number | null;
  usedCount: number;
  onePerCustomer: boolean;
  isAutomatic: boolean;
  appliesToCategory: string | null;
  appliesToProductIds: string[];
  showTimer: boolean;
  bannerText: string | null;
  expiresAt: string | null;
  isActive: boolean;
  revenueKobo: string;
}

export default function PromoSettingsPage() {
  const [storeSlug, setStoreSlug] = useState("");
  const [promos, setPromos] = useState<PromoItem[]>([]);
  const [merchantCategories, setMerchantCategories] = useState<string[]>([]);
  const [merchantProducts, setMerchantProducts] = useState<Array<{ id: string; name: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Form fields
  const [isAutomatic, setIsAutomatic] = useState(false);
  const [code, setCode] = useState("");
  const [type, setType] = useState<"PERCENT" | "FIXED_KOBO" | "FREE_SHIPPING">("PERCENT");
  const [valueInput, setValueInput] = useState("");
  const [minOrderNaira, setMinOrderNaira] = useState("");
  const [maxUses, setMaxUses] = useState("");
  const [onePerCustomer, setOnePerCustomer] = useState(false);
  const [scope, setScope] = useState<"all" | "category" | "products">("all");
  const [appliesToCategory, setAppliesToCategory] = useState("");
  const [appliesToProductIds, setAppliesToProductIds] = useState<string[]>([]);
  const [expiresAt, setExpiresAt] = useState("");
  const [showTimer, setShowTimer] = useState(false);
  const [bannerText, setBannerText] = useState("");

  const loadPromos = async () => {
    try {
      const res = await fetch("/api/promos");
      const data = await res.json();
      if (res.ok && Array.isArray(data.promos)) {
        setPromos(data.promos);
        setStoreSlug(data.storeSlug || "");
        setMerchantCategories(data.merchantCategories || []);
        setMerchantProducts(data.merchantProducts || []);
      }
    } catch {
      // Ignore
    } finally {
      setLoading(false);
    }
  };

  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    loadPromos();
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const resetForm = () => {
    setIsAutomatic(false);
    setCode("");
    setType("PERCENT");
    setValueInput("");
    setMinOrderNaira("");
    setMaxUses("");
    setOnePerCustomer(false);
    setScope("all");
    setAppliesToCategory("");
    setAppliesToProductIds([]);
    setExpiresAt("");
    setShowTimer(false);
    setBannerText("");
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setCreating(true);
    try {
      const numericVal = Number(valueInput);
      const payload = {
        isAutomatic,
        code: code.trim().toUpperCase(),
        type,
        value:
          type === "FREE_SHIPPING"
            ? 0
            : type === "PERCENT"
            ? Math.round(numericVal)
            : Math.round(numericVal * 100),
        minOrderKobo: minOrderNaira ? Math.round(Number(minOrderNaira) * 100) : null,
        maxUses: maxUses ? Math.round(Number(maxUses)) : null,
        onePerCustomer,
        appliesToCategory: scope === "category" ? appliesToCategory.trim() || null : null,
        appliesToProductIds: scope === "products" ? appliesToProductIds : [],
        expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null,
        showTimer: showTimer && Boolean(expiresAt),
        bannerText: bannerText.trim() || null,
      };
      const res = await fetch("/api/promos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to create promo.");
      } else {
        setPromos((prev) => [data.promo, ...prev]);
        resetForm();
        setShowForm(false);
      }
    } catch {
      setError("Network error creating promo.");
    } finally {
      setCreating(false);
    }
  };

  const handleToggle = async (promo: PromoItem) => {
    const nextActive = !promo.isActive;
    setPromos((prev) =>
      prev.map((p) => (p.id === promo.id ? { ...p, isActive: nextActive } : p))
    );
    await fetch(`/api/promos/${promo.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: nextActive }),
    });
  };

  const handleDelete = async (id: string) => {
    setPromos((prev) => prev.filter((p) => p.id !== id));
    await fetch(`/api/promos/${id}`, { method: "DELETE" });
  };

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  const toggleProductSelection = (id: string) => {
    setAppliesToProductIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  return (
    <main className="min-h-screen bg-[#F6F6F6] text-neutral-900 pb-20 antialiased">
      <div className="max-w-[430px] mx-auto px-4 pt-5 space-y-5">
        {/* Header */}
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link
              href="/more"
              className="w-9 h-9 rounded-full bg-white border border-neutral-200 flex items-center justify-center text-neutral-700 hover:bg-neutral-50"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div>
              <h1 className="text-lg font-extrabold tracking-tight text-neutral-900">
                Promos &amp; Flash Sales
              </h1>
              <p className="text-xs text-neutral-500">
                Codes, free delivery, timers &amp; auto-discounts
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setShowForm((prev) => !prev);
              setError(null);
            }}
            className="h-9 px-3.5 rounded-xl bg-[#00A859] hover:bg-[#00964E] text-white font-bold text-xs flex items-center gap-1.5 shadow-xs cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{showForm ? "Close" : "New promo"}</span>
          </button>
        </header>

        {/* 1-Click December / Xmas Presets */}
        <section className="bg-[#ECFDF5] border border-emerald-200 rounded-2xl p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-extrabold text-emerald-950">🎄 December / Xmas Quick Presets</p>
            <span className="text-[10px] font-bold text-emerald-700">1-tap fill</span>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setIsAutomatic(false);
                setCode("XMAS10");
                setType("PERCENT");
                setValueInput("10");
                setBannerText("🎄 Xmas Sale: Use code XMAS10 for 10% off!");
                setShowForm(true);
              }}
              className="px-2.5 py-1.5 rounded-xl bg-white border border-emerald-200 text-[11px] font-bold text-emerald-900 hover:bg-emerald-50 cursor-pointer"
            >
              XMAS10 · 10% Off
            </button>
            <button
              type="button"
              onClick={() => {
                setIsAutomatic(false);
                setCode("DEC_FREE");
                setType("FREE_SHIPPING");
                setValueInput("0");
                setBannerText("🚚 December Free Delivery with code DEC_FREE!");
                setShowForm(true);
              }}
              className="px-2.5 py-1.5 rounded-xl bg-white border border-emerald-200 text-[11px] font-bold text-emerald-900 hover:bg-emerald-50 cursor-pointer"
            >
              DEC_FREE · Free Delivery
            </button>
            <button
              type="button"
              onClick={() => {
                setIsAutomatic(true);
                setCode("XMASFLASH");
                setType("PERCENT");
                setValueInput("15");
                setBannerText("✨ Festive Flash Sale: 15% off automatically at checkout!");
                setShowForm(true);
              }}
              className="px-2.5 py-1.5 rounded-xl bg-white border border-emerald-200 text-[11px] font-bold text-emerald-900 hover:bg-emerald-50 cursor-pointer"
            >
              Auto 15% Flash Sale
            </button>
          </div>
        </section>

        {/* Create Form */}
        {showForm && (
          <form
            onSubmit={handleCreate}
            className="bg-white border border-neutral-200 rounded-2xl p-4 space-y-4 shadow-2xs"
          >
            <div className="flex items-center justify-between">
              <p className="text-sm font-bold text-neutral-900">Create Discount or Flash Sale</p>
            </div>

            {/* Mode Switch */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setIsAutomatic(false)}
                className={`h-10 rounded-xl text-xs font-bold border transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
                  !isAutomatic
                    ? "bg-neutral-900 text-white border-neutral-900"
                    : "bg-white text-neutral-600 border-neutral-200"
                }`}
              >
                <Tag className="w-3.5 h-3.5" />
                <span>Promo Code</span>
              </button>
              <button
                type="button"
                onClick={() => setIsAutomatic(true)}
                className={`h-10 rounded-xl text-xs font-bold border transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
                  isAutomatic
                    ? "bg-[#00A859] text-white border-[#00A859]"
                    : "bg-white text-neutral-600 border-neutral-200"
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Auto Flash Sale</span>
              </button>
            </div>
            <p className="text-[11px] text-neutral-500">
              {isAutomatic
                ? "Auto Flash Sale applies automatically at checkout and shows strikethrough sale prices on products (when no Min Order is set)."
                : "Promo Code requires buyers to enter the code at checkout (no strikethrough on product cards)."}
            </p>

            {!isAutomatic && (
              <div>
                <label className="block text-xs font-bold text-neutral-700 mb-1">
                  Code (letters &amp; numbers)
                </label>
                <input
                  type="text"
                  value={code}
                  onChange={(e) =>
                    setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ""))
                  }
                  placeholder="e.g. SAVE10 or FREELAGOS"
                  maxLength={24}
                  required={!isAutomatic}
                  className="w-full h-11 px-3.5 rounded-xl border border-neutral-200 text-sm font-mono font-bold uppercase focus:outline-none focus:border-[#00A859]"
                />
              </div>
            )}

            {/* Discount Type */}
            <div>
              <label className="block text-xs font-bold text-neutral-700 mb-1">
                Discount Type
              </label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setType("PERCENT")}
                  className={`h-10 rounded-xl text-xs font-bold border cursor-pointer ${
                    type === "PERCENT"
                      ? "bg-[#E8F8EF] border-[#00A859] text-[#007A41]"
                      : "bg-white border-neutral-200 text-neutral-600"
                  }`}
                >
                  % Off
                </button>
                <button
                  type="button"
                  onClick={() => setType("FIXED_KOBO")}
                  className={`h-10 rounded-xl text-xs font-bold border cursor-pointer ${
                    type === "FIXED_KOBO"
                      ? "bg-[#E8F8EF] border-[#00A859] text-[#007A41]"
                      : "bg-white border-neutral-200 text-neutral-600"
                  }`}
                >
                  ₦ Off
                </button>
                <button
                  type="button"
                  onClick={() => setType("FREE_SHIPPING")}
                  className={`h-10 rounded-xl text-xs font-bold border cursor-pointer flex items-center justify-center gap-1 ${
                    type === "FREE_SHIPPING"
                      ? "bg-[#E8F8EF] border-[#00A859] text-[#007A41]"
                      : "bg-white border-neutral-200 text-neutral-600"
                  }`}
                >
                  <Truck className="w-3.5 h-3.5" />
                  <span>Free Delivery</span>
                </button>
              </div>
            </div>

            {type !== "FREE_SHIPPING" && (
              <div>
                <label className="block text-xs font-bold text-neutral-700 mb-1">
                  {type === "PERCENT" ? "Percentage (1–100)" : "Amount (₦)"}
                </label>
                <input
                  type="number"
                  min={1}
                  max={type === "PERCENT" ? 100 : undefined}
                  value={valueInput}
                  onChange={(e) => setValueInput(e.target.value)}
                  placeholder={type === "PERCENT" ? "10" : "1000"}
                  required
                  className="w-full h-11 px-3.5 rounded-xl border border-neutral-200 text-sm focus:outline-none focus:border-[#00A859]"
                />
              </div>
            )}

            {/* Scope */}
            <div>
              <label className="block text-xs font-bold text-neutral-700 mb-1">
                Applies To
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: "all", label: "Whole Store" },
                    { id: "category", label: "Category" },
                    { id: "products", label: "Products" },
                  ] as const
                ).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setScope(s.id)}
                    className={`h-9 rounded-xl text-xs font-bold border cursor-pointer ${
                      scope === s.id
                        ? "bg-neutral-900 border-neutral-900 text-white"
                        : "bg-white border-neutral-200 text-neutral-600"
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>

              {scope === "category" && (
                <div className="mt-2 space-y-1.5">
                  <input
                    type="text"
                    value={appliesToCategory}
                    onChange={(e) => setAppliesToCategory(e.target.value)}
                    placeholder="Enter category name"
                    className="w-full h-10 px-3 rounded-xl border border-neutral-200 text-xs focus:outline-none focus:border-[#00A859]"
                  />
                  {merchantCategories.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {merchantCategories.map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setAppliesToCategory(cat)}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border cursor-pointer ${
                            appliesToCategory.toLowerCase() === cat.toLowerCase()
                              ? "bg-[#00A859] border-[#00A859] text-white"
                              : "bg-neutral-50 border-neutral-200 text-neutral-600"
                          }`}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {scope === "products" && (
                <div className="mt-2 max-h-36 overflow-y-auto border border-neutral-200 rounded-xl p-2 space-y-1 bg-neutral-50">
                  {merchantProducts.length === 0 ? (
                    <p className="text-[11px] text-neutral-400 p-1">No active products yet.</p>
                  ) : (
                    merchantProducts.map((prod) => {
                      const checked = appliesToProductIds.includes(prod.id);
                      return (
                        <label
                          key={prod.id}
                          className="flex items-center gap-2 px-2 py-1 rounded-lg hover:bg-white cursor-pointer text-xs"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleProductSelection(prod.id)}
                            className="accent-[#00A859]"
                          />
                          <span className="truncate font-medium text-neutral-800">
                            {prod.name}
                          </span>
                        </label>
                      );
                    })
                  )}
                </div>
              )}
            </div>

            {/* Min Order + Max Uses */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-neutral-700 mb-1">
                  Min Order (₦)
                </label>
                <input
                  type="number"
                  min={0}
                  value={minOrderNaira}
                  onChange={(e) => setMinOrderNaira(e.target.value)}
                  placeholder="Optional"
                  className="w-full h-10 px-3 rounded-xl border border-neutral-200 text-xs focus:outline-none focus:border-[#00A859]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-neutral-700 mb-1">
                  Max Total Uses
                </label>
                <input
                  type="number"
                  min={1}
                  value={maxUses}
                  onChange={(e) => setMaxUses(e.target.value)}
                  placeholder="Unlimited"
                  className="w-full h-10 px-3 rounded-xl border border-neutral-200 text-xs focus:outline-none focus:border-[#00A859]"
                />
              </div>
            </div>

            {/* 1 Use Per Customer */}
            <label className="flex items-center gap-2.5 p-2.5 rounded-xl bg-neutral-50 border border-neutral-200 cursor-pointer">
              <input
                type="checkbox"
                checked={onePerCustomer}
                onChange={(e) => setOnePerCustomer(e.target.checked)}
                className="accent-[#00A859] w-4 h-4"
              />
              <span className="text-xs font-semibold text-neutral-800">
                Limit to 1 use per customer (by phone/email)
              </span>
            </label>

            {/* Expiry + Storefront Countdown Timer */}
            <div className="space-y-2.5 pt-1 border-t border-neutral-100">
              <div>
                <label className="block text-xs font-bold text-neutral-700 mb-1">
                  Expiry Date &amp; Time (Optional)
                </label>
                <input
                  type="datetime-local"
                  value={expiresAt}
                  onChange={(e) => {
                    const val = e.target.value;
                    setExpiresAt(val);
                    if (val) setShowTimer(true);
                  }}
                  className="w-full h-10 px-3 rounded-xl border border-neutral-200 text-xs focus:outline-none focus:border-[#00A859]"
                />
              </div>

              {expiresAt && (
                <label className="flex items-center gap-2.5 p-2.5 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showTimer}
                    onChange={(e) => setShowTimer(e.target.checked)}
                    className="accent-[#00A859] w-4 h-4"
                  />
                  <span className="text-xs font-semibold text-[#065F46] flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" />
                    Show live countdown timer banner on storefront
                  </span>
                </label>
              )}

              {(isAutomatic || showTimer) && (
                <div>
                  <label className="block text-xs font-bold text-neutral-700 mb-1">
                    Banner Headline (Optional)
                  </label>
                  <input
                    type="text"
                    value={bannerText}
                    onChange={(e) => setBannerText(e.target.value)}
                    placeholder="e.g. Weekend Flash Sale — 15% off everything!"
                    maxLength={140}
                    className="w-full h-10 px-3 rounded-xl border border-neutral-200 text-xs focus:outline-none focus:border-[#00A859]"
                  />
                </div>
              )}
            </div>

            {error && (
              <p className="text-xs text-red-600 font-semibold">{error}</p>
            )}

            <button
              type="submit"
              disabled={creating}
              className="w-full h-11 rounded-xl bg-[#00A859] hover:bg-[#00964E] disabled:opacity-50 text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              {creating && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{isAutomatic ? "Publish Flash Sale" : "Create Promo Code"}</span>
            </button>
          </form>
        )}

        {/* List */}
        {loading ? (
          <div className="bg-white border border-neutral-200 rounded-2xl p-8 flex items-center justify-center text-neutral-400">
            <Loader2 className="w-5 h-5 animate-spin" />
          </div>
        ) : promos.length === 0 ? (
          <div className="bg-white border border-neutral-200 rounded-2xl p-6 text-center space-y-2">
            <div className="w-11 h-11 rounded-2xl bg-[#E8F8EF] text-[#00A859] flex items-center justify-center mx-auto">
              <Tag className="w-5 h-5" />
            </div>
            <p className="text-sm font-bold text-neutral-900">No promos yet</p>
            <p className="text-xs text-neutral-500">
              Create discount codes, free delivery offers, or timed flash sales for your storefront.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {promos.map((promo) => {
              const valueLabel =
                promo.type === "FREE_SHIPPING"
                  ? "Free delivery"
                  : promo.type === "PERCENT"
                  ? `${promo.value}% off`
                  : `₦${(promo.value / 100).toLocaleString("en-NG")} off`;

              const revenueNaira = (Number(promo.revenueKobo || 0) / 100).toLocaleString("en-NG");
              const shareUrl = storeSlug
                ? `https://${storeSlug}.ondar.ng?promo=${encodeURIComponent(promo.code)}`
                : "";

              return (
                <div
                  key={promo.id}
                  className="bg-white border border-neutral-200 rounded-2xl p-4 space-y-3 shadow-2xs"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-sm font-black tracking-wide text-neutral-900">
                          {promo.code}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            promo.isActive
                              ? "bg-[#E8F8EF] text-[#007A41]"
                              : "bg-neutral-100 text-neutral-500"
                          }`}
                        >
                          {promo.isActive ? "Active" : "Paused"}
                        </span>
                        {promo.isAutomatic && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                            Auto Flash Sale
                          </span>
                        )}
                        {promo.showTimer && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-neutral-900 text-white inline-flex items-center gap-1">
                            <Clock className="w-2.5 h-2.5" /> Timer
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-neutral-700 mt-1 font-semibold">
                        {valueLabel}
                        {promo.minOrderKobo
                          ? ` · Min ₦${(Number(promo.minOrderKobo) / 100).toLocaleString("en-NG")}`
                          : ""}
                        {promo.appliesToCategory ? ` · ${promo.appliesToCategory}` : ""}
                        {promo.appliesToProductIds?.length > 0
                          ? ` · ${promo.appliesToProductIds.length} product(s)`
                          : ""}
                      </p>

                      <p className="text-[11px] text-neutral-500 mt-0.5">
                        <strong className="text-neutral-800">{promo.usedCount}</strong>
                        {promo.maxUses ? `/${promo.maxUses}` : ""} uses ·{" "}
                        <strong className="text-[#007A41]">₦{revenueNaira}</strong> in sales
                        {promo.onePerCustomer ? " · 1/customer" : ""}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleCopy(promo.code, `code-${promo.id}`)}
                        className="w-8 h-8 rounded-lg border border-neutral-200 flex items-center justify-center text-neutral-500 hover:text-neutral-900 cursor-pointer"
                        title="Copy code"
                      >
                        {copiedKey === `code-${promo.id}` ? (
                          <Check className="w-3.5 h-3.5 text-[#00A859]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(promo.id)}
                        className="w-8 h-8 rounded-lg border border-neutral-200 flex items-center justify-center text-neutral-400 hover:text-red-600 cursor-pointer"
                        title="Delete promo"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-neutral-100">
                    <div className="flex items-center gap-2">
                      {shareUrl && !promo.isAutomatic && (
                        <button
                          type="button"
                          onClick={() => handleCopy(shareUrl, `link-${promo.id}`)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F0FDF4] border border-[#BBF7D0] text-[11px] font-bold text-[#007A41] cursor-pointer"
                        >
                          {copiedKey === `link-${promo.id}` ? (
                            <Check className="w-3 h-3" />
                          ) : (
                            <Link2 className="w-3 h-3" />
                          )}
                          <span>
                            {copiedKey === `link-${promo.id}` ? "Link copied" : "Copy auto-apply link"}
                          </span>
                        </button>
                      )}
                      {promo.expiresAt && (() => {
                        const diffMs = new Date(promo.expiresAt).getTime() - nowMs;
                        if (diffMs <= 0) {
                          return <span className="text-[11px] font-semibold text-red-500">Expired</span>;
                        }
                        const totalSec = Math.floor(diffMs / 1000);
                        const d = Math.floor(totalSec / 86400);
                        const h = String(Math.floor((totalSec % 86400) / 3600)).padStart(2, "0");
                        const m = String(Math.floor((totalSec % 3600) / 60)).padStart(2, "0");
                        const s = String(totalSec % 60).padStart(2, "0");
                        return (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-[10px] font-mono font-bold text-amber-800">
                            <Clock className="w-2.5 h-2.5" />
                            {d > 0 ? `${d}d ${h}:${m}:${s}` : `${h}:${m}:${s}`}
                          </span>
                        );
                      })()}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleToggle(promo)}
                      className="text-xs font-bold text-[#00A859] hover:underline cursor-pointer ml-auto"
                    >
                      {promo.isActive ? "Pause" : "Activate"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
