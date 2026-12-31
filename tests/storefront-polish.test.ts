import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, it, expect, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/s/test-store",
}));

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: any) =>
    React.createElement("a", { href: typeof href === "string" ? href : "/", ...props }, children),
}));

import {
  StorefrontCatalogClient,
  type CatalogProduct,
} from "@/components/storefront/customer/StorefrontCatalogClient";
import { StorefrontProductClient } from "@/components/storefront/customer/StorefrontProductClient";
import { StorefrontCartClient } from "@/components/storefront/customer/StorefrontCartClient";
import { StorefrontCheckoutClient } from "@/components/storefront/customer/StorefrontCheckoutClient";
import { StorefrontOrderClient } from "@/components/storefront/customer/StorefrontOrderClient";
import { generateShopperDeliverySummary } from "@/lib/shipping";
import { resolveStorefrontAccent } from "@/lib/storefrontTheme";

function makeProducts(count: number, withVariants = false): CatalogProduct[] {
  return Array.from({ length: count }, (_, i) => {
    const idx = i + 1;
    return {
      id: `prod-${idx}`,
      slug: `product-${idx}`,
      name: `Sample Product ${idx} With A Slightly Longer Title For Wrapping`,
      description: `Description ${idx}`,
      priceKobo: String(500_000 + idx * 10_000),
      category: idx % 2 === 0 ? "General" : "Bags",
      stockOnHand: 10,
      stockReserved: 0,
      trackStock: true,
      isOutOfStockManual: false,
      lowStockThreshold: 3,
      images: [{ url: `https://example.com/p-${idx}.jpg` }],
      variants: withVariants
        ? [
            {
              id: `v-${idx}-1`,
              title: "Black / Medium",
              priceKobo: String(550_000),
              stockOnHand: 5,
              stockReserved: 0,
              options: { Color: "Black", Size: "M" },
            },
          ]
        : [],
    };
  });
}

