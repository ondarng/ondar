import { describe, it, expect } from "vitest";
import { categorizeReferrer, categorizeTrafficSource } from "@/lib/traffic";

describe("traffic source categorization", () => {
  it("categorizes known social and search referrers", () => {
    expect(categorizeReferrer("https://l.instagram.com/")).toBe("Instagram");
    expect(categorizeReferrer("https://t.co/abc123")).toBe("X (Twitter)");
    expect(categorizeReferrer("https://wa.me/2347070911530")).toBe("WhatsApp");
    expect(categorizeReferrer("https://www.tiktok.com/@ondar")).toBe("TikTok");
    expect(categorizeReferrer("https://www.google.com.ng/search?q=ondar")).toBe("Google");
    expect(categorizeReferrer("")).toBe("Direct");
    expect(categorizeReferrer("https://ondar.ng/register")).toBe("Direct");
  });

  it("prioritizes utm_source over referrer", () => {
    expect(categorizeTrafficSource("", "x")).toBe("X (Twitter)");
    expect(categorizeTrafficSource("", "instagram")).toBe("Instagram");
    expect(categorizeTrafficSource("https://google.com", "whatsapp")).toBe("WhatsApp");
    expect(categorizeTrafficSource("", "newsletter")).toBe("Newsletter");
  });
});
