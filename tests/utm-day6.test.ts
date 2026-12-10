import { describe, it, expect } from "vitest";
import { buildRegisterHref, extractUtmFromSearch, sanitizeAttribution } from "@/lib/utm";

describe("Day 6 UTM attribution helpers", () => {
  it("extracts utm_source, utm_medium, utm_campaign and referrer", () => {
    const res = extractUtmFromSearch(
      "?utm_source=instagram&utm_medium=bio&utm_campaign=december_launch",
      "https://instagram.com/"
    );
    expect(res).toEqual({
      utmSource: "instagram",
      utmMedium: "bio",
      utmCampaign: "december_launch",
      signupReferrer: "https://instagram.com/",
    });
  });

  it("forwards UTMs and referrer to /register while preserving slug", () => {
    const href = buildRegisterHref(
      "?utm_source=tiktok&utm_medium=video&utm_campaign=lagos",
      "https://tiktok.com/@ondar",
      { slug: "amaka-beauty" }
    );
    const parsed = new URL(href, "https://ondar.ng");
    expect(parsed.pathname).toBe("/register");
    expect(parsed.searchParams.get("slug")).toBe("amaka-beauty");
    expect(parsed.searchParams.get("utm_source")).toBe("tiktok");
    expect(parsed.searchParams.get("utm_medium")).toBe("video");
    expect(parsed.searchParams.get("utm_campaign")).toBe("lagos");
    expect(parsed.searchParams.get("ref")).toBe("https://tiktok.com/@ondar");
  });

  it("truncates and sanitizes server-side attribution fields", () => {
    const res = sanitizeAttribution({
      utmSource: "  google  ",
      utmMedium: "",
      utmCampaign: "x".repeat(200),
      signupReferrer: "https://example.com/a",
    });
    expect(res.utmSource).toBe("google");
    expect(res.utmMedium).toBeNull();
    expect(res.utmCampaign?.length).toBe(120);
    expect(res.signupReferrer).toBe("https://example.com/a");
  });
});