describe("Storefront Default Template Polish (P0 & P1)", () => {
  it("resolves AA contrast accent theme with neutral dark fallback", () => {
    const fallback = resolveStorefrontAccent(null);
    expect(fallback.accentHex).toBe("#14110F");
    expect(fallback.accentTextHex).toBe("#FFFFFF");

    const brightYellow = resolveStorefrontAccent("#FFDD00");
    expect(brightYellow.accentTextHex).toBe("#14110F");
  });

  it("uses shopper-friendly delivery summary with or without configured states", () => {
    const noStates = generateShopperDeliverySummary(true, false, [], "Enugu", "Enugu");
    expect(noStates).not.toMatch(/no states have been added/i);
    expect(noStates).toContain("Enugu & Environs");

    const disabled = generateShopperDeliverySummary(false, false, [], "Enugu", "Enugu");
    expect(disabled).toBe("Ask the seller about delivery.");

    const configured = generateShopperDeliverySummary(
      true,
      true,
      [
        {
          id: "r1",
          state: "Lagos",
          deliveryName: "Lagos",
          isFree: false,
          feeKobo: 200000,
          feeNaira: 2000,
          overrides: [],
        },
      ],
      "Ikeja",
      "Lagos"
    );
    expect(configured).toContain("Delivery across Lagos.");
    expect(configured).toContain("Free pickup in Ikeja, Lagos.");
  });

  it("renders StorefrontCatalogClient with 0 products and 50 products, banner image, social icons, and Store policy footer", () => {
    const emptyHtml = renderToStaticMarkup(
      React.createElement(StorefrontCatalogClient, {
        businessName: "Ada Studio",
        storeSlug: "ada-studio",
        logoUrl: null,
        city: "Enugu",
        state: "Enugu",
        whatsappNumber: "+2348031112222",
        instagram: "adastudio",
        tiktok: "adastudio",
        products: makeProducts(0),
      })
    );
    expect(emptyHtml).toContain("AS");
    expect(emptyHtml).toContain("New collection arriving soon");
    expect(emptyHtml).toContain("Store policy");
    expect(emptyHtml).toContain("https://instagram.com/adastudio");
    expect(emptyHtml).not.toContain("WhatsApp seller");
    expect(emptyHtml).not.toContain("Pay by bank transfer");

    const fullHtml = renderToStaticMarkup(
      React.createElement(StorefrontCatalogClient, {
        businessName: "Ada Studio",
        storeSlug: "ada-studio",
        logoUrl: "https://example.com/logo.png",
        bannerImageUrl: "https://example.com/banner.jpg",
        brandColor: "#0B6B4B",
        city: "Enugu",
        state: "Enugu",
        whatsappNumber: "+2348031112222",
        products: makeProducts(50, true),
      })
    );
    expect(fullHtml).toContain("https://example.com/logo.png");
    expect(fullHtml).toContain("https://example.com/banner.jpg");
    expect(fullHtml).toContain("aspect-[4/5]");
    expect(fullHtml).toContain("object-cover");
    expect(fullHtml).toContain("Sample Product 50");
  });

  it("renders StorefrontProductClient with logo, variants, header Share, and hides General category", () => {
    const prod = makeProducts(1, true)[0];
    const htmlWithGeneral = renderToStaticMarkup(
      React.createElement(StorefrontProductClient, {
        businessName: "Ada Studio",
        storeSlug: "ada-studio",
        logoUrl: "https://example.com/logo.png",
        product: { ...prod, category: "General" },
      })
    );
    expect(htmlWithGeneral).toContain("https://example.com/logo.png");
    expect(htmlWithGeneral).toContain("aspect-[4/5]");
    expect(htmlWithGeneral).toContain("Black");
    expect(htmlWithGeneral).toContain("Color");
    expect(htmlWithGeneral).toContain("Select size");
    expect(htmlWithGeneral).toContain("Add to bag");
    expect(htmlWithGeneral).toContain("Buy now");
    expect(htmlWithGeneral).not.toContain("Share product card");
    expect(htmlWithGeneral).not.toContain(">General<");
    expect(htmlWithGeneral).not.toContain("Contact store on WhatsApp");

    const htmlNoLogo = renderToStaticMarkup(
      React.createElement(StorefrontProductClient, {
        businessName: "Ada Studio",
        storeSlug: "ada-studio",
        logoUrl: null,
        product: { ...prod, category: "Bags" },
      })
    );
    expect(htmlNoLogo).toContain("AS");
    expect(htmlNoLogo).toContain(">Bags<");
  });

  it("renders StorefrontCartClient with and without logo and shopper delivery text", () => {
    const html = renderToStaticMarkup(
      React.createElement(StorefrontCartClient, {
        businessName: "Ada Studio",
        storeSlug: "ada-studio",
        logoUrl: "https://example.com/logo.png",
        coveragePreview: "Delivery available in Enugu & Environs, or ask the seller about delivery.",
      })
    );
    expect(html).toContain("https://example.com/logo.png");
    expect(html).toContain("Enugu &amp; Environs");
    expect(html).not.toMatch(/no states have been added/i);

    const htmlNoLogo = renderToStaticMarkup(
      React.createElement(StorefrontCartClient, {
        businessName: "Ada Studio",
        storeSlug: "ada-studio",
        logoUrl: null,
      })
    );
    expect(htmlNoLogo).toContain("AS");
    expect(htmlNoLogo).toContain("Ask the seller about delivery.");
  });

  it("renders StorefrontCheckoutClient with optional tracking-link email, visible optional delivery note, collapsed promo, and Store policy footer", () => {
    const html = renderToStaticMarkup(
      React.createElement(StorefrontCheckoutClient, {
        businessName: "Ada Studio",
        storeSlug: "ada-studio",
        logoUrl: "https://example.com/logo.png",
        city: "Enugu",
        state: "Enugu",
        deliveryEnabled: true,
        pickupEnabled: true,
        shippingRates: [],
        directItem: {
          productId: "prod-1",
          name: "Red Leather Bag",
          priceKobo: 1_500_000,
          priceNaira: 15000,
          quantity: 1,
        },
      })
    );
    expect(html).toContain("https://example.com/logo.png");
    expect(html).toContain("to send your tracking code");
    expect(html).toContain("Recommended");
    expect(html).toContain("Your name");
    expect(html).toContain("WhatsApp phone number");
    expect(html).toContain("Delivery area");
    expect(html).toContain("Delivery address");
    expect(html).toContain("Delivery note");
    expect(html).toContain("Store Pickup (Free)");
    expect(html).toContain("Add note or promo code");
    expect(html).toContain("Order summary");
    expect(html).toContain("Pay ₦15,000 by bank transfer");
    expect(html).toContain("Store policy");
    expect(html).toContain("Recommended");
    expect(html).not.toContain("Checkout powered by ondar");
    expect(html).not.toContain("Required · for tracking link");
    expect(html).not.toContain("Enter promo code");
  });

  it("renders StorefrontOrderClient transfer and tracking layout matching ondar_storefront_simple.html", () => {
    const html = renderToStaticMarkup(
      React.createElement(StorefrontOrderClient, {
        businessName: "Amara Studio",
        storeSlug: "amara",
        brandColor: "#111827",
        city: "Lekki",
        state: "Lagos",
        initialOrder: {
          id: "ord_100",
          orderNumber: 4829,
          publicToken: "tok_4829",
          orderStatus: "AWAITING_PAYMENT",
          paymentStatus: "AWAITING_PAYMENT",
          customerName: "Chiamaka",
          customerPhone: "***000",
          deliveryType: "delivery",
          deliveryFeeKobo: "250000",
          deliveryArea: "Lekki / Victoria Island",
          deliveryState: "Lagos",
          deliveryAddress: null,
          subtotalKobo: "1850000",
          processingFeeKobo: "0",
          totalKobo: "2100000",
          paymentRoute: "BANK_TRANSFER",
          holdExpiresAt: new Date(Date.now() + 3600_000).toISOString(),
          createdAt: new Date().toISOString(),
          items: [
            {
              id: "line_1",
              name: "Everyday Structured Canvas Tote",
              priceKobo: "1850000",
              quantity: 1,
              lineTotal: "1850000",
            },
          ],
          bankDetails: {
            bankName: "Guaranty Trust Bank (GTBank)",
            accountNumber: "0123456789",
            accountName: "Amara Studio",
          },
        },
      })
    );

    expect(html).toContain("Transfer ₦21,000");
    expect(html).toContain("Guaranty Trust Bank (GTBank)");
    expect(html).toContain("0123456789");
    expect(html).toContain("I have sent the payment");
    expect(html).toContain("Buyer details (masked on public link)");
    expect(html).toContain("Copy order tracking link");
    expect(html).toContain("Back to Amara Studio");
  });
});
