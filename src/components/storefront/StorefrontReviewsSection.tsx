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

export function StorefrontReviewsSection({
  storeSlug,
  inlineInShell = false,
}: {
  storeSlug: string;
  inlineInShell?: boolean;
}) {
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
    <section
      className={
        inlineInShell
          ? "w-full px-4 pt-6 pb-2 border-t border-[#ECE6DC] mt-6"
          : "max-w-[440px] mx-auto px-4 py-6 border-t border-[#ECE6DC]"
      }
    >
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-sm font-extrabold text-[#14110F] flex items-center gap-1.5">
            <span>Verified Buyer Reviews</span>
            <ShieldCheck className="w-4 h-4 text-[#0B6B4B]" />
          </h2>
          <p className="text-xs text-[#8B847C] mt-0.5">
            From customers with completed orders
          </p>
        </div>

        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FFF5DC] border border-[#F3DFA2]">
          <Star className="w-3.5 h-3.5 text-[#E9B44C] fill-[#E9B44C]" />
          <span className="text-xs font-black text-[#14110F]">
            {data.averageRating.toFixed(1)}
          </span>
          <span className="text-[11px] text-[#7A5B12]">
            ({data.totalReviews})
          </span>
        </div>
      </div>

      <div className="space-y-2.5">
        {data.reviews.slice(0, 6).map((rev) => (
          <div
            key={rev.id}
            className="rounded-[18px] bg-white border border-[#ECE6DC] p-3.5 space-y-2"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-xs font-bold text-[#14110F] truncate">
                  {rev.customerName}
                </span>
                <span className="px-1.5 py-0.5 rounded-full bg-[#E8F8EF] text-[#0B6B4B] text-[9.5px] font-bold">
                  Verified
                </span>
              </div>
              <div className="flex items-center gap-0.5 shrink-0">
                {[1, 2, 3, 4, 5].map((s) => (
                  <Star
                    key={s}
                    className={`w-3 h-3 ${
                      s <= rev.rating
                        ? "text-[#E9B44C] fill-[#E9B44C]"
                        : "text-[#ECE6DC]"
                    }`}
                  />
                ))}
              </div>
            </div>

            {rev.productName && (
              <p className="text-[11px] text-[#8B847C] font-medium">
                Ordered: {rev.productName}
              </p>
            )}

            {rev.comment && (
              <p className="text-xs text-[#4A4540] leading-relaxed">
                {rev.comment}
              </p>
            )}

            {rev.merchantReply && (
              <div className="p-2.5 rounded-xl bg-[#F6F1E8] border border-[#ECE6DC] text-[11px]">
                <span className="font-bold text-[#14110F]">
                  {data.storeName || "Store"} replied:{" "}
                </span>
                <span className="text-[#4A4540]">{rev.merchantReply}</span>
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
