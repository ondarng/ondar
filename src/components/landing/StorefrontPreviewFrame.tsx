"use client";

import React from "react";
import { FashionCatalogClient } from "@/components/storefront/customer/FashionCatalogClient";
import { ElectronicsCatalogClient } from "@/components/storefront/customer/ElectronicsCatalogClient";
import { FoodCatalogClient } from "@/components/storefront/customer/FoodCatalogClient";
import { LuxeFashionCatalogClient } from "@/components/storefront/customer/LuxeFashionCatalogClient";
import {
  StorefrontCatalogClient,
  type CatalogProduct,
} from "@/components/storefront/customer/StorefrontCatalogClient";

const FASHION_PRODUCTS: CatalogProduct[] = [
  {
    id: "demo-f1",
    name: "Oversized Cotton Tee",
    slug: "oversized-cotton-tee",
    priceKobo: "1850000",
    category: "Tops",
    description: "Heavyweight 280gsm combed cotton tee.",
    stockOnHand: 5,
    stockReserved: 3,
    trackStock: true,
    isOutOfStockManual: false,
    lowStockThreshold: 2,
    images: [{ url: "/demo/shirt.jpg" }],
    variants: [],
  },
  {
    id: "demo-f2",
    name: "Structured Leather Tote",
    slug: "structured-leather-tote",
    priceKobo: "8050000",
    category: "Bags",
    description: "Hand-finished pebble grain leather tote.",
    stockOnHand: 8,
    stockReserved: 1,
    trackStock: true,
    isOutOfStockManual: false,
    lowStockThreshold: 2,
    images: [{ url: "/demo/tote.jpg" }],
    variants: [],
  },
];

const ELECTRONICS_PRODUCTS: CatalogProduct[] = [
  {
    id: "demo-e1",
    name: "Studio ANC Wireless Headphones",
    slug: "studio-anc-headphones",
    priceKobo: "14500000",
    category: "Audio",
    description: "40h battery, USB-C fast charge.",
    stockOnHand: 6,
    stockReserved: 0,
    trackStock: true,
    isOutOfStockManual: false,
    lowStockThreshold: 2,
    images: [{ url: "/sample-product.png" }],
    variants: [],
  },
  {
    id: "demo-e2",
    name: "MagSafe 20,000mAh Power Bank",
    slug: "magsafe-power-bank",
    priceKobo: "3850000",
    category: "Power",
    description: "22.5W PD fast charging.",
    stockOnHand: 4,
    stockReserved: 1,
    trackStock: true,
    isOutOfStockManual: false,
    lowStockThreshold: 2,
    images: [{ url: "/default-product.png" }],
    variants: [],
  },
];

const FOOD_PRODUCTS: CatalogProduct[] = [
  {
    id: "demo-fd1",
    name: "Smoky Jollof & Plantain Bowl",
    slug: "smoky-jollof-bowl",
    priceKobo: "850000",
    category: "Mains",
    description: "Party-style firewood jollof with dodo and grilled chicken.",
    stockOnHand: 20,
    stockReserved: 2,
    trackStock: true,
    isOutOfStockManual: false,
    lowStockThreshold: 3,
    images: [{ url: "/sample-product.png" }],
    variants: [],
  },
  {
    id: "demo-fd2",
    name: "Pepper Snail & Yam Fries",
    slug: "pepper-snail-yam",
    priceKobo: "1200000",
    category: "Small Chops",
    description: "Spicy sautéed giant snail with crispy yam.",
    stockOnHand: 10,
    stockReserved: 0,
    trackStock: true,
    isOutOfStockManual: false,
    lowStockThreshold: 2,
    images: [{ url: "/default-product.png" }],
    variants: [],
  },
];

export type PreviewTemplateId = "fashion" | "electronics" | "food" | "luxe" | "universal";

export function StorefrontPreviewFrame({
  templateId,
  heightClass = "h-[360px]",
}: {
  templateId: PreviewTemplateId;
  heightClass?: string;
}) {
  return (
    <div
      className={`relative w-full ${heightClass} overflow-hidden rounded-2xl border border-neutral-200/90 bg-white shadow-sm select-none`}
    >
      {/* Scaled real 390px mobile storefront screen */}
      <div
        className="origin-top-left pointer-events-none"
        style={{
          width: "390px",
          transform: "scale(0.86)",
        }}
      >
        {templateId === "fashion" && (
          <FashionCatalogClient
            businessName="AMARA STUDIO"
            storeSlug="demo-fashion"
            description="Minimalist Nigerian resort wear & leather goods"
            city="Lekki"
            state="Lagos"
            products={FASHION_PRODUCTS}
          />
        )}
        {templateId === "electronics" && (
          <ElectronicsCatalogClient
            businessName="PLUGGED.NG"
            storeSlug="demo-electronics"
            description="Verified gadgets, audio & accessories"
            city="Ikeja"
            state="Lagos"
            products={ELECTRONICS_PRODUCTS}
          />
        )}
        {templateId === "food" && (
          <FoodCatalogClient
            businessName="MAMA'S KITCHEN"
            storeSlug="demo-food"
            description="Fresh daily bowls & grilled platters"
            city="Victoria Island"
            state="Lagos"
            products={FOOD_PRODUCTS}
          />
        )}
        {templateId === "luxe" && (
          <LuxeFashionCatalogClient
            businessName="MAISON KENDRA"
            storeSlug="demo-luxe"
            description="Curated luxury pieces & private styling"
            city="Ikoyi"
            state="Lagos"
            products={FASHION_PRODUCTS}
          />
        )}
        {templateId === "universal" && (
          <StorefrontCatalogClient
            businessName="DAILY FINDS"
            storeSlug="demo-universal"
            description="Everyday essentials delivered fast"
            city="Yaba"
            state="Lagos"
            products={FASHION_PRODUCTS}
          />
        )}
      </div>
    </div>
  );
}
