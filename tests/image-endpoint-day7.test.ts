import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const { mockFindUnique } = vi.hoisted(() => ({
  mockFindUnique: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    productImage: {
      findUnique: mockFindUnique,
    },
  },
}));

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

import { GET as getImage } from "@/app/api/images/product/[id]/route";
import { getPublicProductImageUrl } from "@/lib/productImageUrl";
import {
  StorefrontCatalogClient,
  type CatalogProduct,
} from "@/components/storefront/customer/StorefrontCatalogClient";
import { ElectronicsCatalogClient } from "@/components/storefront/customer/ElectronicsCatalogClient";
import { FashionCatalogClient } from "@/components/storefront/customer/FashionCatalogClient";
import { LuxeFashionCatalogClient } from "@/components/storefront/customer/LuxeFashionCatalogClient";
import { FoodCatalogClient } from "@/components/storefront/customer/FoodCatalogClient";

describe("Day 7 /api/images/product/[id] & SSR HTML payload", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("serves decoded binary image with Content-Type, Cache-Control, and ETag (and 304 on If-None-Match)", async () => {
    const rawBytes = Buffer.from("hello-png-binary");
    const dataUrl = `data:image/png;base64,${rawBytes.toString("base64")}`;

    mockFindUnique.mockResolvedValue({
      id: "img-1",
      url: dataUrl,
      product: {
        status: "ACTIVE",
        merchant: { businessProfile: { slug: "ada-store" } },
      },
    });

    const req = new NextRequest("http://localhost/api/images/product/img-1");
    const res = await getImage(req, { params: Promise.resolve({ id: "img-1" }) });

    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/png");
    expect(res.headers.get("cache-control")).toBe("public, max-age=31536000, s-maxage=31536000, immutable");
    const etag = res.headers.get("etag");
    expect(etag).toBeTruthy();

    const bodyBuf = Buffer.from(await res.arrayBuffer());
    expect(bodyBuf.equals(rawBytes)).toBe(true);

    const condReq = new NextRequest("http://localhost/api/images/product/img-1", {
      headers: { "if-none-match": etag! },
    });
    const condRes = await getImage(condReq, { params: Promise.resolve({ id: "img-1" }) });
    expect(condRes.status).toBe(304);
  });

  it("rejects images for unpublished products or stores without public slug with 404", async () => {
    mockFindUnique.mockResolvedValueOnce({
      id: "img-draft",
      url: "data:image/png;base64,AAAA",
      product: {
        status: "DRAFT",
        merchant: { businessProfile: { slug: "ada-store" } },
      },
    });

    const res1 = await getImage(new NextRequest("http://localhost/api/images/product/img-draft"), {
      params: Promise.resolve({ id: "img-draft" }),
    });
    expect(res1.status).toBe(404);

    mockFindUnique.mockResolvedValueOnce({
      id: "img-no-store",
      url: "data:image/png;base64,AAAA",
      product: {
        status: "ACTIVE",
        merchant: { businessProfile: null },
      },
    });

    const res2 = await getImage(new NextRequest("http://localhost/api/images/product/img-no-store"), {
      params: Promise.resolve({ id: "img-no-store" }),
    });
    expect(res2.status).toBe(404);
  });

  it("keeps 20-product SSR HTML under 100 KB with no data:image strings across all 5 templates", () => {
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

    const bigBase64 = `data:image/jpeg;base64,${"A".repeat(100_000)}`;
    const products: CatalogProduct[] = Array.from({ length: 20 }, (_, i) => {
      const imgId = `img-${i + 1}`;
      return {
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
        images: [{ id: imgId, url: getPublicProductImageUrl({ id: imgId, url: bigBase64 }) }],
        variants: [],
      };
    });

    const templates = [
      { name: "default", Component: StorefrontCatalogClient },
      { name: "luxe-fashion", Component: LuxeFashionCatalogClient },
      { name: "classic-fashion", Component: FashionCatalogClient },
      { name: "food", Component: FoodCatalogClient },
      { name: "electronics", Component: ElectronicsCatalogClient },
    ];

    for (const t of templates) {
      const html = renderToStaticMarkup(
        React.createElement(t.Component as React.ComponentType<any>, { ...baseProps, products })
      );
      const htmlBytes = Buffer.byteLength(html, "utf8");
      console.log(`[DAY7 PERF 20-products] ${t.name}: HTML=${(htmlBytes / 1024).toFixed(1)} KB`);
      expect(html).not.toContain("data:image");
      expect(htmlBytes).toBeLessThan(100 * 1024);
    }
  });
});
