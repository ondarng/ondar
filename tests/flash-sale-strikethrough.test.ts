import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/s/amara",
}));

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: any) =>
    React.createElement("a", { href: typeof href === "string" ? href : "/", ...props }, children),
}));

import { computeFlashSaleUnitPrice, type PublicFlashPromo } from "@/lib/flashSalePrice";
import { adjustItemsAfterFlashDiscount, evaluatePromoForSubtotal } from "@/lib/promo";
import { StorefrontCatalogClient } from "@/components/storefront/customer/StorefrontCatalogClient";
import { StorefrontProductClient } from "@/components/storefront/customer/StorefrontProductClient";
import { FashionStorefrontCatalog } from "@/components/storefront/customer/fashion/FashionStorefrontCatalog";
import { FashionStorefrontProduct } from "@/components/storefront/customer/fashion/FashionStorefrontProduct";

const flashPromo: PublicFlashPromo = {
  code: "FLASH20",
  type: "PERCENT",
  value: 20,
  label: "20% off",
  isAutomatic: true,
  expiresAt: null,
  minOrderKobo: null,
  appliesToCategory: null,
};

const sampleProduct = {
  id: "p1",
  name: "Silk Wrap Dress",
  slug: "silk-wrap-dress",
  priceKobo: "2000000", // ₦20,000
  category: "Dresses",
  description: "Editorial dress",
  stockOnHand: 5,
  stockReserved: 0,
  trackStock: true,
  isOutOfStockManual: false,
  lowStockThreshold: 2,
  images: [{ id: "img-1", url: "https://example.com/dress.jpg" }],
  variants: [],
};

describe("Flash Sale strikethrough pricing on Base & Fashion storefronts", () => {
  it("computes item-level flash sale discounts and respects category and minOrder guardrails", () => {
    const res = computeFlashSaleUnitPrice("2000000", "Dresses", flashPromo);
    expect(res.hasFlashDiscount).toBe(true);
    expect(res.originalKobo).toBe(2000000);
    expect(res.effectiveKobo).toBe(1600000); // ₦16,000

    const wrongCat = computeFlashSaleUnitPrice("2000000", "Bags", {
      ...flashPromo,
      appliesToCategory: "Dresses",
    });
    expect(wrongCat.hasFlashDiscount).toBe(false);

    const minOrder = computeFlashSaleUnitPrice("2000000", "Dresses", {
      ...flashPromo,
      minOrderKobo: "5000000",
    });
    expect(minOrder.hasFlashDiscount).toBe(false);
  });

  it("renders strikethrough original price and discounted price on Base & Fashion catalog and product pages", () => {
    const baseCatHtml = renderToStaticMarkup(
      React.createElement(StorefrontCatalogClient, {
        businessName: "Amara",
        storeSlug: "amara",
        products: [sampleProduct],
        activeFlashPromo: flashPromo,
      })
    );
    expect(baseCatHtml).toContain("16,000");
    expect(baseCatHtml).toContain("20,000");
    expect(baseCatHtml).toContain("line-through");

    const fashionCatHtml = renderToStaticMarkup(
      React.createElement(FashionStorefrontCatalog, {
        businessName: "Amara",
        storeSlug: "amara",
        products: [sampleProduct],
        activeFlashPromo: flashPromo,
      })
    );
    expect(fashionCatHtml).toContain("16,000");
    expect(fashionCatHtml).toContain("20,000");
    expect(fashionCatHtml).toContain("line-through");

    const baseProdHtml = renderToStaticMarkup(
      React.createElement(StorefrontProductClient, {
        businessName: "Amara",
        storeSlug: "amara",
        product: sampleProduct,
        activeFlashPromo: flashPromo,
      })
    );
    expect(baseProdHtml).toContain("16,000");
    expect(baseProdHtml).toContain("20,000");
    expect(baseProdHtml).toContain("line-through");

    const fashionProdHtml = renderToStaticMarkup(
      React.createElement(FashionStorefrontProduct, {
        businessName: "Amara",
        storeSlug: "amara",
        product: sampleProduct,
        activeFlashPromo: flashPromo,
      })
    );
    expect(fashionProdHtml).toContain("16,000");
    expect(fashionProdHtml).toContain("20,000");
    expect(fashionProdHtml).toContain("line-through");
  });

  it("supports product-scoped flash sales and leaves room for an additional promo code on post-flash subtotal", () => {
    const productScoped = computeFlashSaleUnitPrice(
      "2000000",
      "Dresses",
      { ...flashPromo, appliesToProductIds: ["p1"] },
      "p1"
    );
    expect(productScoped.hasFlashDiscount).toBe(true);

    const otherProduct = computeFlashSaleUnitPrice(
      "2000000",
      "Dresses",
      { ...flashPromo, appliesToProductIds: ["p1"] },
      "p2"
    );
    expect(otherProduct.hasFlashDiscount).toBe(false);

    // Flash 20% off ₦20,000 => ₦16,000; additional 10% coupon => ₦1,600 off => ₦14,400
    const { postFlashSubtotalKobo, postFlashItems } = adjustItemsAfterFlashDiscount(
      [{ productId: "p1", category: "Dresses", lineTotalKobo: BigInt(2000000) }],
      { appliesToCategory: null, appliesToProductIds: ["p1"] },
      BigInt(2000000),
      BigInt(400000)
    );
    expect(postFlashSubtotalKobo).toBe(BigInt(1600000));

    const couponRes = evaluatePromoForSubtotal(
      {
        code: "VIP10",
        type: "PERCENT",
        value: 10,
        minOrderKobo: null,
        maxUses: null,
        usedCount: 0,
        expiresAt: null,
        isActive: true,
      },
      postFlashSubtotalKobo,
      new Date(),
      { items: postFlashItems }
    );
    expect(couponRes.valid).toBe(true);
    if (couponRes.valid) {
      expect(couponRes.discountKobo).toBe(BigInt(160000));
    }
  });
});
