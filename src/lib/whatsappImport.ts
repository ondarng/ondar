export interface ParsedWhatsappProduct {
  name: string;
  priceNaira: number;
  stockOnHand: number;
}

/**
 * Parses a pasted WhatsApp price list / broadcast / catalog text into structured products.
 * Supports formats like:
 * - "Canvas Tote Bag - ₦12,500"
 * - "1. Ankara Dress — N25,000 (5)"
 * - "• Leather Slides | 18000 | 3 left"
 * - "Sneakers ₦35,000 x 4"
 */
export function parseWhatsappProductList(raw: string): ParsedWhatsappProduct[] {
  if (!raw || typeof raw !== "string") return [];

  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const results: ParsedWhatsappProduct[] = [];

  for (const line of lines) {
    // Strip leading bullets or numbering ("1.", "1)", "-", "•", "*")
    const cleaned = line
      .replace(/^(?:[\u2022•\-\*]|\d+[\.\)])\s*/, "")
      .trim();

    if (!cleaned) continue;

    // Extract optional stock count: "(5)", "x 5", "5 left", "qty 5", "qty: 5"
    let stockOnHand = 10;
    let withoutStock = cleaned;

    const parenStock = withoutStock.match(/\((\d+)\)\s*$/);
    const leftStock = withoutStock.match(/(?:\||,|\-)?\s*(\d+)\s*(?:left|in stock|pcs|pieces)\s*$/i);
    const xStock = withoutStock.match(/\s+[x×]\s*(\d+)\s*$/i);
    const qtyStock = withoutStock.match(/(?:\||,|\-)?\s*qty[:\s]+(\d+)\s*$/i);

    if (parenStock) {
      stockOnHand = Math.max(0, parseInt(parenStock[1], 10));
      withoutStock = withoutStock.slice(0, parenStock.index).trim();
    } else if (leftStock) {
      stockOnHand = Math.max(0, parseInt(leftStock[1], 10));
      withoutStock = withoutStock.slice(0, leftStock.index).trim();
    } else if (xStock) {
      stockOnHand = Math.max(0, parseInt(xStock[1], 10));
      withoutStock = withoutStock.slice(0, xStock.index).trim();
    } else if (qtyStock) {
      stockOnHand = Math.max(0, parseInt(qtyStock[1], 10));
      withoutStock = withoutStock.slice(0, qtyStock.index).trim();
    }

    // Match price at the end: ₦12,500 | N12,500 | NGN 12500 | 12,500 | 12500
    const priceMatch = withoutStock.match(
      /(?:[-–—|:]\s*|\s+)(?:₦|NGN\s*|N(?=\d))?(\d[\d,]*(?:\.\d{1,2})?)\s*$/i
    );

    if (!priceMatch) continue;

    const priceNum = parseFloat(priceMatch[1].replace(/,/g, ""));
    if (!Number.isFinite(priceNum) || priceNum <= 0) continue;

    const name = withoutStock
      .slice(0, priceMatch.index)
      .replace(/[-–—|:,]+$/, "")
      .trim();

    if (!name) continue;

    results.push({
      name,
      priceNaira: Math.round(priceNum),
      stockOnHand,
    });
  }

  return results;
}
