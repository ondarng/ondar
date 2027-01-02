import { NextRequest, NextResponse } from "next/server";
import { getCurrentMerchant } from "@/lib/auth";

type DescriptionTone = "convincing" | "luxury" | "streetwear" | "bullets";

function buildDeterministicDescription(
  productName: string,
  category: string,
  hint: string,
  tone: DescriptionTone
): string {
  const name = productName.trim() || "this item";
  const catNote = category ? ` in our ${category} collection` : "";
  const hintNote = hint ? ` (${hint})` : "";

  if (tone === "bullets") {
    return [
      `<p><b>${name}</b>${hintNote} — crafted for everyday comfort and lasting quality.</p>`,
      `<ul>`,
      `<li><b>Quality Finish:</b> Carefully selected materials built for regular wear and use.</li>`,
      `<li><b>Ready to Ship:</b> Packed fresh and dispatched promptly once your order is confirmed.</li>`,
      `<li><b>Easy Ordering:</b> Secure your piece now before stock runs out.</li>`,
      `</ul>`,
    ].join("");
  }

  if (tone === "luxury") {
    return [
      `<p>Elevate your wardrobe with <b>${name}</b>${catNote}${hintNote}. Designed with clean lines and refined attention to detail for effortless sophistication.</p>`,
      `<ul>`,
      `<li><b>Refined Craft:</b> Premium look and feel made to stand out.</li>`,
      `<li><b>Versatile Styling:</b> Pairs seamlessly from daywear to evening occasions.</li>`,
      `</ul>`,
    ].join("");
  }

  if (tone === "streetwear") {
    return [
      `<p>Step out clean in <b>${name}</b>${hintNote}. Made for bold everyday fits without compromising comfort.</p>`,
      `<ul>`,
      `<li><b>Standout Fit:</b> Sharp silhouette that levels up any outfit.</li>`,
      `<li><b>Limited Drop:</b> Grab yours while your size is still in stock.</li>`,
      `</ul>`,
    ].join("");
  }

  return [
    `<p>Meet <b>${name}</b>${catNote}${hintNote} — a reliable favorite built for daily use, great value, and clean style.</p>`,
    `<ul>`,
    `<li><b>Dependable Quality:</b> Checked carefully before dispatch so you get exact value for your money.</li>`,
    `<li><b>Fast Dispatch:</b> Reserve your stock now and get quick delivery or pickup.</li>`,
    `</ul>`,
  ].join("");
}

function sanitizeAiHtml(raw: string): string {
  const stripped = raw
    .replace(/```html|```/gi, "")
    .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
    .trim();
  if (!stripped) return "";
  if (!stripped.includes("<")) {
    return `<p>${stripped}</p>`;
  }
  return stripped;
}

export async function POST(req: NextRequest) {
  const merchant = await getCurrentMerchant();
  if (!merchant) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const productName = typeof body?.productName === "string" ? body.productName.trim() : "";
    const category = typeof body?.category === "string" ? body.category.trim() : "";
    const hint = typeof body?.hint === "string" ? body.hint.trim().slice(0, 200) : "";
    const rawTone = typeof body?.tone === "string" ? body.tone : "convincing";
    const tone: DescriptionTone = (
      ["convincing", "luxury", "streetwear", "bullets"] as const
    ).includes(rawTone as DescriptionTone)
      ? (rawTone as DescriptionTone)
      : "convincing";

    if (!productName) {
      return NextResponse.json(
        { error: "Enter a product name first so AI knows what to describe." },
        { status: 400 }
      );
    }

    const toneGuidance =
      tone === "luxury"
        ? "Tone: refined, aspirational, luxury editorial."
        : tone === "streetwear"
        ? "Tone: confident, modern streetwear drop energy."
        : tone === "bullets"
        ? "Format: 1 crisp intro sentence + 3–4 short scannable bullet points."
        : "Tone: warm, clear, high-converting Nigerian online store copy.";

    const prompt = [
      `Write a concise, convincing product description for a Nigerian online store product.`,
      `Product Name: ${productName}`,
      category ? `Category: ${category}` : "",
      hint ? `Merchant notes/details: ${hint}` : "",
      toneGuidance,
      `Rules:`,
      `- Output ONLY clean HTML using <p>, <b>, and <ul><li> tags (no markdown asterisks, no <h1>, no emojis overload).`,
      `- Keep it under 75 words so mobile shoppers read it in 5 seconds.`,
      `- Do NOT invent fake discounts, fake warranties, or fake fabric percentages not in the notes.`,
    ]
      .filter(Boolean)
      .join("\n");

    const groqKey = process.env.GROQ_API_KEY?.trim();
    if (groqKey) {
      try {
        const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${groqKey}`,
          },
          body: JSON.stringify({
            model: "llama-3.3-70b-versatile",
            temperature: 0.5,
            messages: [
              {
                role: "system",
                content: "You are an expert e-commerce copywriter for Nigerian online brands. Return only clean HTML (<p>, <b>, <ul>, <li>).",
              },
              { role: "user", content: prompt },
            ],
          }),
        });
        if (res.ok) {
          const json = await res.json();
          const text = json?.choices?.[0]?.message?.content || "";
          const html = sanitizeAiHtml(text);
          if (html) {
            return NextResponse.json({ descriptionHtml: html, usedAi: true });
          }
        }
      } catch (err) {
        console.warn("Groq description fallback:", err);
      }
    }

    const geminiKey = process.env.GEMINI_API_KEY?.trim();
    if (geminiKey) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
            geminiKey
          )}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [{ role: "user", parts: [{ text: prompt }] }],
              generationConfig: { temperature: 0.5 },
            }),
          }
        );
        if (res.ok) {
          const json = await res.json();
          const text = json?.candidates?.[0]?.content?.parts?.[0]?.text || "";
          const html = sanitizeAiHtml(text);
          if (html) {
            return NextResponse.json({ descriptionHtml: html, usedAi: true });
          }
        }
      } catch (err) {
        console.warn("Gemini description fallback:", err);
      }
    }

    return NextResponse.json({
      descriptionHtml: buildDeterministicDescription(productName, category, hint, tone),
      usedAi: false,
    });
  } catch (err) {
    console.error("AI description error:", err);
    return NextResponse.json(
      { error: "Could not generate description right now." },
      { status: 500 }
    );
  }
}
