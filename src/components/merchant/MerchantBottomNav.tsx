"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Home, Menu, Package, Settings, ShoppingBag } from "lucide-react";

type MerchantTab = "home" | "products" | "orders" | "settings" | "more";

interface MerchantBottomNavProps {
  active: MerchantTab;
  pendingBadgeCount?: number;
  onMore?: () => void;
}

let cachedAttentionCount: number | null = null;

export function resetMerchantNavBadgeCache() {
  cachedAttentionCount = null;
}

export function setMerchantNavBadgeCache(count: number) {
  cachedAttentionCount = count;
}

export function MerchantBottomNav({
  active,
  pendingBadgeCount,
  onMore,
}: MerchantBottomNavProps) {
  const [optimisticTab, setOptimisticTab] = useState<MerchantTab | null>(null);
  const [fetchedBadgeCount, setFetchedBadgeCount] = useState<number | null>(() => {
    if (active === "orders" && typeof pendingBadgeCount === "number") {
      cachedAttentionCount = pendingBadgeCount;
      return pendingBadgeCount;
    }
    return cachedAttentionCount;
  });

  // Synchronize optimistic tab with authoritative route state
  useEffect(() => {
    setOptimisticTab(null);
  }, [active]);

  // Keep shared cache immediately in sync when OrdersClient updates counts.needsAttention
  useEffect(() => {
    if (active === "orders" && typeof pendingBadgeCount === "number") {
      cachedAttentionCount = pendingBadgeCount;
      setFetchedBadgeCount(pendingBadgeCount);
    }
  }, [active, pendingBadgeCount]);

  // One source of truth: every tab shows the same live server count
  // (/api/orders/list counts.needsAttention). Module-level cache prevents
  // Next.js prefetched Router Cache props from flashing a stale badge on tab switch.
  useEffect(() => {
    let activeFetch = true;
    fetch("/api/orders/list?limit=1", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!activeFetch || !d) return;
        const count = d?.counts?.needsAttention;
        if (typeof count === "number") {
          cachedAttentionCount = count;
          setFetchedBadgeCount(count);
        }
      })
      .catch(() => {});
    return () => {
      activeFetch = false;
    };
  }, [active]);

  const badgeCount = fetchedBadgeCount ?? pendingBadgeCount ?? 0;
  const currentTab = optimisticTab || active;

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-neutral-200/80">
      <div className="w-full max-w-[430px] mx-auto flex items-center justify-between px-6 py-2.5">
        <Link
          href="/dashboard"
          prefetch={true}
          onClick={() => setOptimisticTab("home")}
          className={`flex flex-col items-center gap-1 transition-colors active:scale-95 ${
            currentTab === "home" ? "text-[#00A859]" : "text-neutral-500 hover:text-neutral-900"
          }`}
        >
          <Home className="w-5 h-5" />
          <span className={`text-[11px] ${currentTab === "home" ? "font-bold" : "font-medium"}`}>Home</span>
        </Link>

        <Link
          href="/inventory"
          prefetch={true}
          onClick={() => setOptimisticTab("products")}
          className={`flex flex-col items-center gap-1 transition-colors active:scale-95 ${
            currentTab === "products" ? "text-[#00A859]" : "text-neutral-500 hover:text-neutral-900"
          }`}
        >
          <Package className="w-5 h-5" />
          <span className={`text-[11px] ${currentTab === "products" ? "font-bold" : "font-medium"}`}>
            Products
          </span>
        </Link>

        <Link
          href="/orders"
          prefetch={true}
          onClick={() => setOptimisticTab("orders")}
          className={`flex flex-col items-center gap-1 transition-colors relative active:scale-95 ${
            currentTab === "orders" ? "text-[#00A859]" : "text-neutral-500 hover:text-neutral-900"
          }`}
        >
          <div className="relative">
            <ShoppingBag className="w-5 h-5" />
            {badgeCount > 0 && (
              <span className="absolute -top-1 -right-2 min-w-4 h-4 px-1 rounded-full bg-red-500 text-white text-[9px] font-bold flex items-center justify-center">
                {badgeCount > 99 ? "99+" : badgeCount}
              </span>
            )}
          </div>
          <span className={`text-[11px] ${currentTab === "orders" ? "font-bold" : "font-medium"}`}>
            Orders
          </span>
        </Link>

        <Link
          href="/settings/profile"
          prefetch={true}
          onClick={() => setOptimisticTab("settings")}
          className={`flex flex-col items-center gap-1 transition-colors active:scale-95 ${
            currentTab === "settings" ? "text-[#00A859]" : "text-neutral-500 hover:text-neutral-900"
          }`}
        >
          <Settings className="w-5 h-5" />
          <span className={`text-[11px] ${currentTab === "settings" ? "font-bold" : "font-medium"}`}>
            Settings
          </span>
        </Link>

        {onMore ? (
          <button
            type="button"
            onClick={() => {
              setOptimisticTab("more");
              onMore();
            }}
            className={`flex flex-col items-center gap-1 transition-colors cursor-pointer active:scale-95 ${
              currentTab === "more" ? "text-[#00A859]" : "text-neutral-500 hover:text-neutral-900"
            }`}
          >
            <Menu className="w-5 h-5" />
            <span className={`text-[11px] ${currentTab === "more" ? "font-bold" : "font-medium"}`}>More</span>
          </button>
        ) : (
          <Link
            href="/more"
            prefetch={true}
            onClick={() => setOptimisticTab("more")}
            className={`flex flex-col items-center gap-1 transition-colors cursor-pointer active:scale-95 ${
              currentTab === "more" ? "text-[#00A859]" : "text-neutral-500 hover:text-neutral-900"
            }`}
          >
            <Menu className="w-5 h-5" />
            <span className={`text-[11px] ${currentTab === "more" ? "font-bold" : "font-medium"}`}>More</span>
          </Link>
        )}
      </div>
    </nav>
  );
}
