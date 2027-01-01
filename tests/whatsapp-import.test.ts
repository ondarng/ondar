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

  it("parses real WhatsApp group chat exports with timestamps, k-shorthand, and multi-line captions", () => {
    const chatExport = `
[8/22/26, 7:43:23 PM] Denzee.Co: Order above 30k Free delivery
[12/1/26, 5:01:51 PM] Denzee.Co: <image omitted> SPIDER CROCS
PRICE: ₦ 40,000
SIZE: 40 - 45
[12/8/26, 9:59:17 AM] Denzee.Co: <image omitted> 32k quality baggy jeans
[12/25/26, 11:29:42 AM] Denzee.Co: <video omitted> Diesel trendy shirt
23k only
[11/25/26, 5:43:48 PM] Denzee.Co: [Forwarded] <video omitted> Luxury Polo
12,000✅✅ instead of 15,000❌❌
`;
    const parsed = parseWhatsappProductList(chatExport);
    expect(parsed).toEqual([
      { name: "SPIDER CROCS", priceNaira: 40000, stockOnHand: 10 },
      { name: "quality baggy jeans", priceNaira: 32000, stockOnHand: 10 },
      { name: "Diesel trendy shirt", priceNaira: 23000, stockOnHand: 10 },
      { name: "Luxury Polo", priceNaira: 12000, stockOnHand: 10 },
    ]);
  });
});
