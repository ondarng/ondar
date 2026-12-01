"use client";

import React, { useEffect, useState } from "react";
import { Star, ShieldCheck } from "lucide-react";

interface PublicReview {
  id: string;
  customerName: string;
  productName: string | null;
  rating: number;
  comment: string | null;
  merchantReply: string | null;
  createdAt: string;
}

export function StorefrontReviewsSection({ storeSlug }: { storeSlug: string }) {
  const [data, setData] = useState<{
    showReviews: boolean;
    storeName?: string;
    totalReviews: number;
    averageRating: number;
    reviews: PublicReview[];
  } | null>(null);

  useEffect(() => {
    let active = true;
    fetch(`/api/reviews/public?storeSlug=${encodeURIComponent(storeSlug)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (active && json) {
          setData(json);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [storeSlug]);

  if (!data || !data.showReviews || data.totalReviews === 0) {
    return null;
  }

  return (
    <section className="max-w-[480px] mx-auto px-4 py-6 border-t border-neutral-200/70">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-sm font-extrabold text-neutral-900 flex items-center gap-1.5">
            <span>Verified Buyer Reviews</span>
            <ShieldCheck className="w-4 h-4 text-[#00A859]" />
          </h2>
          <p className="text-xs text-neutral-500 mt-0.5">
            From customers with completed orders
          </p>
        </div>

        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200/70">
          <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
          <span className="text-xs font-black text-neutral-900">
            {data.averageRating.toFixed(1)}
          </span>
          <span className="text-[11px] text-neutral-500">
            ({data.totalReviews})
          </span>
        </div>
      </div>

      <div className="space-y-3">
        {data.reviews.slice(0, 6).map((rev) => (
          <div
            key={rev.id}
            className="rounded-2xl bg-white border border-neutral-200/80 p-3.5 space-y-2 shadow-2xs"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-xs font-bold text-neutral-900 truncate">
                  {rev.customerName}
                </span>
                <span className="px-1.5 py-0.5 rounded-full bg-[#E8F8EF] text-[#007A41] text-[9px] font-bold">
                  Verified
                </span>
              </div>
              <div className="flex items-center gap-0.5 shrink-0">
                {[1, 2, 3, 4, 5].map((s) => (
                  <Star
                    key={s}
                    className={`w-3 h-3 ${
                      s <= rev.rating
                        ? "text-amber-400 fill-amber-400"
                        : "text-neutral-200"
                    }`}
                  />
                ))}
              </div>
            </div>

            {rev.productName && (
              <p className="text-[11px] text-neutral-400 font-medium">
                Ordered: {rev.productName}
              </p>
            )}

            {rev.comment && (
              <p className="text-xs text-neutral-700 leading-relaxed">
                {rev.comment}
              </p>
            )}

            {rev.merchantReply && (
              <div className="p-2.5 rounded-xl bg-neutral-50 border border-neutral-200/60 text-[11px]">
                <span className="font-bold text-neutral-700">
                  {data.storeName || "Store"} replied:{" "}
                </span>
                <span className="text-neutral-600">{rev.merchantReply}</span>
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
