import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const { mockProfileFindFirst, mockProfileUpsert, mockGetCurrentMerchant } = vi.hoisted(() => ({
  mockProfileFindFirst: vi.fn(),
  mockProfileUpsert: vi.fn(),
  mockGetCurrentMerchant: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    businessProfile: {
      findFirst: mockProfileFindFirst,
      upsert: mockProfileUpsert,
    },
  },
}));

vi.mock("@/lib/auth", () => ({
  getCurrentMerchant: mockGetCurrentMerchant,
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/s/amara",
}));

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: any) =>
    React.createElement("a", { href: typeof href === "string" ? href : "/", ...props }, children),
}));

import {
  parseFashionVariants,
  getInitialFashionSelection,
  resolveFashionVariant,
  isSizeAvailableForSelection,
} from "@/components/storefront/customer/fashion/fashionVariants";
import { FashionStorefrontCatalog } from "@/components/storefront/customer/fashion/FashionStorefrontCatalog";
import { FashionStorefrontProduct } from "@/components/storefront/customer/fashion/FashionStorefrontProduct";
import { FashionStorefrontCart } from "@/components/storefront/customer/fashion/FashionStorefrontCart";
import { FashionStorefrontCheckout } from "@/components/storefront/customer/fashion/FashionStorefrontCheckout";
import { FashionStorefrontOrder } from "@/components/storefront/customer/fashion/FashionStorefrontOrder";
import type { CatalogProduct } from "@/components/storefront/customer/StorefrontCatalogClient";
import { POST as updateProfile } from "@/app/api/settings/profile/route";

function makeFashionProducts(): CatalogProduct[] {
  return [
    {
      id: "p-both",
      slug: "adire-silk-wrap-dress",
      name: "Adire Silk Wrap Dress",
      description: "Hand-dyed adire silk wrap silhouette.",
      priceKobo: "3800000",
      category: "Dresses",
      stockOnHand: 6,
      stockReserved: 0,
      trackStock: true,
      isOutOfStockManual: false,
      lowStockThreshold: 2,
      images: [{ id: "img-1", url: "https://cdn.example.com/dress.jpg" }],
      variants: [
        {
          id: "v-1",
          title: "Espresso / S",
          priceKobo: "3800000",
          stockOnHand: 2,
          stockReserved: 0,
          options: { Color: "Espresso", Size: "S" },
        },
        {
          id: "v-2",
          title: "Indigo / M",
          priceKobo: "3900000",
          stockOnHand: 3,
          stockReserved: 0,
          options: { Color: "Indigo", Size: "M" },
        },
        {
          id: "v-3",
          title: "Terracotta / L",
          priceKobo: "3800000",
          stockOnHand: 0,
          stockReserved: 0,
          options: { Color: "Terracotta", Size: "L" },
        },
      ],
    },
    {
      id: "p-color-only",
      slug: "structured-leather-tote",
      name: "Structured Leather Tote",
      description: "Full-grain leather tote.",
      priceKobo: "2450000",
      category: "Bags",
      stockOnHand: 5,
      stockReserved: 0,
      trackStock: true,
      isOutOfStockManual: false,
      lowStockThreshold: 2,
      images: [{ id: "img-2", url: "https://cdn.example.com/tote.jpg" }],
      variants: [
        {
          id: "vc-1",
          title: "Cognac",
          priceKobo: null,
          stockOnHand: 2,
          stockReserved: 0,
          options: { Colour: "Cognac" },
        },
        {
          id: "vc-2",
          title: "Black",
          priceKobo: null,
          stockOnHand: 3,
          stockReserved: 0,
          options: { Colour: "Black" },
        },
      ],
    },
    {
      id: "p-size-only",
      slug: "tailored-pleated-trousers",
      name: "Tailored Pleated Trousers",
      description: "Relaxed pleated trousers.",
      priceKobo: "2100000",
      category: "Trousers",
      stockOnHand: 4,
      stockReserved: 0,
      trackStock: true,
      isOutOfStockManual: false,
      lowStockThreshold: 2,
      images: [{ id: "img-3", url: "https://cdn.example.com/trousers.jpg" }],
      variants: [
        {
          id: "vs-1",
          title: "M",
          priceKobo: null,
          stockOnHand: 2,
          stockReserved: 0,
          options: { Size: "M" },
        },
        {
          id: "vs-2",
          title: "L",
          priceKobo: null,
          stockOnHand: 2,
          stockReserved: 0,
          options: { Size: "L" },
        },
      ],
    },
  ];
}

