import { NextRequest, NextResponse } from "next/server";
import { getCurrentMerchant } from "@/lib/auth";
import { parseWhatsappProductList } from "@/lib/whatsappImport";

export interface AiParsedVariation {
  color: string;
  size: string;
  priceNaira: number;
  stockOnHand: number;
}

export interface AiParsedProduct {
  name: string;
  priceNaira: number;
  stockOnHand: number;
  variations: AiParsedVariation[];
}

const GEMINI_RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    products: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          name: { type: "STRING" },
          priceNaira: { type: "NUMBER" },
          stockOnHand: { type: "INTEGER" },
          variations: {
            type: "ARRAY",
            items: {
              type: "OBJECT",
              properties: {
                color: { type: "STRING" },
                size: { type: "STRING" },
                priceNaira: { type: "NUMBER" },
                stockOnHand: { type: "INTEGER" },
              },
              required: ["color", "size", "priceNaira", "stockOnHand"],
            },
          },
        },
        required: ["name", "priceNaira", "stockOnHand", "variations"],
      },
    },
  },
  required: ["products"],
};

function normalizeAiProducts(raw: unknown): AiParsedProduct[] {
  if (!Array.isArray(raw)) return [];
  const out: AiParsedProduct[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    const name = typeof rec.name === "string" ? rec.name.trim() : "";
    const price = Math.max(0, Math.round(Number(rec.priceNaira || 0)));
    if (!name || price <= 0) continue;

    const rawVars = Array.isArray(rec.variations) ? rec.variations : [];
    const variations: AiParsedVariation[] = [];
    for (const rv of rawVars) {
      if (!rv || typeof rv !== "object") continue;
      const vr = rv as Record<string, unknown>;
      const color = typeof vr.color === "string" ? vr.color.trim() : "";
      const size = typeof vr.size === "string" ? vr.size.trim() : "";
      if (!color && !size) continue;
      const vPrice = Math.max(0, Math.round(Number(vr.priceNaira || price)));
      const vStock = Math.max(0, Math.round(Number(vr.stockOnHand ?? 10)));
      variations.push({
        color,
        size,
        priceNaira: vPrice > 0 ? vPrice : price,
        stockOnHand: vStock,
      });
    }

    const stockOnHand =
      variations.length > 0
        ? variations.reduce((sum, v) => sum + v.stockOnHand, 0)
        : Math.max(0, Math.round(Number(rec.stockOnHand ?? 10)));

    out.push({
      name: name.slice(0, 100),
      priceNaira: price,
      stockOnHand,
      variations,
    });
  }
  return out;
}

export async function POST(req: NextRequest) {
  const merchant = await getCurrentMerchant();
  if (!merchant) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const text = typeof body?.text === "string" ? body.text.trim() : "";
    const mode = body?.mode === "whatsapp" ? "whatsapp" : "ai";

    if (!text) {
      return NextResponse.json(
        { error: "Please enter a product description or WhatsApp text." },
        { status: 400 }
      );
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (apiKey) {
      try {
        const clipped = text.slice(0, 35000);
        const systemInstruction =
          mode === "whatsapp"
            ? "Extract ONLY real products for sale from this Nigerian merchant's WhatsApp chat/price list. Ignore greetings, polls, delivery announcements, 'sold out' notices, 'order placed' updates, and system messages. Convert '25k' to 25000. If there is a sale price ('12,000 instead of 15,000' or '35,000 20,000'), use the active sale price (12000 or 20000). Expand explicit sizes/colours into individual variations; if no variants are mentioned, return variations: []. Default stockOnHand to 10 if unspecified."
            : "Parse this Nigerian merchant's natural-language product description into structured products with Naira prices (convert '15k' to 15000). When colours or sizes are mentioned (e.g. 'Black, White in M, L, 3XL where 3XL is 18k'), expand each combination into its own variation with its exact priceNaira and stockOnHand (default 10 if unspecified). If a product has no variants, return variations: [].";

        const geminiRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
            apiKey
          )}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [
                {
                  role: "user",
                  parts: [{ text: `${systemInstruction}\n\nINPUT:\n${clipped}` }],
                },
              ],
              generationConfig: {
                responseMimeType: "application/json",
                responseSchema: GEMINI_RESPONSE_SCHEMA,
                temperature: 0.1,
              },
            }),
          }
        );

        if (geminiRes.ok) {
          const geminiJson = await geminiRes.json();
          const rawJsonText =
            geminiJson?.candidates?.[0]?.content?.parts?.[0]?.text || "";
          if (rawJsonText) {
            const parsed = JSON.parse(rawJsonText);
            const products = normalizeAiProducts(parsed?.products);
            if (products.length > 0) {
              return NextResponse.json({ products, usedAi: true });
            }
          }
        }
      } catch (aiErr) {
        console.warn("Gemini AI parse fallback to regex:", aiErr);
      }
    }

    // Fallback to deterministic local parser
    const fallback = parseWhatsappProductList(text).map((p) => ({
      name: p.name,
      priceNaira: p.priceNaira,
      stockOnHand: p.stockOnHand,
      variations: [],
    }));
    return NextResponse.json({ products: fallback, usedAi: false });
  } catch (err) {
    console.error("AI product parse error:", err);
    return NextResponse.json(
      { error: "Could not parse products right now." },
      { status: 500 }
    );
  }
}
