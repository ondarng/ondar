"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Clock, Check } from "lucide-react";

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

function StorefrontPromoBannerInner({
  storeSlug,
  announcementText,
  inlineInShell = false,
}: {
  storeSlug: string;
  announcementText?: string | null;
  inlineInShell?: boolean;
}) {
  const searchParams = useSearchParams();
  const [promo, setPromo] = useState<ActivePromo | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [savedCodeToast, setSavedCodeToast] = useState(false);

  const cleanSlug = (storeSlug || "").toLowerCase().trim();

  // Capture ?promo=CODE from URL and persist in sessionStorage for checkout auto-apply
  useEffect(() => {
    const urlPromo = searchParams.get("promo");
    if (urlPromo && urlPromo.trim()) {
      const upper = urlPromo.trim().toUpperCase();
      try {
        sessionStorage.setItem(`ondar_promo_${cleanSlug}`, upper);
        window.dispatchEvent(new CustomEvent("ondar-promo-saved", { detail: upper }));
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

  const cleanAnnouncement = announcementText?.trim() || "";
  const expiresMs = promo?.expiresAt ? new Date(promo.expiresAt).getTime() : null;
  const hasActivePromo = Boolean(promo && (expiresMs === null || expiresMs > nowMs));

  if (!cleanAnnouncement && !hasActivePromo) return null;

  const headline = promo
    ? promo.bannerText ||
      (promo.isAutomatic
        ? `${promo.label} applied automatically at checkout`
        : `Use code ${promo.code} for ${promo.label}`)
    : "";

  const handleSaveCode = () => {
    if (!promo) return;
    try {
      sessionStorage.setItem(`ondar_promo_${cleanSlug}`, promo.code);
      window.dispatchEvent(new CustomEvent("ondar-promo-saved", { detail: promo.code }));
      setSavedCodeToast(true);
      setTimeout(() => setSavedCodeToast(false), 2000);
    } catch {
      // Ignore
    }
  };

  return (
    <div className={inlineInShell ? "w-full" : "sticky top-0 z-40"}>
      {cleanAnnouncement && (
        <div className="bg-[#0B6B4B] text-[#EFFFF6] py-2 text-[11.5px] font-bold tracking-[0.02em] overflow-hidden whitespace-nowrap">
          <div className="animate-ondar-marquee px-4">
            {cleanAnnouncement}
          </div>
        </div>
      )}

      {hasActivePromo && promo && (
        <div className="bg-[#14110F] text-white px-4 py-2.5 text-xs border-b border-[#2B2622]">
          <div className="max-w-[440px] mx-auto flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="font-semibold truncate">{headline}</span>
              {promo.appliesToCategory && (
                <span className="text-[10px] text-white/70 hidden sm:inline">
                  ({promo.appliesToCategory})
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0 ml-auto">
              {promo.showTimer && expiresMs !== null && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#E9B44C]/20 text-[#FFE3A1] font-mono text-[11px] font-bold">
                  <Clock className="w-3 h-3" />
                  {formatCountdown(expiresMs - nowMs)}
                </span>
              )}

              {!promo.isAutomatic && (
                <button
                  type="button"
                  onClick={handleSaveCode}
                  className="px-2.5 py-1 rounded-full bg-[#E9B44C] hover:brightness-105 text-[#14110F] font-extrabold text-[10.5px] inline-flex items-center gap-1 cursor-pointer transition-all"
                >
                  {savedCodeToast ? (
                    <>
                      <Check className="w-3 h-3" />
                      <span>Applied</span>
                    </>
                  ) : (
                    <span>Apply {promo.code}</span>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function StorefrontPromoBanner({
  storeSlug,
  announcementText,
  inlineInShell = false,
}: {
  storeSlug: string;
  announcementText?: string | null;
  inlineInShell?: boolean;
}) {
  return (
    <Suspense fallback={null}>
      <StorefrontPromoBannerInner
        storeSlug={storeSlug}
        announcementText={announcementText}
        inlineInShell={inlineInShell}
      />
    </Suspense>
  );
}
