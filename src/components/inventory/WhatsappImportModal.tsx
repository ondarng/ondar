"use client";

import React, { useMemo, useState } from "react";
import { Check, MessageCircle, Trash2, X } from "lucide-react";
import { parseWhatsappProductList, type ParsedWhatsappProduct } from "@/lib/whatsappImport";

interface WhatsappImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

const SAMPLE_TEXT = `Canvas Tote Bag - ₦12,500 (5)
Leather Slides - ₦18,000
Ankara Wrap Dress — N25,000 x 3`;

export function WhatsappImportModal({
  isOpen,
  onClose,
  onSuccess,
}: WhatsappImportModalProps) {
  const [rawText, setRawText] = useState("");
  const [editedItems, setEditedItems] = useState<ParsedWhatsappProduct[] | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [importedCount, setImportedCount] = useState<number | null>(null);

  const parsedItems = useMemo(() => {
    if (editedItems !== null) return editedItems;
    return parseWhatsappProductList(rawText);
  }, [rawText, editedItems]);

  if (!isOpen) return null;

  const handleTextChange = (val: string) => {
    setRawText(val);
    setEditedItems(null);
    setError(null);
  };

  const updateItem = (idx: number, patch: Partial<ParsedWhatsappProduct>) => {
    const base = [...parsedItems];
    base[idx] = { ...base[idx], ...patch };
    setEditedItems(base);
  };

  const removeItem = (idx: number) => {
    const base = parsedItems.filter((_, i) => i !== idx);
    setEditedItems(base);
  };

  const handleImport = async () => {
    if (parsedItems.length === 0) {
      setError("Paste at least one product with a price (e.g. Tote Bag - ₦12,500).");
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/products/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          products: parsedItems.map((p) => ({
            name: p.name,
            priceNaira: p.priceNaira,
            stockOnHand: p.stockOnHand,
            status: "ACTIVE",
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.error || "Failed to import products.");
        return;
      }

      setImportedCount(data.createdCount ?? parsedItems.length);
      onSuccess();
    } catch {
      setError("Network error importing products. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    setRawText("");
    setEditedItems(null);
    setError(null);
    setImportedCount(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-xs p-0 sm:p-4">
      <div className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-100">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-[#E6F7EF] text-[#00A859] flex items-center justify-center">
              <MessageCircle className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-[15px] font-bold text-neutral-900">Import from WhatsApp</h2>
              <p className="text-[11px] text-neutral-500">Paste your price list or broadcast text</p>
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

        <div className="p-5 overflow-y-auto space-y-4">
          {importedCount !== null ? (
            <div className="py-6 text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-[#E6F7EF] text-[#00A859] flex items-center justify-center mx-auto">
                <Check className="w-6 h-6 stroke-[3]" />
              </div>
              <h3 className="text-[17px] font-bold text-neutral-900">
                {importedCount} {importedCount === 1 ? "product" : "products"} added!
              </h3>
              <p className="text-xs text-neutral-500">
                You can add photos to them anytime from your Products tab.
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
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold text-neutral-700">
                    Paste WhatsApp product list
                  </label>
                  <button
                    type="button"
                    onClick={() => handleTextChange(SAMPLE_TEXT)}
                    className="text-[11px] font-semibold text-[#00A859] hover:underline cursor-pointer"
                  >
                    Try sample
                  </button>
                </div>
                <textarea
                  rows={4}
                  value={rawText}
                  onChange={(e) => handleTextChange(e.target.value)}
                  placeholder={"Canvas Tote Bag - ₦12,500 (5)\nLeather Slides - 18000\nAnkara Dress - N25,000"}
                  className="w-full rounded-2xl border border-neutral-200 p-3 text-xs text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:border-[#00A859]"
                />
              </div>

              {parsedItems.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-bold text-neutral-700">
                    Preview ({parsedItems.length} detected)
                  </p>
                  <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                    {parsedItems.map((item, idx) => (
                      <div
                        key={idx}
                        className="p-2.5 rounded-xl bg-neutral-50 border border-neutral-200/80 flex items-center gap-2"
                      >
                        <input
                          type="text"
                          value={item.name}
                          onChange={(e) => updateItem(idx, { name: e.target.value })}
                          className="flex-1 min-w-0 bg-white border border-neutral-200 rounded-lg px-2 py-1 text-xs font-semibold text-neutral-900"
                          aria-label="Product name"
                        />
                        <input
                          type="number"
                          value={item.priceNaira}
                          onChange={(e) =>
                            updateItem(idx, { priceNaira: Math.max(0, Number(e.target.value) || 0) })
                          }
                          className="w-20 bg-white border border-neutral-200 rounded-lg px-2 py-1 text-xs font-bold text-neutral-900"
                          aria-label="Price in Naira"
                        />
                        <input
                          type="number"
                          value={item.stockOnHand}
                          onChange={(e) =>
                            updateItem(idx, { stockOnHand: Math.max(0, Number(e.target.value) || 0) })
                          }
                          className="w-14 bg-white border border-neutral-200 rounded-lg px-2 py-1 text-xs text-neutral-700"
                          aria-label="Stock"
                        />
                        <button
                          type="button"
                          onClick={() => removeItem(idx)}
                          className="p-1 text-neutral-400 hover:text-red-500 cursor-pointer"
                          aria-label="Remove item"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {error && (
                <p className="text-xs font-semibold text-red-600">{error}</p>
              )}

              <button
                type="button"
                disabled={isSubmitting || parsedItems.length === 0}
                onClick={handleImport}
                className="w-full h-12 rounded-2xl bg-[#00A859] hover:bg-[#00924c] disabled:opacity-50 text-white text-sm font-bold cursor-pointer transition-colors"
              >
                {isSubmitting
                  ? "Importing..."
                  : `Import ${parsedItems.length || ""} ${parsedItems.length === 1 ? "product" : "products"}`}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
