export interface UtmAttribution {
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  signupReferrer: string | null;
}

function cleanParam(val: unknown, maxLen: number): string | null {
  if (typeof val !== "string") return null;
  const trimmed = val.trim();
  return trimmed ? trimmed.slice(0, maxLen) : null;
}

/**
 * Extracts UTM parameters and referrer from a URL search string.
 */
export function extractUtmFromSearch(search: string, documentReferrer?: string): UtmAttribution {
  const params = new URLSearchParams(search.startsWith("?") ? search : `?${search}`);
  return {
    utmSource: cleanParam(params.get("utm_source"), 100),
    utmMedium: cleanParam(params.get("utm_medium"), 100),
    utmCampaign: cleanParam(params.get("utm_campaign"), 120),
    signupReferrer: cleanParam(params.get("ref") || documentReferrer, 500),
  };
}

/**
 * Builds a /register URL preserving utm_source, utm_medium, utm_campaign, and ref.
 */
export function buildRegisterHref(
  search: string,
  documentReferrer?: string,
  extraParams?: Record<string, string | undefined>
): string {
  const attr = extractUtmFromSearch(search, documentReferrer);
  const out = new URLSearchParams();

  if (extraParams) {
    for (const [k, v] of Object.entries(extraParams)) {
      if (v) out.set(k, v);
    }
  }
  if (attr.utmSource) out.set("utm_source", attr.utmSource);
  if (attr.utmMedium) out.set("utm_medium", attr.utmMedium);
  if (attr.utmCampaign) out.set("utm_campaign", attr.utmCampaign);
  if (attr.signupReferrer) out.set("ref", attr.signupReferrer);

  const qs = out.toString();
  return qs ? `/register?${qs}` : "/register";
}

/**
 * Sanitizes client-supplied attribution fields before storing on Merchant.
 */
export function sanitizeAttribution(body: Record<string, unknown>): UtmAttribution {
  return {
    utmSource: cleanParam(body?.utmSource, 100),
    utmMedium: cleanParam(body?.utmMedium, 100),
    utmCampaign: cleanParam(body?.utmCampaign, 120),
    signupReferrer: cleanParam(body?.signupReferrer, 500),
  };
}
