import { describe, it, expect, vi } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import nextConfig from "../next.config";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/s/amara",
  useSearchParams: () => new URLSearchParams(),
}));

import { StorefrontCatalogClient } from "@/components/storefront/customer/StorefrontCatalogClient";
import { StorefrontProductClient } from "@/components/storefront/customer/StorefrontProductClient";

function matchNextHeaderSource(source: string, pathname: string): boolean {
  // Convert Next.js path pattern like /((?:api|dashboard).*) or /s/:slug into RegExp
  const pattern = source
    .replace(/:([A-Za-z0-9_]+)\*/g, ".*")
    .replace(/\/:([A-Za-z0-9_]+)/g, "/[^/]+");
  return new RegExp(`^${pattern}$`).test(pathname);
}

describe("Image caching headers & storefront img attributes (Problem A quick fix)", () => {
  it("does NOT apply no-store header rule to /api/images/* while keeping it for /api/orders", async () => {
    const rules = (await nextConfig.headers!()) || [];

    const resolveCacheControl = (pathname: string) =>
      rules
        .filter((r) => matchNextHeaderSource(r.source, pathname))
        .flatMap((r) => r.headers)
        .filter((h) => h.key.toLowerCase() === "cache-control")
        .map((h) => h.value);

    expect(resolveCacheControl("/api/images/product/prod_123")).toEqual([]);
    expect(resolveCacheControl("/api/images/logo/amara")).toEqual([]);
    expect(resolveCacheControl("/api/orders")).toContain(
      "no-store, no-cache, must-revalidate, max-age=0"
    );
  });

  it("renders width, height, and decoding='async' on StorefrontCatalogClient and StorefrontProductClient product images", () => {
    const catalogHtml = renderToStaticMarkup(
      React.createElement(StorefrontCatalogClient, {
        businessName: "Amara Studio",
        storeSlug: "amara",
        products: [
          {
            id: "p1",
            name: "Red Bag",
            slug: "red-bag",
            priceKobo: "500000",
            category: "Bags",
            description: "Nice bag",
            images: [{ url: "/api/images/product/p1" }],
            stockOnHand: 5,
            stockReserved: 0,
            trackStock: true,
            isOutOfStockManual: false,
            lowStockThreshold: 5,
            variants: [],
          },
        ],
      })
    );

    expect(catalogHtml).toContain('decoding="async"');
    expect(catalogHtml).toMatch(/width="[0-9]+"/);
    expect(catalogHtml).toMatch(/height="[0-9]+"/);

    const productHtml = renderToStaticMarkup(
      React.createElement(StorefrontProductClient, {
        businessName: "Amara Studio",
        storeSlug: "amara",
        product: {
          id: "p1",
          name: "Red Bag",
          slug: "red-bag",
          priceKobo: "500000",
          category: "Bags",
          description: "Nice bag",
          images: [{ url: "/api/images/product/p1" }],
          stockOnHand: 5,
          stockReserved: 0,
          trackStock: true,
          isOutOfStockManual: false,
          lowStockThreshold: 5,
          variants: [],
        },
      })
    );

    expect(productHtml).toContain('decoding="async"');
    expect(productHtml).toMatch(/width="[0-9]+"/);
    expect(productHtml).toMatch(/height="[0-9]+"/);
  });
});
