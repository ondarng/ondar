"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Loader2, PackageSearch } from "lucide-react";
import { resolveStorefrontAccent } from "@/lib/storefrontTheme";

interface TrackOrderClientProps {
  businessName: string;
  storeSlug: string;
  brandColor?: string | null;
}

export function TrackOrderClient({
  businessName,
  storeSlug,
  brandColor,
}: TrackOrderClientProps) {
  const router = useRouter();
  const theme = resolveStorefrontAccent(brandColor);
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = code.trim();
    if (!trimmed) {
      setError("Enter your tracking code first.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/orders/lookup?storeSlug=${encodeURIComponent(storeSlug)}&code=${encodeURIComponent(trimmed)}`
      );
      const data = await res.json();
      if (!res.ok || !data.publicToken) {
        setError(data.error || "Order not found.");
      } else {
        router.push(`/s/${storeSlug}/order/${data.publicToken}`);
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#FAF9F6] text-neutral-950 flex flex-col justify-center px-4 py-12 antialiased">
      <div className="max-w-md w-full mx-auto space-y-5">
        <Link
          href={`/s/${storeSlug}`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-600 hover:text-neutral-950"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to {businessName}</span>
        </Link>

        <div className="bg-white border border-neutral-200 rounded-2xl p-6 space-y-4 shadow-2xs">
          <div className="w-11 h-11 rounded-2xl bg-neutral-100 flex items-center justify-center text-neutral-800">
            <PackageSearch className="w-5 h-5" />
          </div>

          <div>
            <h1 className="text-lg font-extrabold tracking-tight text-neutral-950">
              Track your order
            </h1>
            <p className="text-xs text-neutral-500 mt-1">
              Enter the tracking code sent to your email or WhatsApp (e.g.{" "}
              <span className="font-mono font-bold text-neutral-700">OND-1005-7F3A</span>).
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            <input
              type="text"
              value={code}
              onChange={(e) => {
                setCode(e.target.value.toUpperCase());
                if (error) setError(null);
              }}
              placeholder="OND-1005-7F3A"
              required
              className="w-full h-12 px-3.5 rounded-xl border border-neutral-300 bg-white text-sm font-mono font-bold tracking-wider uppercase text-neutral-950 placeholder:text-neutral-400 focus:outline-none focus:border-neutral-950"
            />

            {error && <p className="text-xs text-red-600 font-semibold">{error}</p>}

            <button
              type="submit"
              disabled={loading}
              style={{ backgroundColor: theme.accentHex, color: theme.accentTextHex }}
              className="w-full h-12 rounded-xl text-sm font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{loading ? "Checking..." : "Track Order"}</span>
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
