const KNOWN_SOURCE_MAP: Array<{ exact: string[]; includes: string[]; label: string }> = [
  { exact: ["ig"], includes: ["instagram"], label: "Instagram" },
  { exact: ["wa"], includes: ["whatsapp", "wa.me"], label: "WhatsApp" },
  { exact: ["tt"], includes: ["tiktok"], label: "TikTok" },
  { exact: ["x"], includes: ["twitter", "t.co", "x.com"], label: "X (Twitter)" },
  { exact: [], includes: ["google"], label: "Google" },
  { exact: ["fb"], includes: ["facebook", "fb.me"], label: "Facebook" },
  { exact: ["yt"], includes: ["youtube", "youtu.be"], label: "YouTube" },
  { exact: ["li"], includes: ["linkedin", "lnkd.in"], label: "LinkedIn" },
];

function normalizeKnownLabel(raw: string): string | null {
  const lower = raw.trim().toLowerCase();
  for (const entry of KNOWN_SOURCE_MAP) {
    if (
      entry.exact.some((token) => lower === token) ||
      entry.includes.some((token) => lower === token || lower.includes(token))
    ) {
      return entry.label;
    }
  }
  return null;
}

/**
 * Categorize a raw HTTP referrer URL into a human-friendly acquisition channel.
 */
export function categorizeReferrer(rawReferrer: string | null | undefined): string {
  if (!rawReferrer || typeof rawReferrer !== "string") {
    return "Direct";
  }

  const trimmed = rawReferrer.trim().toLowerCase();
  if (!trimmed || trimmed === "null" || trimmed === "undefined") {
    return "Direct";
  }

  try {
    const url = new URL(trimmed.startsWith("http") ? trimmed : `https://${trimmed}`);
    const host = url.hostname.toLowerCase();

    if (host.includes("ondar.ng") || host === "localhost" || host === "127.0.0.1") {
      return "Direct";
    }

    const known = normalizeKnownLabel(host);
    if (known) return known;

    return host.replace(/^www\./, "");
  } catch {
    const known = normalizeKnownLabel(trimmed);
    return known || "Direct";
  }
}

/**
 * Resolve visitor acquisition source, prioritizing explicit UTM source over HTTP referrer.
 */
export function categorizeTrafficSource(
  rawReferrer: string | null | undefined,
  utmSource: string | null | undefined
): string {
  if (utmSource && typeof utmSource === "string") {
    const cleanUtm = utmSource.trim();
    if (cleanUtm) {
      const known = normalizeKnownLabel(cleanUtm);
      if (known) return known;
      return cleanUtm.charAt(0).toUpperCase() + cleanUtm.slice(1, 40);
    }
  }

  return categorizeReferrer(rawReferrer);
}
