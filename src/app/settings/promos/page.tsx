"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  Copy,
  Loader2,
  Plus,
  Tag,
  Trash2,
} from "lucide-react";

interface PromoItem {
  id: string;
  code: string;
  type: "PERCENT" | "FIXED_KOBO";
  value: number;
  minOrderKobo: string | null;
  maxUses: number | null;
  usedCount: number;
  expiresAt: string | null;
  isActive: boolean;
}

export default function PromoSettingsPage() {
  const [promos, setPromos] = useState<PromoItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Form fields
  const [code, setCode] = useState("");
  const [type, setType] = useState<"PERCENT" | "FIXED_KOBO">("PERCENT");
  const [valueInput, setValueInput] = useState("");
  const [minOrderNaira, setMinOrderNaira] = useState("");
  const [maxUses, setMaxUses] = useState("");
  const [expiresAt, setExpiresAt] = useState("");

  const loadPromos = async () => {
    try {
      const res = await fetch("/api/promos");
      const data = await res.json();
      if (res.ok && Array.isArray(data.promos)) {
        setPromos(data.promos);
      }
    } catch {
      // Ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPromos();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setCreating(true);
    try {
      const numericVal = Number(valueInput);
      const payload = {
        code: code.trim().toUpperCase(),
        type,
        value: type === "PERCENT" ? Math.round(numericVal) : Math.round(numericVal * 100),
        minOrderKobo: minOrderNaira ? Math.round(Number(minOrderNaira) * 100) : null,
        maxUses: maxUses ? Math.round(Number(maxUses)) : null,
        expiresAt: expiresAt || null,
      };
      const res = await fetch("/api/promos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to create promo code.");
      } else {
        setPromos((prev) => [data.promo, ...prev]);
        setCode("");
        setValueInput("");
        setMinOrderNaira("");
        setMaxUses("");
        setExpiresAt("");
        setShowForm(false);
      }
    } catch {
      setError("Network error creating promo code.");
    } finally {
      setCreating(false);
    }
  };

  const handleToggle = async (promo: PromoItem) => {
    const nextActive = !promo.isActive;
    setPromos((prev) =>
      prev.map((p) => (p.id === promo.id ? { ...p, isActive: nextActive } : p))
    );
    try {
      await fetch(`/api/promos/${promo.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: nextActive }),
      });
    } catch {
      // Revert on failure
      setPromos((prev) =>
        prev.map((p) => (p.id === promo.id ? { ...p, isActive: promo.isActive } : p))
      );
    }
  };

  const handleDelete = async (id: string) => {
    const prev = promos;
    setPromos((curr) => curr.filter((p) => p.id !== id));
    try {
      const res = await fetch(`/api/promos/${id}`, { method: "DELETE" });
      if (!res.ok) setPromos(prev);
    } catch {
      setPromos(prev);
    }
  };

  const copyCode = (promo: PromoItem) => {
    navigator.clipboard?.writeText(promo.code);
    setCopiedId(promo.id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  return (
    <div className="min-h-screen bg-[#FDFDFD] text-neutral-900 pb-20">
      <div className="max-w-[480px] mx-auto px-4 pt-4 space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between">
          <Link
            href="/more"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-neutral-600 hover:text-neutral-900"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </Link>
          <button
            type="button"
            onClick={() => setShowForm((s) => !s)}
            className="px-3.5 py-2 rounded-xl bg-[#00A859] hover:bg-[#008f4c] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-2xs cursor-pointer transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{showForm ? "Cancel" : "New code"}</span>
          </button>
        </div>

        <div>
          <h1 className="text-2xl font-black tracking-tight text-neutral-950">
            Promo Codes
          </h1>
          <p className="text-xs text-neutral-500 mt-1">
            Create discount codes for your Instagram, WhatsApp &amp; TikTok promos.
          </p>
        </div>

        {/* Create Form */}
        {showForm && (
          <form
            onSubmit={handleCreate}
            className="p-4 rounded-2xl bg-white border border-neutral-200 shadow-xs space-y-3.5 animate-in fade-in"
          >
            <h2 className="text-sm font-black text-neutral-900">Create promo code</h2>

            {error && (
              <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
                {error}
              </div>
            )}

            <div>
              <label className="text-xs font-bold text-neutral-800 block mb-1">
                Code name *
              </label>
              <input
                type="text"
                required
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ""))}
                placeholder="e.g. SAVE10 or WEEKEND"
                className="w-full border border-neutral-200 rounded-xl px-3.5 py-2.5 text-sm font-mono font-bold uppercase focus:outline-none focus:border-[#00A859]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setType("PERCENT")}
                className={`py-2.5 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
                  type === "PERCENT"
                    ? "bg-[#E8F8EF] border-[#00A859] text-[#007A41]"
                    : "bg-white border-neutral-200 text-neutral-600"
                }`}
              >
                Percentage (% off)
              </button>
              <button
                type="button"
                onClick={() => setType("FIXED_KOBO")}
                className={`py-2.5 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
                  type === "FIXED_KOBO"
                    ? "bg-[#E8F8EF] border-[#00A859] text-[#007A41]"
                    : "bg-white border-neutral-200 text-neutral-600"
                }`}
              >
                Fixed Amount (₦ off)
              </button>
            </div>

            <div>
              <label className="text-xs font-bold text-neutral-800 block mb-1">
                {type === "PERCENT" ? "Discount percentage (1–100) *" : "Discount amount (₦) *"}
              </label>
              <input
                type="number"
                required
                min={1}
                max={type === "PERCENT" ? 100 : undefined}
                value={valueInput}
                onChange={(e) => setValueInput(e.target.value)}
                placeholder={type === "PERCENT" ? "10" : "2000"}
                className="w-full border border-neutral-200 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#00A859]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-xs font-bold text-neutral-700 block mb-1">
                  Min. order (₦)
                </label>
                <input
                  type="number"
                  min={0}
                  value={minOrderNaira}
                  onChange={(e) => setMinOrderNaira(e.target.value)}
                  placeholder="Optional"
                  className="w-full border border-neutral-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-[#00A859]"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-neutral-700 block mb-1">
                  Max uses
                </label>
                <input
                  type="number"
                  min={1}
                  value={maxUses}
                  onChange={(e) => setMaxUses(e.target.value)}
                  placeholder="Unlimited"
                  className="w-full border border-neutral-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-[#00A859]"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-neutral-700 block mb-1">
                Expires on (optional)
              </label>
              <input
                type="date"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
                className="w-full border border-neutral-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-[#00A859]"
              />
            </div>

            <button
              type="submit"
              disabled={creating}
              className="w-full py-3 rounded-xl bg-[#00A859] hover:bg-[#008f4c] disabled:opacity-60 text-white text-xs font-bold cursor-pointer transition-colors"
            >
              {creating ? "Creating..." : "Save Promo Code"}
            </button>
          </form>
        )}

        {/* Promo List */}
        {loading ? (
          <div className="py-12 flex items-center justify-center text-neutral-400">
            <Loader2 className="w-5 h-5 animate-spin" />
          </div>
        ) : promos.length === 0 ? (
          <div className="py-12 px-6 rounded-2xl border border-neutral-200 bg-white text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-[#E8F8EF] text-[#00A859] flex items-center justify-center mx-auto">
              <Tag className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm font-bold text-neutral-900">No promo codes yet</p>
              <p className="text-xs text-neutral-500 mt-1">
                Create a code like <span className="font-mono font-bold">SAVE10</span> to boost weekend or flash sales.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowForm(true)}
              className="px-4 py-2.5 rounded-xl bg-[#00A859] text-white text-xs font-bold cursor-pointer"
            >
              Create first promo code
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {promos.map((promo) => {
              const label =
                promo.type === "PERCENT"
                  ? `${promo.value}% OFF`
                  : `₦${(promo.value / 100).toLocaleString("en-NG")} OFF`;
              return (
                <div
                  key={promo.id}
                  className="p-4 rounded-2xl border border-neutral-200 bg-white space-y-3 shadow-2xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-base font-mono font-black text-neutral-950 tracking-wide">
                          {promo.code}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-[#E8F8EF] text-[#007A41] text-[10px] font-extrabold">
                          {label}
                        </span>
                      </div>
                      <p className="text-[11px] text-neutral-500 mt-1">
                        Used {promo.usedCount}
                        {promo.maxUses ? ` / ${promo.maxUses} times` : " times"}
                        {promo.minOrderKobo
                          ? ` · Min ₦${(Number(promo.minOrderKobo) / 100).toLocaleString("en-NG")}`
                          : ""}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => copyCode(promo)}
                        className="p-2 rounded-lg bg-neutral-100 hover:bg-neutral-200 text-neutral-700 cursor-pointer"
                        aria-label="Copy promo code"
                      >
                        {copiedId === promo.id ? (
                          <Check className="w-3.5 h-3.5 text-[#00A859]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(promo.id)}
                        className="p-2 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 cursor-pointer"
                        aria-label="Delete promo code"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-neutral-100 flex items-center justify-between text-xs">
                    <span className={promo.isActive ? "text-[#008751] font-bold" : "text-neutral-400 font-semibold"}>
                      {promo.isActive ? "Active on checkout" : "Paused"}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleToggle(promo)}
                      className={`px-3 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                        promo.isActive
                          ? "bg-neutral-100 text-neutral-700 hover:bg-neutral-200"
                          : "bg-[#E8F8EF] text-[#008751] hover:bg-[#D1F2E0]"
                      }`}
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
    </div>
  );
}
