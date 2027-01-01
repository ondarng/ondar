export interface ParsedWhatsappProduct {
  name: string;
  priceNaira: number;
  stockOnHand: number;
}

const CHAT_HEADER_RE =
  /^(?:\[\d{1,2}\/\d{1,2}\/\d{2,4},\s+\d{1,2}:\d{2}(?::\d{2})?(?:\s*[AP]M)?\]|\d{1,2}\/\d{1,2}\/\d{2,4},\s+\d{1,2}:\d{2}(?:\s*[AP]M)?\s*-)\s*/i;

const NOISE_MESSAGE_RE =
  /\b(?:poll:|good morning|good afternoon|good pm|happy new month|happy boxing day|order placed|sold out|this message was deleted|wait-list|waitlist|free delivery|orders above|purchase item|above \d+k|free gift|outsourcing|installment|resell|created the group|joined via|changed the group|removed because|you were removed|end-to-end encrypted)\b/i;

function extractPricesNaira(text: string): number[] {
  const prices: number[] = [];
  // Match ₦ 40,000 | N12,500 | NGN 30,000 | 28k | 35,000
  const re = /(?:₦|NGN\s*|N(?=\d))?\s*(\d[\d,]*(?:\.\d{1,2})?)\s*(k)?\b/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const rawNum = parseFloat(m[1].replace(/,/g, ""));
    if (!Number.isFinite(rawNum) || rawNum <= 0) continue;
    const isK = Boolean(m[2]);
    const val = isK ? Math.round(rawNum * 1000) : Math.round(rawNum);
    // Filter out sizes/years/counts like "Size 40", "2026", "300 GSM", "2xl", "1 day"
    const after = text.slice(m.index + m[0].length, m.index + m[0].length + 12).toLowerCase();
    const before = text.slice(Math.max(0, m.index - 12), m.index).toLowerCase();
    if (!isK && val < 500) continue; // Nigerian prices in WhatsApp are >= ₦500 unless 'k'
    if (/^\s*(?:gsm|days?|hrs?|hours?|mins?|pcs|pieces|left|off|%)/i.test(after)) continue;
    if (/(?:size|waist|gsm)\s*[:\-]?\s*$/i.test(before)) continue;
    if (/^20\d{2}$/.test(String(val)) && !isK && !/[₦n]/i.test(m[0])) continue;
    prices.push(val);
  }
  return prices;
}

function cleanWhatsappText(s: string): string {
  return s
    .replace(/<(?:image|video|sticker|voice message|gif)\s+omitted>/gi, " ")
    .replace(/<album message>|<unknown message>|<message_history_notice message>/gi, " ")
    .replace(/\[Forwarded\]/gi, " ")
    .replace(/@\u2068?all\u2069?/gi, " ")
    .replace(/https?:\/\/\S+/gi, " ")
    .replace(/\b(?:only|each|boss(?:es)?|famz|sales price|price\s*:?|instead of|available as seen|available|screenshot.*$|send a dm.*$|place your orders.*$)\b/gi, " ")
    .replace(/[✅❌🔥🛒🛍️🚚🧡🫶😌😜🥶🥵💥👇☝️📌⭐⭐️🎁🎄]+/g, " ")
    .replace(/\s+/g, " ")
    .replace(/^[-–—|:.,\s]+|[-–—|:.,\s]+$/g, "")
    .trim();
}

function parseWhatsappChatExport(raw: string): ParsedWhatsappProduct[] {
  const lines = raw.split(/\r?\n/);
  const messages: string[] = [];
  let current = "";

  for (const line of lines) {
    if (CHAT_HEADER_RE.test(line)) {
      if (current.trim()) messages.push(current.trim());
      // Strip timestamp + "Sender:" prefix
      const withoutTs = line.replace(CHAT_HEADER_RE, "");
      const colonIdx = withoutTs.indexOf(": ");
      current = colonIdx >= 0 ? withoutTs.slice(colonIdx + 2) : withoutTs;
    } else if (current) {
      current += "\n" + line;
    }
  }
  if (current.trim()) messages.push(current.trim());

  const results: ParsedWhatsappProduct[] = [];
  const seen = new Set<string>();

  for (const msg of messages) {
    if (NOISE_MESSAGE_RE.test(msg)) continue;

    // Strip size ranges like "SIZE: 40 - 45" or "Size 30, 32, 34" before extracting prices
    const msgForPrice = msg.replace(/\bsize\s*[:\-]?\s*[\d,\s\-–—]+/gi, " ");
    const prices = extractPricesNaira(msgForPrice);
    if (prices.length === 0) continue;

    // If message has "12,000 instead of 15,000", prefer the first (sale) price; if "35,000 20,000" (old then new), pick the last
    const hasInsteadOf = /\binstead of\b/i.test(msg);
    const priceNaira = hasInsteadOf ? prices[0] : prices[prices.length - 1];
    if (!priceNaira || priceNaira < 500) continue;

    // Extract descriptive name: take lines, strip price tokens & noise, pick the best product line
    const candidateLines = msg
      .split(/\r?\n/)
      .map((l) =>
        cleanWhatsappText(
          l
            .replace(/(?:₦|NGN\s*|N(?=\d))?\s*\d[\d,]*(?:\.\d{1,2})?\s*k?\b/gi, " ")
            .replace(/\bsize\s*[:\-]?.*$/i, " ")
        )
      )
      .filter((l) => l.length >= 3 && !/^(?:ngn|only|my|for|the|and|with|dm|size)$/i.test(l));

    const name = candidateLines[0]?.slice(0, 80).trim();
    if (!name || name.length < 3) continue;

    const dedupeKey = `${name.toLowerCase()}::${priceNaira}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    results.push({
      name,
      priceNaira,
      stockOnHand: 10,
    });
  }

  return results;
}

/**
 * Parses a pasted WhatsApp price list, broadcast, or exported chat (.txt) into structured products.
 * Supports formats like:
 * - "Canvas Tote Bag - ₦12,500 (5)"
 * - "1. Ankara Dress — N25,000 (5)"
 * - "• Leather Slides | 18000 | 3 left"
 * - WhatsApp chat export lines: "[12/1/26, 5:01:51 PM] Store: <image omitted> SPIDER CROCS\nPRICE: ₦ 40,000"
 */
export function parseWhatsappProductList(raw: string): ParsedWhatsappProduct[] {
  if (!raw || typeof raw !== "string") return [];

  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  // If input looks like a WhatsApp chat export (has timestamped chat headers), use the chat export parser
  const chatHeaderCount = lines.filter((l) => CHAT_HEADER_RE.test(l)).length;
  if (chatHeaderCount >= 2) {
    return parseWhatsappChatExport(raw);
  }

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

    // Match price at the end: ₦12,500 | N12,500 | NGN 12500 | 12,500 | 12500 | 28k
    const priceMatch = withoutStock.match(
      /(?:[-–—|:]\s*|\s+)(?:₦\s*|NGN\s*|N(?=\d))?(\d[\d,]*(?:\.\d{1,2})?)\s*(k)?\s*$/i
    );

    if (!priceMatch) continue;

    const rawPriceNum = parseFloat(priceMatch[1].replace(/,/g, ""));
    const priceNum = priceMatch[2] ? rawPriceNum * 1000 : rawPriceNum;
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
