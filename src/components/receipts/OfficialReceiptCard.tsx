"use client";

import React from "react";
import { formatTrackingCode } from "@/lib/trackingCode";

export interface OfficialReceiptItem {
  id: string;
  name: string;
  quantity: number;
  priceKobo: string;
  lineTotal: string;
}

export interface OfficialReceiptCardProps {
  businessName: string;
  storeSlug: string;
  logoUrl?: string | null;
  orderNumber: number;
  publicToken: string;
  orderDate: string;
  customerName: string;
  customerPhone?: string | null;
  customerEmail?: string | null;
  deliveryType: string;
  deliveryArea?: string | null;
  deliveryAddress?: string | null;
  paymentMethodLabel?: string;
  paymentStatusText?: string;
  paymentStatusTone?: "paid" | "pending";
  items: OfficialReceiptItem[];
  subtotalKobo: string;
  discountKobo?: string | null;
  promoCode?: string | null;
  deliveryFeeKobo: string;
  processingFeeKobo?: string | null;
  totalKobo: string;
  isFashion?: boolean;
}

function formatAmount(koboStr: string | number | null | undefined): string {
  const naira = Math.max(0, Math.round(Number(koboStr || 0) / 100));
  return naira.toLocaleString("en-NG");
}

export const OfficialReceiptCard = React.forwardRef<
  HTMLDivElement,
  OfficialReceiptCardProps