describe("Fashion Template v2 — Variants, End-to-End Editorial Views & No Pre-Order Track Links", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("parses colors + sizes, colors-only, sizes-only, and legacy slash titles accurately", () => {
    const products = makeFashionProducts();

    const both = parseFashionVariants(products[0].variants, true);
    expect(both.colors.map((c) => c.label)).toEqual(["Espresso", "Indigo", "Terracotta"]);
    expect(both.sizes).toEqual(["S", "M", "L"]);

    const init = getInitialFashionSelection(both);
    expect(init.color).toBe("Espresso");
    expect(init.size).toBe("S");

    // Switching color to Indigo falls back cleanly to Indigo / M with price override
    const indigoMatch = resolveFashionVariant(
      both,
      { color: "Indigo", size: "S", other: {} },
      "color"
    );
    expect(indigoMatch?.raw.id).toBe("v-2");
    expect(indigoMatch?.raw.priceKobo).toBe("3900000");

    // Terracotta / L has 0 stock
    expect(
      isSizeAvailableForSelection(
        both,
        { color: "Terracotta", size: "L", other: {} },
        "L"
      )
    ).toBe(false);

    // Legacy slash title with null options
    const legacy = parseFashionVariants([
      {
        id: "leg-1",
        title: "XL / Olive",
        priceKobo: null,
        stockOnHand: 4,
        stockReserved: 0,
        options: null,
      },
    ]);
    expect(legacy.sizes).toEqual(["XL"]);
    expect(legacy.colors.map((c) => c.label)).toEqual(["Olive"]);
  });

  it("renders Fashion catalog, product, bag, and checkout in editorial UI with NO Track link in header or footer", () => {
    const products = makeFashionProducts();

    const catalogHtml = renderToStaticMarkup(
      React.createElement(FashionStorefrontCatalog, {
        businessName: "Amara Studio",
        storeSlug: "amara",
        city: "Lekki",
        state: "Lagos",
        products,
      })
    );
    expect(catalogHtml).toContain("bg-[#FDFCFB]");
    expect(catalogHtml).toContain("aspect-[3/4]");
    expect(catalogHtml).toContain('loading="lazy"');
    expect(catalogHtml).toContain("Select Espresso");
    expect(catalogHtml).toContain("Select Indigo");
    expect(catalogHtml).toContain("Select Terracotta");
    expect(catalogHtml).toContain("Store policy");
    expect(catalogHtml).not.toMatch(/>Track(\s+order)?</i);

    const productHtml = renderToStaticMarkup(
      React.createElement(FashionStorefrontProduct, {
        businessName: "Amara Studio",
        storeSlug: "amara",
        product: products[0],
      })
    );
    expect(productHtml).toContain("Back to collection");
    expect(productHtml).toContain("Add to bag");
    expect(productHtml).toContain("Buy now");
    expect(productHtml).not.toMatch(/>Track(\s+order)?</i);

    const cartHtml = renderToStaticMarkup(
      React.createElement(FashionStorefrontCart, {
        businessName: "Amara Studio",
        storeSlug: "amara",
      })
    );
    expect(cartHtml).toContain("Your Bag");
    expect(cartHtml).not.toMatch(/>Track(\s+order)?</i);

    // Fashion Checkout with directItem renders Fashion Editorial Checkout, never default checkout
    const checkoutHtml = renderToStaticMarkup(
      React.createElement(FashionStorefrontCheckout, {
        businessName: "Amara Studio",
        storeSlug: "amara",
        directItem: {
          productId: "p-both",
          variantId: "v-1",
          name: "Adire Silk Wrap Dress",
          priceKobo: 3800000,
          priceNaira: 38000,
          quantity: 1,
          variantTitle: "Espresso / S",
        },
      })
    );
    expect(checkoutHtml).toContain("bg-[#FDFCFB]");
    expect(checkoutHtml).toContain("Contact &amp; Delivery");
    expect(checkoutHtml).toContain("Order Summary");
    expect(checkoutHtml).toContain("Place Order");
    expect(checkoutHtml).not.toMatch(/>Track(\s+order)?</i);
  });

  it("shows Live Order Tracking on the post-order screen (FashionStorefrontOrder) without header/footer track links", () => {
    const orderHtml = renderToStaticMarkup(
      React.createElement(FashionStorefrontOrder, {
        businessName: "Amara Studio",
        storeSlug: "amara",
        initialOrder: {
          id: "ord_1",
          orderNumber: 1042,
          publicToken: "tok_abc123",
          orderStatus: "AWAITING_PAYMENT",
          paymentStatus: "AWAITING_PAYMENT",
          customerName: "Ada",
          customerPhone: "•••812",
          deliveryType: "delivery",
          deliveryFeeKobo: "350000",
          deliveryArea: "Lekki",
          deliveryState: "Lagos",
          deliveryAddress: null,
          subtotalKobo: "3800000",
          processingFeeKobo: "0",
          totalKobo: "4150000",
          paymentRoute: "BANK_TRANSFER",
          holdExpiresAt: new Date(Date.now() + 2 * 3600 * 1000).toISOString(),
          createdAt: new Date().toISOString(),
          items: [
            {
              id: "line_1",
              name: "Adire Silk Wrap Dress (Espresso / S)",
              priceKobo: "3800000",
              quantity: 1,
              lineTotal: "3800000",
            },
          ],
          bankDetails: {
            bankName: "GTBank",
            accountNumber: "0123456789",
            accountName: "Amara Studio Ltd",
          },
        },
      })
    );

    expect(orderHtml).toContain("Live Order Tracking");
    expect(orderHtml).toContain("Copy tracking link");
    expect(orderHtml).toContain("I have sent the transfer");
    expect(orderHtml).toContain("0123456789");
    expect(orderHtml).not.toMatch(/>Track(\s+order)?</i);
  });

  it("persists templateId='fashion' in POST /api/settings/profile and rejects invalid template IDs", async () => {
    mockGetCurrentMerchant.mockResolvedValue({
      id: "m_1",
      email: "amara@example.com",
      businessProfile: { slug: "amara" },
    });

    const badRes = await updateProfile(
      new NextRequest("http://localhost/api/settings/profile", {
        method: "POST",
        body: JSON.stringify({ templateId: "unknown-theme" }),
      })
    );
    expect(badRes.status).toBe(400);

    mockProfileUpsert.mockResolvedValueOnce({
      id: "bp_1",
      slug: "amara",
      templateId: "fashion",
    });

    const okRes = await updateProfile(
      new NextRequest("http://localhost/api/settings/profile", {
        method: "POST",
        body: JSON.stringify({ templateId: "fashion" }),
      })
    );
    expect(okRes.status).toBe(200);
    expect(mockProfileUpsert).toHaveBeenCalledWith(
      expect.objectContaining({
        update: expect.objectContaining({ templateId: "fashion" }),
      })
    );
  });
});
