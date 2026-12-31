"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AlertTriangle, Check, Copy, ExternalLink } from "lucide-react";
import { formatTrackingCode } from "@/lib/trackingCode";

interface TrackingCodeCalloutProps {
  storeSlug: string;
  orderNumber: number;
  publicToken: string;
  previewTemplate?: string;
}

export function TrackingCodeCallout({
  storeSlug,
  orderNumber,
  publicToken,
  previewTemplate,
}: TrackingCodeCalloutProps) {
  const [copied, setCopied] = useState(false);
  if (!publicToken) return null;

  const code = formatTrackingCode(orderNumber, publicToken);
  const trackHref = previewTemplate
    ? `/s/${storeSlug}/track?previewTemplate=${encodeURIComponent(previewTemplate)}`
    : `/s/${storeSlug}/track`;

  const handleCopy = () => {
    navigator.clipboard?.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="rounded-2xl border-2 border-amber-300 bg-amber-50/90 p-4 space-y-2.5">
      <div className="flex items-start gap-2">
        <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
        <div>
          <p className="text-xs font-extrabold uppercase tracking-wider text-amber-950">
            Save your Tracking Code
          </p>
          <p className="text-[11px] text-amber-900 leading-relaxed mt-0.5">
            Copy &amp; keep this code safe. If you entered the wrong email or close this
            page, you&apos;ll need it to look up your order.
          </p>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 rounded-xl bg-white border border-amber-200 px-3.5 py-2.5">
        <span className="font-mono text-base font-black tracking-widest text-neutral-950 select-all">
          {code}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-neutral-950 text-white text-xs font-bold cursor-pointer hover:bg-neutral-800 shrink-0"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? "Copied!" : "Copy code"}</span>
        </button>
      </div>

      <div className="flex items-center justify-between gap-2 text-[11px] text-amber-950 pt-0.5">
        <span className="font-medium">Lookup site:</span>
        <Link
          href={trackHref}
          className="inline-flex items-center gap-1 font-bold underline hover:text-neutral-950"
        >
          <span>{storeSlug}.ondar.ng/track</span>
          <ExternalLink className="w-3 h-3" />
        </Link>
      </div>
    </div>
  );
}
