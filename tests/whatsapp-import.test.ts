import { describe, it, expect } from "vitest";
import { parseWhatsappProductList } from "@/lib/whatsappImport";

describe("parseWhatsappProductList", () => {
  it("parses common Nigerian WhatsApp price list formats", () => {
    const input = `
      Our new arrivals:
      1. Canvas Tote Bag - ₦12,500 (5)
      • Leather Slides | N18,000 | 3 left
      Ankara Wrap Dress — 25000 x 4
      Sneakers NGN 35,000
    `;

    const parsed = parseWhatsappProductList(input);
    expect(parsed).toEqual([
      { name: "Canvas Tote Bag", priceNaira: 12500, stockOnHand: 5 },
      { name: "Leather Slides", priceNaira: 18000, stockOnHand: 3 },
      { name: "Ankara Wrap Dress", priceNaira: 25000, stockOnHand: 4 },
      { name: "Sneakers", priceNaira: 35000, stockOnHand: 10 },
    ]);
  });

  it("ignores empty lines and headers without prices", () => {
    expect(parseWhatsappProductList("Price list\n\nThank you!")).toEqual([]);
  });
});
