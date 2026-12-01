"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Clock, Sparkles, Check } from "lucide-react";

interface ActivePromo {
  code: string;
  type: "PERCENT" | "FIXED_KOBO" | "FREE_SHIPPING";
  value: number;
  label: string;
  isAutomatic: boolean;
  showTimer: boolean;
  expiresAt: string | null;
  bannerText: string | null;
  minOrderKobo: string | null;
  appliesToCategory: string | null;
}

function formatCountdown(msRemaining: number): string {
  if (msRemaining <= 0) return "00:00:00";
  const totalSec = Math.floor(msRemaining / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  if (days > 0) {
    return `${days}d ${pad(hours)}h ${pad(mins)}m ${pad(secs)}s`;
  }
  return `${pad(hours)}:${pad(mins)}:${pad(secs)}`;
}

function StorefrontPromoBannerInner({ storeSlug }: { storeSlug: string }) {
  const searchParams = useSearchParams();
  const [promo, setPromo] = useState<ActivePromo | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [savedCodeToast, setSavedCodeToast] = useState(false);

  const cleanSlug = (storeSlug || "").toLowerCase().trim();

  // Capture ?promo=CODE from URL and persist in sessionStorage for checkout auto-apply
  useEffect(() => {
    const urlPromo = searchParams.get("promo");
    if (urlPromo && urlPromo.trim()) {
      try {
        sessionStorage.setItem(`ondar_promo_${cleanSlug}`, urlPromo.trim().toUpperCase());
      } catch {
        // Ignore
      }
    }
  }, [searchParams, cleanSlug]);

  useEffect(() => {
    let active = true;
    fetch(`/api/promos/active?storeSlug=${encodeURIComponent(cleanSlug)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (active && json?.promo) {
          setPromo(json.promo);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [cleanSlug]);

  useEffect(() => {
    if (!promo?.showTimer || !promo?.expiresAt) return;
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [promo?.showTimer, promo?.expiresAt]);

  if (!promo) return null;

  const expiresMs = promo.expiresAt ? new Date(promo.expiresAt).getTime() : null;
  if (expiresMs !== null && expiresMs <= nowMs) return null;

  const headline =
    promo.bannerText ||
    (promo.isAutomatic
      ? `${promo.label} applied automatically at checkout`
      : `Use code ${promo.code} for ${promo.label}`);

  const handleSaveCode = () => {
    try {
      sessionStorage.setItem(`ondar_promo_${cleanSlug}`, promo.code);
      setSavedCodeToast(true);
      setTimeout(() => setSavedCodeToast(false), 2000);
    } catch {
      // Ignore
    }
  };

  return (
    <div className="sticky top-0 z-40 bg-neutral-900 text-white px-4 py-2.5 text-xs border-b border-neutral-800 shadow-xs">
      <div className="max-w-[480px] mx-auto flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Sparkles className="w-3.5 h-3.5 text-[#00A859] shrink-0" />
          <span className="font-semibold truncate">{headline}</span>
          {promo.appliesToCategory && (
            <span className="text-[10px] text-neutral-300 hidden sm:inline">
              ({promo.appliesToCategory})
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0 ml-auto">
          {promo.showTimer && expiresMs !== null && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-mono text-[11px] font-bold">
              <Clock className="w-3 h-3" />
              {formatCountdown(expiresMs - nowMs)}
            </span>
          )}

          {!promo.isAutomatic && (
            <button
              type="button"
              onClick={handleSaveCode}
              className="px-2 py-0.5 rounded-full bg-[#00A859] hover:bg-[#00964E] text-white font-bold text-[10px] inline-flex items-center gap-1 cursor-pointer transition-colors"
            >
              {savedCodeToast ? (
                <>
                  <Check className="w-3 h-3" />
                  <span>Saved</span>
                </>
              ) : (
                <span>Apply {promo.code}</span>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function StorefrontPromoBanner({ storeSlug }: { storeSlug: string }) {
  return (
    <Suspense fallback={null}>
      <StorefrontPromoBannerInner storeSlug={storeSlug} />
    </Suspense>
  );
}
