"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Bold,
  Italic,
  List,
  Lock,
  Info,
  ChevronRight,
  Sparkles,
  Loader2,
} from "lucide-react";
import {
  legacyDescriptionToEditorHtml,
  sanitizeRichDescriptionHtml,
} from "@/lib/formatProductDescription";

export interface OptionalDetailsData {
  description: string;
  costPriceNaira: string;
  category: string;
  sku: string;
  lowStockThreshold: string;
  extraImages: string[];
}

interface OptionalDetailsScreenProps {
  productName: string;
  data: OptionalDetailsData;
  onChange: (updated: Partial<OptionalDetailsData>) => void;
  onBack: () => void;
  onOpenExtras?: () => void;
}

export function OptionalDetailsScreen({
  productName,
  data,
  onChange,
  onBack,
  onOpenExtras,
}: OptionalDetailsScreenProps) {
  const [vendorCategories, setVendorCategories] = useState<string[]>([]);
  const [aiTone, setAiTone] = useState<"convincing" | "luxury" | "streetwear" | "bullets">("convincing");
  const [aiHint, setAiHint] = useState("");
  const [isGeneratingAi, setIsGeneratingAi] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const handleGenerateAiDescription = async () => {
    if (isGeneratingAi) return;
    setAiError(null);
    setIsGeneratingAi(true);
    try {
      const res = await fetch("/api/products/ai-description", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productName: productName || "Product",
          category: data.category,
          hint: aiHint,
          tone: aiTone,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.descriptionHtml) {
        setAiError(json?.error || "Could not generate description.");
        return;
      }
      const clean = sanitizeRichDescriptionHtml(json.descriptionHtml);
      if (editorRef.current) {
        editorRef.current.innerHTML = clean;
      }
      onChange({ description: clean });
    } catch {
      setAiError("Network error generating description.");
    } finally {
      setIsGeneratingAi(false);
    }
  };

  useEffect(() => {
    let active = true;
    fetch("/api/products")
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!active || !Array.isArray(json?.products)) return;
        const seen = new Map<string, string>();
        for (const p of json.products) {
          const cat = typeof p?.category === "string" ? p.category.trim() : "";
          if (cat && !seen.has(cat.toLowerCase())) {
            seen.set(cat.toLowerCase(), cat);
          }
        }
        setVendorCategories(Array.from(seen.values()));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  const editorRef = useRef<HTMLDivElement>(null);
  const [activeFormats, setActiveFormats] = useState({
    bold: false,
    italic: false,
    list: false,
  });

  // Seed WYSIWYG editor once on mount (converting any legacy markdown without asterisks)
  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    const html = legacyDescriptionToEditorHtml(data.description);
    if (el.innerHTML !== html) {
      el.innerHTML = html;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const syncToolbarState = () => {
    if (typeof document === "undefined") return;
    try {
      setActiveFormats({
        bold: document.queryCommandState("bold"),
        italic: document.queryCommandState("italic"),
        list: document.queryCommandState("insertUnorderedList"),
      });
    } catch {
      // ignore
    }
  };

  const syncEditorToParent = () => {
    const el = editorRef.current;
    if (!el) return;
    const clean = sanitizeRichDescriptionHtml(el.innerHTML);
    onChange({ description: clean });
    syncToolbarState();
  };

  // True WYSIWYG formatting (no asterisks!)
  const applyFormat = (type: "bold" | "italic" | "list") => {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    const cmd =
      type === "bold"
        ? "bold"
        : type === "italic"
        ? "italic"
        : "insertUnorderedList";
    try {
      document.execCommand(cmd, false);
    } catch {
      // ignore
    }
    syncEditorToParent();
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    e.preventDefault();
    const text = e.clipboardData.getData("text/plain");
    if (!text) return;
    try {
      document.execCommand("insertText", false, text);
    } catch {
      // fallback
    }
    syncEditorToParent();
  };

  return (
    <div className="min-h-screen bg-white antialiased text-neutral-900 pb-12">
      <div className="w-full max-w-[430px] mx-auto px-4 pt-4 flex flex-col">
        {/* Top Header */}
        <div className="flex items-center gap-3 mb-2">
          <button
            type="button"
            onClick={onBack}
            className="p-1 -ml-1 text-neutral-900 hover:text-neutral-600 transition-colors cursor-pointer"
            aria-label="Back to product"
          >
            <ArrowLeft className="w-6 h-6 stroke-[2.5]" />
          </button>
          <h1 className="text-[22px] font-black tracking-tight text-neutral-900">
            Optional details
          </h1>
        </div>

        {/* Subtitle */}
        <p className="text-[14px] text-neutral-500 font-normal mb-6">
          {productName ? `${productName} · ` : ""}All fields here are optional.
        </p>

        <div className="space-y-6">
          {/* ============================================================== */}
          {/* DESCRIPTION */}
          {/* ============================================================== */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-sm font-bold text-neutral-900">
                Description
              </label>
              <button
                type="button"
                onClick={handleGenerateAiDescription}
                disabled={isGeneratingAi}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#E8F8EF] hover:bg-[#D5F3E3] text-[#00A859] text-xs font-bold transition-colors cursor-pointer disabled:opacity-60"
              >
                {isGeneratingAi ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Writing...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Write with AI</span>
                  </>
                )}
              </button>
            </div>

            <div className="mb-2.5 p-2.5 rounded-2xl border border-neutral-200 bg-white space-y-2">
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: "convincing", label: "Convincing" },
                    { id: "luxury", label: "Luxury" },
                    { id: "streetwear", label: "Streetwear" },
                    { id: "bullets", label: "Bullets" },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setAiTone(t.id)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold border cursor-pointer transition-colors ${
                      aiTone === t.id
                        ? "bg-neutral-950 text-white border-neutral-950"
                        : "bg-neutral-50 text-neutral-600 border-neutral-200"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={aiHint}
                onChange={(e) => setAiHint(e.target.value)}
                placeholder="Optional AI hint (e.g. heavyweight cotton, true to size)"
                className="w-full h-9 px-3 rounded-xl border border-neutral-200 bg-neutral-50 text-xs text-neutral-900 placeholder:text-neutral-400 outline-none focus:border-neutral-400"
              />
              {aiError && <p className="text-[11px] font-semibold text-red-600">{aiError}</p>}
            </div>
            <div className="rounded-2xl border border-neutral-200 bg-white overflow-hidden shadow-xs focus-within:border-neutral-400 transition-all">
              {/* Mini Toolbar */}
              <div className="flex items-center gap-1.5 px-3 py-2 border-b border-neutral-100 bg-[#FAFAFA]">
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => applyFormat("bold")}
                  className={`p-1.5 rounded-lg transition-colors font-bold text-sm cursor-pointer ${
                    activeFormats.bold
                      ? "bg-neutral-900 text-white"
                      : "text-neutral-700 hover:bg-neutral-200"
                  }`}
                  title="Bold"
                  aria-label="Bold"
                >
                  <Bold className="w-4 h-4 stroke-[2.5]" />
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => applyFormat("italic")}
                  className={`p-1.5 rounded-lg transition-colors text-sm cursor-pointer ${
                    activeFormats.italic
                      ? "bg-neutral-900 text-white"
                      : "text-neutral-700 hover:bg-neutral-200"
                  }`}
                  title="Italic"
                  aria-label="Italic"
                >
                  <Italic className="w-4 h-4 stroke-[2.5]" />
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => applyFormat("list")}
                  className={`p-1.5 rounded-lg transition-colors text-sm cursor-pointer ${
                    activeFormats.list
                      ? "bg-neutral-900 text-white"
                      : "text-neutral-700 hover:bg-neutral-200"
                  }`}
                  title="Bullet list"
                  aria-label="Bullet list"
                >
                  <List className="w-4 h-4 stroke-[2.5]" />
                </button>
              </div>

              {/* WYSIWYG Rich Text Editor */}
              <div className="relative">
                {!data.description.trim() && (
                  <span className="pointer-events-none absolute left-4 top-3 text-[15px] text-neutral-400">
                    Describe this product to your customers...
                  </span>
                )}
                <div
                  id="optional-desc-textarea"
                  ref={editorRef}
                  contentEditable
                  suppressContentEditableWarning
                  role="textbox"
                  aria-multiline="true"
                  aria-label="Product description"
                  onInput={syncEditorToParent}
                  onKeyUp={syncToolbarState}
                  onMouseUp={syncToolbarState}
                  onPaste={handlePaste}
                  className="w-full min-h-[120px] px-4 py-3 text-[15px] leading-relaxed text-neutral-900 outline-none [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:my-1 [&_p]:mb-1.5"
                />
              </div>
            </div>
          </div>

          {/* ============================================================== */}
          {/* COST PRICE */}
          {/* ============================================================== */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-bold text-neutral-900">
                Cost price
              </label>
              <span className="text-xs text-neutral-400 font-normal">Optional</span>
            </div>

            <div className="relative flex items-center">
              <span className="absolute left-4 text-base font-semibold text-neutral-900 pointer-events-none">
                ₦
              </span>
              <input
                type="text"
                inputMode="decimal"
                value={data.costPriceNaira}
                onChange={(e) => {
                  const val = e.target.value.replace(/[^0-9.]/g, "");
                  onChange({ costPriceNaira: val });
                }}
                placeholder="0"
                className="w-full h-[52px] pl-9 pr-11 rounded-2xl border border-neutral-200 bg-white text-[15px] font-semibold text-neutral-900 placeholder:text-neutral-300 outline-none focus:border-neutral-400 shadow-xs transition-all"
              />
              <Lock className="w-4 h-4 text-neutral-700 absolute right-4 pointer-events-none" />
            </div>

            <p className="text-[13px] text-neutral-500 font-normal mt-1.5 leading-snug">
              Private to you. Used to calculate profit; never shown to customers.
            </p>

            {/* Informational Callout */}
            <div className="mt-3 rounded-2xl bg-[#ECFDF5] border border-[#A7F3D0] p-3.5 flex items-start gap-2.5">
              <div className="w-5 h-5 rounded-full bg-[#00A859] text-white flex items-center justify-center flex-shrink-0 mt-0.5">
                <Info className="w-3.5 h-3.5 stroke-[2.5]" />
              </div>
              <p className="text-[13px] text-[#065F46] leading-snug">
                No cost entered? Cost stays Unknown and profit is unavailable — we never assume{" "}
                <span className="font-bold text-[#064E3B]">₦0</span>.
              </p>
            </div>
          </div>

          {/* ============================================================== */}
          {/* CATEGORY */}
          {/* ============================================================== */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-bold text-neutral-900">
                Category
              </label>
              <span className="text-xs text-neutral-400 font-normal">Optional</span>
            </div>

            <div className="space-y-2.5">
              <div className="relative">
                <input
                  type="text"
                  value={data.category}
                  onChange={(e) => onChange({ category: e.target.value })}
                  placeholder="Type your own category (e.g. 2-Piece Sets, Wigs, Skincare)"
                  maxLength={50}
                  className="w-full h-[52px] px-4 pr-16 rounded-2xl border border-neutral-200 bg-white text-[15px] font-medium text-neutral-900 placeholder:text-neutral-400 outline-none focus:border-neutral-400 shadow-xs transition-all"
                />
                {data.category && (
                  <button
                    type="button"
                    onClick={() => onChange({ category: "" })}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-neutral-400 hover:text-neutral-700 cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>

              {vendorCategories.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {vendorCategories.map((cat) => {
                    const active = data.category.trim().toLowerCase() === cat.toLowerCase();
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => onChange({ category: active ? "" : cat })}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer ${
                          active
                            ? "bg-[#00A859] border-[#00A859] text-white"
                            : "bg-neutral-50 border-neutral-200 text-neutral-600 hover:border-neutral-300"
                        }`}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <p className="text-[13px] text-neutral-500 font-normal mt-1.5">
              Create your own category for your storefront (optional). Only categories you create appear to buyers.
            </p>
          </div>

          {/* ============================================================== */}
          {/* SKU */}
          {/* ============================================================== */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-bold text-neutral-900">
                SKU
              </label>
              <span className="text-xs text-neutral-400 font-normal">Optional</span>
            </div>

            <input
              type="text"
              value={data.sku}
              onChange={(e) => onChange({ sku: e.target.value.toUpperCase() })}
              placeholder="e.g. SKU-001"
              className="w-full h-[52px] px-4 rounded-2xl border border-neutral-200 bg-white text-[15px] font-medium text-neutral-900 placeholder:text-neutral-300 outline-none focus:border-neutral-400 shadow-xs transition-all"
            />

            <p className="text-[13px] text-neutral-500 font-normal mt-1.5">
              Use your own stock code to find products quickly.
            </p>
          </div>

          {/* ============================================================== */}
          {/* LOW-STOCK THRESHOLD */}
          {/* ============================================================== */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-bold text-neutral-900">
                Low-stock threshold
              </label>
              <span className="text-xs text-neutral-400 font-normal">Optional</span>
            </div>

            <input
              type="number"
              min="0"
              value={data.lowStockThreshold}
              onChange={(e) => onChange({ lowStockThreshold: e.target.value })}
              placeholder="0"
              className="w-full h-[52px] px-4 rounded-2xl border border-neutral-200 bg-white text-[15px] font-medium text-neutral-900 placeholder:text-neutral-300 outline-none focus:border-neutral-400 shadow-xs transition-all"
            />

            <p className="text-[13px] text-neutral-500 font-normal mt-1.5">
              At {data.lowStockThreshold || "5"} or fewer available, customers see “Only X left”.
            </p>
          </div>

          {/* ============================================================== */}
          {/* EXTRAS */}
          {/* ============================================================== */}
          <div className="border-t border-neutral-100 pt-5">
            <button
              type="button"
              onClick={onOpenExtras}
              className="w-full flex items-center justify-between py-2 text-left group cursor-pointer"
            >
              <div>
                <p className="text-[15px] font-bold text-neutral-900">Extras</p>
                <p className="text-[13px] text-neutral-500">Extra images & variant options</p>
              </div>
              <ChevronRight className="w-5 h-5 text-[#00A859] transition-transform group-hover:translate-x-0.5" />
            </button>

            <p className="text-[13px] text-neutral-500 font-normal mt-3 leading-snug">
              Sale pricing is managed in Discounts, not as a second selling price here.
            </p>
          </div>
        </div>

        {/* ============================================================== */}
        {/* BOTTOM ACTION BUTTON */}
        {/* ============================================================== */}
        <div className="mt-8 mb-6">
          <button
            type="button"
            onClick={onBack}
            className="w-full h-[52px] rounded-2xl bg-[#00A859] hover:bg-[#00964E] text-white font-bold text-[15px] flex items-center justify-center transition-all cursor-pointer shadow-sm active:scale-[0.99]"
          >
            Done · back to product
          </button>
        </div>
      </div>
    </div>
  );
}
