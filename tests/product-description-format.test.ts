import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/s/amara/p/dress",
}));

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: any) =>
    React.createElement("a", { href: typeof href === "string" ? href : "/", ...props }, children),
}));

import {
  legacyDescriptionToEditorHtml,
  parseFormattedDescription,
  sanitizeRichDescriptionHtml,
} from "@/lib/formatProductDescription";
import { FormattedDescription } from "@/components/storefront/customer/FormattedDescription";
import { StorefrontProductClient } from "@/components/storefront/customer/StorefrontProductClient";
import { FashionStorefrontProduct } from "@/components/storefront/customer/fashion/FashionStorefrontProduct";

describe("WYSIWYG product description formatting (no raw asterisks)", () => {
  it("sanitizes unsafe scripts/styles while preserving bold, italic, and bullet lists", () => {
    const dirty =
      '<p><strong>100% Silk</strong> <script>alert(1)</script><em>Hand-dyed</em></p><ul><li style="color:red">Breathable</li></ul>';
    const clean = sanitizeRichDescriptionHtml(dirty);
    expect(clean).not.toContain("<script");
    expect(clean).not.toContain("style=");
    expect(clean).toBe("<p><strong>100% Silk</strong> <em>Hand-dyed</em></p><ul><li>Breathable</li></ul>");
  });

  it("converts legacy markdown descriptions into clean WYSIWYG HTML without asterisks", () => {
    const html = legacyDescriptionToEditorHtml("**Soft Cotton**\n*Limited drop*\n• Free dust bag");
    expect(html).not.toContain("**");
    expect(html).toContain("<strong>Soft Cotton</strong>");
    expect(html).toContain("<em>Limited drop</em>");
    expect(html).toContain("<ul><li>Free dust bag</li></ul>");
  });

  it("renders bold, italic, and bullets cleanly on both Base and Fashion product pages", () => {
    const blocks = parseFormattedDescription("<p><strong>Adire Silk</strong> — <em>Lagos</em></p><ul><li>Dry clean</li></ul>");
    expect(blocks).toHaveLength(2);

    const formattedHtml = renderToStaticMarkup(
      React.createElement(FormattedDescription, {
        text: "<p><strong>Adire Silk</strong> — <em>Lagos</em></p><ul><li>Dry clean</li></ul>",
      })
    );
    expect(formattedHtml).toContain("<strong");
    expect(formattedHtml).toContain("Adire Silk");
    expect(formattedHtml).toContain("<em");
    expect(formattedHtml).toContain("<ul");
    expect(formattedHtml).toContain("<li>Dry clean</li>");

    const baseProdHtml = renderToStaticMarkup(
      React.createElement(StorefrontProductClient, {
        businessName: "Amara",
        storeSlug: "amara",
        product: {
          id: "p1",
          name: "Wrap Dress",
          slug: "wrap-dress",
          priceKobo: "3800000",
          category: "Dresses",
          description: "<p><strong>Handcrafted</strong> <em>silk</em></p>",
          stockOnHand: 5,
          stockReserved: 0,
          trackStock: true,
          isOutOfStockManual: false,
          lowStockThreshold: 2,
          images: [],
          variants: [],
        },
      })
    );
    expect(baseProdHtml).toContain("<strong");
    expect(baseProdHtml).toContain("Handcrafted");
    expect(baseProdHtml).not.toContain("**");

    const fashionProdHtml = renderToStaticMarkup(
      React.createElement(FashionStorefrontProduct, {
        businessName: "Amara",
        storeSlug: "amara",
        product: {
          id: "p1",
          name: "Wrap Dress",
          slug: "wrap-dress",
          priceKobo: "3800000",
          category: "Dresses",
          description: "**Handcrafted** *silk*",
          stockOnHand: 5,
          stockReserved: 0,
          trackStock: true,
          isOutOfStockManual: false,
          lowStockThreshold: 2,
          images: [],
          variants: [],
        },
      })
    );
    expect(fashionProdHtml).toContain("<strong");
    expect(fashionProdHtml).toContain("Handcrafted");
    expect(fashionProdHtml).not.toContain("**");
  });

  it("renders selected variant imageUrl as hero image on Base and Fashion product pages", () => {
    const prod = {
      id: "p-var",
      name: "Adire Set",
      slug: "adire-set",
      priceKobo: "2500000",
      category: "Sets",
      description: "Two-piece",
      stockOnHand: 4,
      stockReserved: 0,
      trackStock: true,
      isOutOfStockManual: false,
      lowStockThreshold: 2,
      images: [{ url: "https://example.com/default.jpg" }],
      variants: [
        {
          id: "v-img",
          title: "Indigo / L",
          priceKobo: "2700000",
          stockOnHand: 2,
          stockReserved: 0,
          imageUrl: "https://example.com/indigo-variant.jpg",
          options: { Color: "Indigo", Size: "L" },
        },
      ],
    };

    const baseHtml = renderToStaticMarkup(
      React.createElement(StorefrontProductClient, {
        businessName: "Amara",
        storeSlug: "amara",
        product: prod,
      })
    );
    expect(baseHtml).toContain("https://example.com/indigo-variant.jpg");
    expect(baseHtml).toContain("27,000");

    const fashionHtml = renderToStaticMarkup(
      React.createElement(FashionStorefrontProduct, {
        businessName: "Amara",
        storeSlug: "amara",
        product: prod,
      })
    );
    expect(fashionHtml).toContain("https://example.com/indigo-variant.jpg");
    expect(fashionHtml).toContain("27,000");
  });
});
