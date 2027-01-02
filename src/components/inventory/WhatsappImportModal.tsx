"use client";

import React, { useRef, useState } from "react";
import {
  Camera,
  Check,
  Loader2,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { compressImageFileToDataUrl } from "@/lib/imageCompress";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";

interface WhatsappImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

interface EditableVariation {
  id: string;
  color: string;
  size: string;
  priceNaira: string;
  stockOnHand: string;
  imageUrl: string | null;
}

interface EditableImportProduct {
  id: string;
  name: string;
  priceNaira: string;
  stockOnHand: string;
  photoUrl: string | null;
  variations: EditableVariation[];
}

const AI_SAMPLE =
  "Add 300 GSM oversized tees in Black (M, 3XL) and White (L) — M & L at ₦15,000, 3XL at ₦18,000 (10 pcs each). Also Luxury Baggy Jeans at ₦32,000 (8 pcs).";

const WA_SAMPLE = `[12/1/26, 5:01:51 PM] Store: SPIDER CROCS
PRICE: ₦ 40,000
SIZE: 40 - 45
[12/21/26, 10:48:20 AM] Store: Diesel Trendy Shirt 23k`;

export function WhatsappImportModal({
  isOpen,
  onClose,
  onSuccess,
}: WhatsappImportModalProps) {
  const txtFileRef = useRef<HTMLInputElement>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const photoTargetRef = useRef<{ productId: string; varId: string | null } | null>(
    null
  );

  const [mode, setMode] = useState<"ai" | "whatsapp">("ai");
  const [rawText, setRawText] = useState("");
  const [items, setItems] = useState<EditableImportProduct[]>([]);
  const [isExtracting, setIsExtracting] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [usedAiBadge, setUsedAiBadge] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [importedCount, setImportedCount] = useState<number | null>(null);

  if (!isOpen) return null;

  const handleExtract = async (overrideText?: string) => {
    const input = (overrideText ?? rawText).trim();
    if (!input) {
      setError(
        mode === "ai"
          ? "Describe the products you want to add first."
          : "Paste a WhatsApp chat or upload a .txt export first."
      );
      return;
    }

    setIsExtracting(true);
    setError(null);
    try {
      const res = await fetch("/api/products/ai-parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: input, mode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not extract products.");
        return;
      }

      const mapped: EditableImportProduct[] = (data.products || []).map(
        (p: any, idx: number) => ({
          id: `prod-${Date.now()}-${idx}`,
          name: String(p.name || ""),
          priceNaira: String(p.priceNaira || ""),
          stockOnHand: String(p.stockOnHand ?? 10),
          photoUrl: null,
          variations: Array.isArray(p.variations)
            ? p.variations.map((v: any, vIdx: number) => ({
                id: `var-${Date.now()}-${idx}-${vIdx}`,
                color: String(v.color || ""),
                size: String(v.size || ""),
                priceNaira: String(v.priceNaira || p.priceNaira || ""),
                stockOnHand: String(v.stockOnHand ?? 10),
                imageUrl: null,
              }))
            : [],
        })
      );

      setItems(mapped);
      setUsedAiBadge(Boolean(data.usedAi));
      if (mapped.length === 0) {
        setError("No products found in that text. Try including product names and prices.");
      }
    } catch {
      setError("Network error while extracting products.");
    } finally {
      setIsExtracting(false);
    }
  };

  const updateProduct = (
    productId: string,
    patch: Partial<EditableImportProduct>
  ) => {
    setItems((prev) =>
      prev.map((p) => (p.id === productId ? { ...p, ...patch } : p))
    );
  };

  const removeProduct = (productId: string) => {
    setItems((prev) => prev.filter((p) => p.id !== productId));
  };

  const addVariation = (productId: string) => {
    setItems((prev) =>
      prev.map((p) => {
        if (p.id !== productId) return p;
        return {
          ...p,
          variations: [
            ...p.variations,
            {
              id: `var-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              color: "",
              size: "",
              priceNaira: p.priceNaira || "",
              stockOnHand: "10",
              imageUrl: null,
            },
          ],
        };
      })
    );
  };

  const updateVariation = (
    productId: string,
    varId: string,
    patch: Partial<EditableVariation>
  ) => {
    setItems((prev) =>
      prev.map((p) =>
        p.id === productId
          ? {
              ...p,
              variations: p.variations.map((v) =>
                v.id === varId ? { ...v, ...patch } : v
              ),
            }
          : p
      )
    );
  };

  const removeVariation = (productId: string, varId: string) => {
    setItems((prev) =>
      prev.map((p) =>
        p.id === productId
          ? { ...p, variations: p.variations.filter((v) => v.id !== varId) }
          : p
      )
    );
  };

  const triggerPhotoPick = (productId: string, varId: string | null) => {
    photoTargetRef.current = { productId, varId };
    photoInputRef.current?.click();
  };

  const handlePhotoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const target = photoTargetRef.current;
    e.target.value = "";
    if (!file || !target) return;

    try {
      const compressed = await compressImageFileToDataUrl(file, {
        maxWidth: 1000,
        maxHeight: 1000,
        quality: 0.8,
      });
      if (target.varId) {
        updateVariation(target.productId, target.varId, { imageUrl: compressed });
      } else {
        updateProduct(target.productId, { photoUrl: compressed });
      }
    } catch {
      setError("Could not process that image. Use JPG, PNG, or WebP.");
    }
  };

  const handleImport = async () => {
    if (items.length === 0) {
      setError("Extract or add at least one product first.");
      return;
    }

    setIsSubmitting(true);
    setError(null);
    try {
      const payload = items.map((p) => {
        // Fallback: if no main photo is set, use the first variation photo
        const fallbackMain =
          p.photoUrl || p.variations.find((v) => v.imageUrl)?.imageUrl || null;
        return {
          name: p.name.trim(),
          priceNaira: Number(p.priceNaira || 0),
          stockOnHand: Number(p.stockOnHand || 0),
          photoUrl: fallbackMain,
          variants: p.variations.map((v) => ({
            color: v.color.trim(),
            size: v.size.trim(),
            priceNaira: Number(v.priceNaira || p.priceNaira || 0),
            stockOnHand: Number(v.stockOnHand || 0),
            imageUrl: v.imageUrl || p.photoUrl || null,
          })),
        };
      });

      const res = await fetch("/api/products/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ products: payload }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.error || "Failed to import products.");
        return;
      }

      setImportedCount(data.importedCount ?? items.length);
      onSuccess();
    } catch {
      setError("Network error importing products. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    setRawText("");
    setItems([]);
    setError(null);
    setImportedCount(null);
    setUsedAiBadge(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-xs p-0 sm:p-4">
      <div className="w-full max-w-lg bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#E6F7EF] text-[#00A859] flex items-center justify-center">
              {mode === "ai" ? (
                <Sparkles className="w-4 h-4" />
              ) : (
                <WhatsAppIcon className="w-4 h-4" />
              )}
            </div>
            <div>
              <h2 className="text-[15px] font-bold text-neutral-900">
                Smart Product Importer
              </h2>
              <p className="text-[11px] text-neutral-500">
                Each variation gets its own box, price, qty &amp; photo
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="w-8 h-8 rounded-full bg-neutral-100 flex items-center justify-center text-neutral-500 hover:text-neutral-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Hidden file inputs */}
        <input
          ref={txtFileRef}
          type="file"
          accept=".txt,text/plain"
          className="hidden"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            const text = await file.text();
            setRawText(text);
            handleExtract(text);
          }}
        />
        <input
          ref={photoInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={handlePhotoFile}
        />

        <div className="p-5 overflow-y-auto space-y-4">
          {importedCount !== null ? (
            <div className="py-8 text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-[#E6F7EF] text-[#00A859] flex items-center justify-center mx-auto">
                <Check className="w-6 h-6 stroke-[3]" />
              </div>
              <h3 className="text-[17px] font-bold text-neutral-900">
                {importedCount} {importedCount === 1 ? "product" : "products"} added!
              </h3>
              <p className="text-xs text-neutral-500">
                All prices, stock counts, variations, and photos are live in your inventory.
              </p>
              <button
                type="button"
                onClick={handleClose}
                className="w-full h-11 rounded-2xl bg-[#00A859] text-white text-sm font-bold cursor-pointer"
              >
                Done
              </button>
            </div>
          ) : (
            <>
              {/* Mode Switch */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMode("ai");
                    setError(null);
                  }}
                  className={`h-10 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    mode === "ai"
                      ? "bg-neutral-950 text-white border-neutral-950"
                      : "bg-[#FAF9F6] text-neutral-600 border-neutral-200"
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>AI Import</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode("whatsapp");
                    setError(null);
                  }}
                  className={`h-10 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    mode === "whatsapp"
                      ? "bg-neutral-950 text-white border-neutral-950"
                      : "bg-[#FAF9F6] text-neutral-600 border-neutral-200"
                  }`}
                >
                  <WhatsAppIcon className="w-3.5 h-3.5" />
                  <span>WhatsApp</span>
                </button>
              </div>

              {/* Input Card */}
              <div className="rounded-2xl border border-neutral-200 bg-[#FAF9F6] p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-bold text-neutral-800">
                    {mode === "ai"
                      ? "Tell AI what you want to add"
                      : "Paste chat or upload _chat.txt"}
                  </label>
                  <div className="flex items-center gap-2.5">
                    {mode === "whatsapp" && (
                      <button
                        type="button"
                        onClick={() => txtFileRef.current?.click()}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-neutral-300 text-[11px] font-bold text-neutral-900 hover:bg-neutral-50 cursor-pointer"
                      >
                        <Upload className="w-3 h-3" />
                        <span>Upload .txt</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setRawText(mode === "ai" ? AI_SAMPLE : WA_SAMPLE)
                      }
                      className="text-[11px] font-bold text-[#00A859] hover:underline cursor-pointer"
                    >
                      Try sample
                    </button>
                  </div>
                </div>

                <textarea
                  rows={3}
                  value={rawText}
                  onChange={(e) => setRawText(e.target.value)}
                  placeholder={
                    mode === "ai"
                      ? "e.g. Add 300 GSM oversized tees in Black (M, 3XL) at ₦15,000, 3XL is ₦18,000 (10 pcs each)..."
                      : "Paste WhatsApp price list or upload _chat.txt..."
                  }
                  className="w-full rounded-xl border border-neutral-200 bg-white p-2.5 text-xs text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:border-[#00A859]"
                />

                <button
                  type="button"
                  disabled={isExtracting || !rawText.trim()}
                  onClick={() => handleExtract()}
                  className="w-full h-10 rounded-xl bg-[#00A859] hover:bg-[#00964E] disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {isExtracting ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Extracting products...</span>
                    </>
                  ) : mode === "ai" ? (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Extract Products with AI</span>
                    </>
                  ) : (
                    <>
                      <WhatsAppIcon className="w-3.5 h-3.5" />
                      <span>Parse WhatsApp Chat</span>
                    </>
                  )}
                </button>
              </div>

              {error && (
                <p className="text-xs font-semibold text-red-600">{error}</p>
              )}

              {/* Review List with Per-Variation Photo, Colour, Size, Price, Qty */}
              {items.length > 0 && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-neutral-700">
                      Ready to import ({items.length})
                    </span>
                    <span className="text-[11px] font-semibold text-[#008751]">
                      {usedAiBadge ? "✨ AI parsed · " : ""}Tap 📷 to attach photos
                    </span>
                  </div>

                  <div className="space-y-3">
                    {items.map((item) => {
                      const hasVars = item.variations.length > 0;
                      return (
                        <div
                          key={item.id}
                          className="rounded-2xl border border-neutral-200 bg-white p-3 space-y-2.5"
                        >
                          {/* Top Row: Main Photo + Name (+ Price/Qty if no variations) */}
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => triggerPhotoPick(item.id, null)}
                              className={`w-10 h-10 rounded-xl border flex flex-col items-center justify-center shrink-0 overflow-hidden cursor-pointer ${
                                item.photoUrl
                                  ? "border-[#00A859] bg-emerald-50"
                                  : "border-dashed border-neutral-300 bg-neutral-50 text-neutral-500"
                              }`}
                              title="Main product photo"
                            >
                              {item.photoUrl ? (
                                <img
                                  src={item.photoUrl}
                                  alt=""
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <>
                                  <Camera className="w-3.5 h-3.5" />
                                  <span className="text-[8px] font-bold">Main</span>
                                </>
                              )}
                            </button>

                            <div className="flex-1 min-w-0">
                              <input
                                type="text"
                                value={item.name}
                                onChange={(e) =>
                                  updateProduct(item.id, { name: e.target.value })
                                }
                                placeholder="Product name"
                                className="w-full h-8 px-2.5 rounded-lg border border-neutral-200 text-xs font-bold text-neutral-950 outline-none focus:border-[#00A859]"
                              />
                            </div>

                            {!hasVars && (
                              <>
                                <div className="relative w-22 shrink-0">
                                  <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[10px] font-bold text-neutral-400">
                                    ₦
                                  </span>
                                  <input
                                    type="number"
                                    value={item.priceNaira}
                                    onChange={(e) =>
                                      updateProduct(item.id, {
                                        priceNaira: e.target.value,
                                      })
                                    }
                                    className="w-full h-8 pl-5 pr-1.5 rounded-lg border border-neutral-200 text-xs font-bold tabular-nums outline-none focus:border-[#00A859]"
                                  />
                                </div>
                                <div className="relative w-14 shrink-0">
                                  <input
                                    type="number"
                                    value={item.stockOnHand}
                                    onChange={(e) =>
                                      updateProduct(item.id, {
                                        stockOnHand: e.target.value,
                                      })
                                    }
                                    className="w-full h-8 px-1.5 rounded-lg border border-neutral-200 text-xs font-bold text-center tabular-nums outline-none focus:border-[#00A859]"
                                  />
                                </div>
                              </>
                            )}

                            <button
                              type="button"
                              onClick={() => addVariation(item.id)}
                              className="text-[11px] font-bold text-[#00A859] hover:underline shrink-0 cursor-pointer px-1"
                            >
                              + Var
                            </button>

                            <button
                              type="button"
                              onClick={() => removeProduct(item.id)}
                              className="p-1 text-neutral-400 hover:text-red-500 cursor-pointer shrink-0"
                              title="Remove product"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          {/* Individual Variation Boxes */}
                          {hasVars && (
                            <div className="pt-2 border-t border-dashed border-neutral-200 space-y-1.5">
                              <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                                Variations ({item.variations.length}) — Photo · Colour · Size · Price · Qty
                              </p>
                              {item.variations.map((v) => (
                                <div
                                  key={v.id}
                                  className="rounded-xl border border-neutral-200 bg-[#FAF9F6] p-2 space-y-1.5 sm:space-y-0 sm:flex sm:items-center sm:gap-1.5"
                                >
                                  <div className="flex items-center gap-1.5 flex-1 min-w-0">
                                    <button
                                      type="button"
                                      onClick={() => triggerPhotoPick(item.id, v.id)}
                                      className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 overflow-hidden cursor-pointer ${
                                        v.imageUrl
                                          ? "border-[#00A859] bg-emerald-50"
                                          : "border-dashed border-neutral-300 bg-white text-neutral-500"
                                      }`}
                                      title="Upload variation photo"
                                    >
                                      {v.imageUrl ? (
                                        <img
                                          src={v.imageUrl}
                                          alt=""
                                          className="w-full h-full object-cover"
                                        />
                                      ) : (
                                        <Camera className="w-3.5 h-3.5" />
                                      )}
                                    </button>
                                    <input
                                      type="text"
                                      value={v.color}
                                      onChange={(e) =>
                                        updateVariation(item.id, v.id, {
                                          color: e.target.value,
                                        })
                                      }
                                      placeholder="Colour"
                                      className="flex-1 min-w-0 h-8 px-2 rounded-lg border border-neutral-200 bg-white text-xs font-semibold outline-none focus:border-[#00A859]"
                                    />
                                    <input
                                      type="text"
                                      value={v.size}
                                      onChange={(e) =>
                                        updateVariation(item.id, v.id, {
                                          size: e.target.value,
                                        })
                                      }
                                      placeholder="Size"
                                      className="w-16 h-8 px-2 rounded-lg border border-neutral-200 bg-white text-xs font-semibold outline-none focus:border-[#00A859]"
                                    />
                                  </div>

                                  <div className="flex items-center gap-1.5">
                                    <div className="relative flex-1 sm:w-22">
                                      <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[10px] font-bold text-neutral-400">
                                        ₦
                                      </span>
                                      <input
                                        type="number"
                                        value={v.priceNaira}
                                        onChange={(e) =>
                                          updateVariation(item.id, v.id, {
                                            priceNaira: e.target.value,
                                          })
                                        }
                                        placeholder="Price"
                                        className="w-full h-8 pl-5 pr-1.5 rounded-lg border border-neutral-200 bg-white text-xs font-bold tabular-nums outline-none focus:border-[#00A859]"
                                      />
                                    </div>
                                    <div className="relative w-16">
                                      <input
                                        type="number"
                                        value={v.stockOnHand}
                                        onChange={(e) =>
                                          updateVariation(item.id, v.id, {
                                            stockOnHand: e.target.value,
                                          })
                                        }
                                        placeholder="Qty"
                                        className="w-full h-8 px-1.5 rounded-lg border border-neutral-200 bg-white text-xs font-bold text-center tabular-nums outline-none focus:border-[#00A859]"
                                      />
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => removeVariation(item.id, v.id)}
                                      className="p-1 text-neutral-400 hover:text-red-500 cursor-pointer shrink-0"
                                      title="Remove variation"
                                    >
                                      <X className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <button
                type="button"
                disabled={isSubmitting || items.length === 0}
                onClick={handleImport}
                className="w-full h-12 rounded-2xl bg-neutral-950 hover:bg-neutral-800 disabled:opacity-50 text-white text-sm font-bold cursor-pointer"
              >
                {isSubmitting
                  ? "Importing to inventory..."
                  : `Import ${items.length} ${
                      items.length === 1 ? "product" : "products"
                    } to Inventory`}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
