import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, it, expect, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/s/perf-store",
}));

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: any) =>
    React.createElement("a", { href: typeof href === "string" ? href : "/", ...props }, children),
}));

vi.mock("@/context/CartContext", () => ({
  useCart: () => ({
    items: [],
    addItem: vi.fn(),
    removeItem: vi.fn(),
    updateQuantity: vi.fn(),
    clearCart: vi.fn(),
    totalItems: 0,
    subtotalKobo: 0,
  }),
}));

import {
  StorefrontCatalogClient,
  type CatalogProduct,
} from "@/components/storefront/customer/StorefrontCatalogClient";
import { ElectronicsCatalogClient } from "@/components/storefront/customer/ElectronicsCatalogClient";
import { FashionCatalogClient } from "@/components/storefront/customer/FashionCatalogClient";
import { LuxeFashionCatalogClient } from "@/components/storefront/customer/LuxeFashionCatalogClient";
import { FoodCatalogClient } from "@/components/storefront/customer/FoodCatalogClient";

describe("Day 6 Storefront performance (20 products)", () => {
  const baseProps = {
    businessName: "Perf Store",
    storeSlug: "perf-store",
    description: "Storefront performance test",
    announcementText: null,
    logoUrl: null,
    city: "Lagos",
    state: "Lagos",
    pickupAddress: null,
    whatsappNumber: "2348012345678",
    phoneNumber: undefined,
    instagram: null,
    tiktok: null,
    twitter: null,
    returnPolicy: null,
    deliveryCoverage: "Lagos",
    deliveryEnabled: true,
    pickupEnabled: false,
    shippingRates: [],
    initialBankDetails: null,
  };

  it("renders loading='lazy' on product grid images across all 5 templates and measures 20-product payload", () => {
    const productsWithUrls: CatalogProduct[] = Array.from({ length: 20 }, (_, i) => ({
      id: `p-${i + 1}`,
      slug: `product-${i + 1}`,
      name: `Product ${i + 1}`,
      description: `Description ${i + 1}`,
      priceKobo: "1500000",
      compareAtKobo: null,
      category: "General",
      available: 5,
      stockOnHand: 5,
      stockReserved: 0,
      isOutOfStockManual: false,
      lowStockThreshold: 3,
      trackStock: true,
      isFeatured: i === 0,
      images: [{ id: `img-${i + 1}`, url: `https://cdn.example.com/p-${i + 1}.jpg` }],
      variants: [],
    }));

    const templates = [
      { name: "default", Component: StorefrontCatalogClient },
      { name: "luxe-fashion", Component: LuxeFashionCatalogClient },
      { name: "classic-fashion", Component: FashionCatalogClient },
      { name: "food", Component: FoodCatalogClient },
      { name: "electronics", Component: ElectronicsCatalogClient },
    ];

    for (const t of templates) {
      const html = renderToStaticMarkup(
        React.createElement(t.Component as React.ComponentType<any>, { ...baseProps, products: productsWithUrls })
      );
      expect(html).toContain('loading="lazy"');
      const htmlBytes = Buffer.byteLength(html, "utf8");
      console.log(`[PERF 20-products URL] ${t.name}: HTML=${(htmlBytes / 1024).toFixed(1)} KB`);
    }

    // Also measure with 100 KB base64 data-URI images (matching client-side compressed uploads)
    const sampleDataUri = `data:image/jpeg;base64,${"A".repeat(100_000)}`;
    const productsWithDataUris: CatalogProduct[] = productsWithUrls.map((p, i) => ({
      ...p,
      images: [{ id: `dimg-${i + 1}`, url: sampleDataUri }],
    }));

    const htmlDataUri = renderToStaticMarkup(
      React.createElement(StorefrontCatalogClient, { ...baseProps, products: productsWithDataUris })
    );
    const totalBytes = Buffer.byteLength(htmlDataUri, "utf8");
    const imagePayloadBytes = 20 * Buffer.byteLength(sampleDataUri, "utf8");
    console.log(
      `[PERF 20-products DataURI] default: HTML+inlineImages=${(totalBytes / 1024).toFixed(1)} KB, imagePayload=${(imagePayloadBytes / 1024).toFixed(1)} KB`
    );
    expect(totalBytes).toBeGreaterThan(imagePayloadBytes);
  });
});
