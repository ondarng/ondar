"use client";

import React, { useState } from "react";
import { AlertTriangle, Check, Copy } from "lucide-react";

export function InAppBrowserBanner() {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      if (typeof window !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(window.location.href);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      // Ignore clipboard errors in restricted WebViews
    }
  };

  return (
    <div className="mb-4 p-3.5 bg-amber-50 border border-amber-200 text-amber-950 text-xs rounded-2xl font-medium flex flex-col gap-2.5">
      <div className="flex items-start gap-2.5">
        <AlertTriangle className="w-4 h-4 text-amber-700 flex-shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          To sign in, open this page in your browser (Chrome or Safari): tap the menu, then Open in browser. Or use Email + Code below.
        </p>
      </div>
      <button
        type="button"
        onClick={handleCopy}
        className="self-start inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-amber-300 text-amber-900 font-bold text-[11px] hover:bg-amber-100/60 transition-colors cursor-pointer"
      >
        {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
        <span>{copied ? "Link copied" : "Copy link"}</span>
      </button>
    </div>
  );
}
