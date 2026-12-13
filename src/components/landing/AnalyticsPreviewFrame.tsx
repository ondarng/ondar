"use client";

import React from "react";
import { AnalyticsClient } from "@/components/analytics/AnalyticsClient";

const now = Date.now();
const hoursAgo = (h: number) => new Date(now - h * 3600 * 1000).toISOString();

const DEMO_VISITS = [
  { id: "v1", visitorId: "vis-1", path: "/s/amara-studio", referrer: "Instagram", createdAt: hoursAgo(2) },
  { id: "v2", visitorId: "vis-2", path: "/s/amara-studio/p/tee", referrer: "Instagram", createdAt: hoursAgo(5) },
  { id: "v3", visitorId: "vis-3", path: "/s/amara-studio", referrer: "WhatsApp", createdAt: hoursAgo(8) },
  { id: "v4", visitorId: "vis-4", path: "/s/amara-studio", referrer: "TikTok", createdAt: hoursAgo(14) },
  { id: "v5", visitorId: "vis-5", path: "/s/amara-studio", referrer: "Instagram", createdAt: hoursAgo(20) },
  { id: "v6", visitorId: "vis-6", path: "/s/amara-studio", referrer: "Direct", createdAt: hoursAgo(30) },
  { id: "v7", visitorId: "vis-7", path: "/s/amara-studio", referrer: "WhatsApp", createdAt: hoursAgo(42) },
  { id: "v8", visitorId: "vis-8", path: "/s/amara-studio", referrer: "Instagram", createdAt: hoursAgo(50) },
];

const DEMO_PRODUCTS = [
  {
    id: "p1",
    name: "Oversized Cotton Tee",
    priceKobo: "1850000",
    costKobo: "950000",
    stockOnHand: 12,
    status: "ACTIVE",
  },
  {
    id: "p2",
    name: "Structured Leather Tote",
    priceKobo: "8050000",
    costKobo: "4800000",
    stockOnHand: 6,
    status: "ACTIVE",
  },
];

const DEMO_ORDERS = [
  {
    id: "o1",
    orderNumber: "1048",
    customerName: "Tolu Adeyemi",
    customerPhone: "+2348031234567",
    totalKobo: "10100000",
    subtotalKobo: "9900000",
    paymentStatus: "PAID",
    status: "COMPLETED",
    source: "STOREFRONT",
    createdAt: hoursAgo(3),
    items: [
      { id: "i1", productId: "p1", name: "Oversized Cotton Tee", priceKobo: "1850000", quantity: 1, lineTotal: "1850000" },
      { id: "i2", productId: "p2", name: "Structured Leather Tote", priceKobo: "8050000", quantity: 1, lineTotal: "8050000" },
    ],
  },
  {
    id: "o2",
    orderNumber: "1047",
    customerName: "Chidinma Okafor",
    customerPhone: "+2348095551234",
    totalKobo: "3900000",
    subtotalKobo: "3700000",
    paymentStatus: "PAID",
    status: "COMPLETED",
    source: "STOREFRONT",
    createdAt: hoursAgo(18),
    items: [
      { id: "i3", productId: "p1", name: "Oversized Cotton Tee", priceKobo: "1850000", quantity: 2, lineTotal: "3700000" },
    ],
  },
  {
    id: "o3",
    orderNumber: "1046",
    customerName: "Sadiq Ibrahim",
    customerPhone: "+2348029998877",
    totalKobo: "8050000",
    subtotalKobo: "8050000",
    paymentStatus: "PAID",
    status: "COMPLETED",
    source: "MANUAL",
    createdAt: hoursAgo(36),
    items: [
      { id: "i4", productId: "p2", name: "Structured Leather Tote", priceKobo: "8050000", quantity: 1, lineTotal: "8050000" },
    ],
  },
];

export function AnalyticsPreviewFrame() {
  return (
    <div className="relative w-full max-w-[460px] mx-auto h-[540px] overflow-hidden rounded-[32px] border border-neutral-800 bg-[#FAFAFA] shadow-2xl">
      <div className="absolute top-3 right-4 z-20 px-2.5 py-0.5 rounded-full bg-neutral-900/90 text-white text-[10px] font-bold">
        Sample data
      </div>
      <div
        className="origin-top-left"
        style={{
          width: "105%",
          transform: "scale(0.95)",
        }}
      >
        <AnalyticsClient
          businessName="AMARA STUDIO"
          storeSlug="amara-studio"
          fullStoreUrl="https://amarastudio.ondar.ng"
          visits={DEMO_VISITS}
          orders={DEMO_ORDERS}
          products={DEMO_PRODUCTS}
        />
      </div>
    </div>
  );
}