>(function OfficialReceiptCard(
  {
    businessName,
    storeSlug,
    logoUrl,
    orderNumber,
    publicToken,
    orderDate,
    customerName,
    customerPhone,
    customerEmail,
    deliveryType,
    deliveryArea,
    deliveryAddress,
    paymentMethodLabel = "Bank Transfer",
    paymentStatusText = "Paid — Verified",
    paymentStatusTone = "paid",
    items,
    subtotalKobo,
    discountKobo,
    promoCode,
    deliveryFeeKobo,
    processingFeeKobo,
    totalKobo,
    isFashion = false,
  },
  ref
) {
  const trackingCode = formatTrackingCode(orderNumber, publicToken);
  const discountNum = Number(discountKobo || 0);
  const deliveryNum = Number(deliveryFeeKobo || 0);
  const feeNum = Number(processingFeeKobo || 0);
  const originalTotalKobo = Number(totalKobo || 0) + discountNum;
  const monogram = (businessName || "O").trim().slice(0, 2).toUpperCase();

  return (
    <div
      ref={ref}
      className="bg-white rounded-2xl border border-neutral-200 p-5 sm:p-6 space-y-4 text-neutral-900 print:border-neutral-300"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3 pb-3.5 border-b-2 border-neutral-900">
        <div className="flex items-center gap-2.5 min-w-0">
          {logoUrl ? (
            <img
              src={logoUrl}
              alt={businessName}
              className="w-9 h-9 rounded-lg object-cover border border-neutral-200 shrink-0"
            />
          ) : (
            <div className="w-9 h-9 rounded-lg border border-dashed border-neutral-300 bg-neutral-50 flex items-center justify-center text-[11px] font-extrabold text-neutral-600 shrink-0">
              {monogram}
            </div>
          )}
          <div className="min-w-0">
            <p
              style={
                isFashion
                  ? { fontFamily: 'Georgia, "Times New Roman", serif' }
                  : undefined
              }
              className="text-sm sm:text-base font-extrabold text-neutral-950 truncate leading-tight"
            >
              {businessName}
            </p>
            <p className="text-[11px] text-neutral-500 truncate">
              Powered by Ondar ({storeSlug}.ondar.ng)
            </p>
          </div>
        </div>

        <div className="text-right shrink-0">
          <p className="text-xs sm:text-sm font-black tracking-wide uppercase text-neutral-950">
            ORDER RECEIPT
          </p>
          <p className="text-[11px] text-neutral-500 tabular-nums mt-0.5">
            Order No: #OND-{orderNumber}
          </p>
        </div>
      </div>

      {/* Date / Payment / Customer / Delivery Grid */}
      <div className="grid grid-cols-2 gap-x-4 gap-y-3 text-xs">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
            Date Issued
          </p>
          <p className="font-semibold text-neutral-900 mt-0.5">{orderDate}</p>
        </div>
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
            Payment Status
          </p>
          <p
            className={`font-semibold mt-0.5 ${
              paymentStatusTone === "paid" ? "text-emerald-700" : "text-amber-700"
            }`}
          >
            {paymentStatusText}
          </p>
        </div>
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
            Customer
          </p>
          <p className="font-semibold text-neutral-900 mt-0.5 truncate">
            {customerName}
          </p>
          {customerPhone && (
            <p className="text-[11px] text-neutral-600 mt-0.5">{customerPhone}</p>
          )}
          {customerEmail && (
            <p className="text-[11px] text-neutral-500 truncate">{customerEmail}</p>
          )}
        </div>
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
            Delivery Details
          </p>
          <p className="font-semibold text-neutral-900 mt-0.5">
            {deliveryType === "pickup" ? "Store Pickup" : deliveryArea || "Delivery"}
          </p>
          {deliveryType !== "pickup" && deliveryAddress && (
            <p className="text-[11px] text-neutral-600 line-clamp-2 mt-0.5">
              {deliveryAddress}
            </p>
          )}
        </div>
      </div>

      {/* Order Tracking Code Callout */}
      <div className="border border-neutral-300 bg-neutral-50/80 rounded-lg px-3.5 py-2.5">
        <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">
          Order Tracking Code
        </p>
        <p className="font-mono text-base font-extrabold tracking-widest text-neutral-950 mt-0.5 select-all">
          {trackingCode}
        </p>
        <p className="text-[10.5px] text-neutral-500 mt-0.5">
          Track status anytime at {storeSlug}.ondar.ng/track
        </p>
      </div>

      {/* Order Summary Table */}
      <div className="space-y-2">
        <p className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-900">
          Order Summary
        </p>

        <div className="border-b-2 border-neutral-950 pb-2">
          <table className="w-full text-left border-collapse text-[11px] sm:text-xs">
            <thead>
              <tr className="bg-neutral-950 text-white">
                <th className="py-2 px-2.5 font-bold rounded-tl-md">Item Description</th>
                <th className="py-2 px-2 text-center font-bold">Qty</th>
                <th className="py-2 px-2 text-right font-bold">Unit (₦)</th>
                <th className="py-2 px-2.5 text-right font-bold rounded-tr-md">Total (₦)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200">
              {items.map((item) => (
                <tr key={item.id}>
                  <td className="py-2.5 px-2.5 font-medium text-neutral-900 leading-snug">
                    {item.name}
                  </td>
                  <td className="py-2.5 px-2 text-center tabular-nums text-neutral-700">
                    {item.quantity}
                  </td>
                  <td className="py-2.5 px-2 text-right tabular-nums text-neutral-700">
                    {formatAmount(item.priceKobo)}
                  </td>
                  <td className="py-2.5 px-2.5 text-right tabular-nums font-semibold text-neutral-950">
                    {formatAmount(item.lineTotal)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Totals */}
          <div className="pt-2.5 pr-2.5 space-y-1 text-xs border-t border-neutral-200">
            <div className="flex justify-end gap-6 text-neutral-600">
              <span>Subtotal</span>
              <span className="w-24 text-right tabular-nums font-medium text-neutral-900">
                ₦{formatAmount(subtotalKobo)}
              </span>
            </div>

            {discountNum > 0 && (
              <div className="flex justify-end gap-6 text-emerald-700 font-semibold">
                <span>Discount{promoCode ? ` (${promoCode})` : ""}</span>
                <span className="w-24 text-right tabular-nums">
                  −₦{formatAmount(discountNum)}
                </span>
              </div>
            )}

            <div className="flex justify-end gap-6 text-neutral-600">
              <span>{deliveryType === "pickup" ? "Pickup" : "Delivery Fee"}</span>
              <span className="w-24 text-right tabular-nums font-medium text-neutral-900">
                {deliveryNum > 0 ? `₦${formatAmount(deliveryNum)}` : "Free"}
              </span>
            </div>

            {feeNum > 0 && (
              <div className="flex justify-end gap-6 text-neutral-600">
                <span>Service Fee</span>
                <span className="w-24 text-right tabular-nums font-medium text-neutral-900">
                  ₦{formatAmount(feeNum)}
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center justify-end gap-5 pr-2.5 pt-0.5 text-sm font-black text-neutral-950">
          <span>Total Paid</span>
          <span className="tabular-nums flex items-baseline gap-1.5">
            {discountNum > 0 && (
              <span className="text-xs font-medium text-neutral-400 line-through">
                ₦{formatAmount(originalTotalKobo)}
              </span>
            )}
            <span>₦{formatAmount(totalKobo)}</span>
          </span>
        </div>
      </div>

      {/* Footer */}
      <div className="pt-2 border-t border-neutral-100 space-y-1.5 text-[10.5px] text-neutral-500">
        <p className="font-medium text-neutral-700">
          Reference: <span className="font-mono">OND-{orderNumber}</span> | Method:{" "}
          {paymentMethodLabel}
        </p>
        <p>
          Keep this receipt as proof of purchase. Quote your Order Tracking Code if you
          contact {businessName} for support.
        </p>
        <div className="pt-1 flex items-center justify-between text-[10px] text-neutral-400">
          <span>Ondar (ondar.ng)</span>
          <span>Official Store Receipt</span>
        </div>
      </div>
    </div>
  );
});
