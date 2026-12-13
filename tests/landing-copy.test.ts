import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("next/font/local", () => ({
  default: () => ({ variable: "--font-mock", className: "font-mock" }),
}));

import LandingPage from "@/app/page";
import { metadata } from "@/app/layout";
import { LiveAppDemo } from "@/components/landing/LiveAppDemo";
import { AnalyticsPreviewFrame } from "@/components/landing/AnalyticsPreviewFrame";

const EXPECTED_TAGLINE =
  "Ondar is the tool for sellers who do everything alone: a store link, every order, every customer, and who still owes you, in one place.";

describe("Landing page copy and mockup polish", () => {
  it("uses the single tagline across title, description, OpenGraph, Twitter, and footer", () => {
    expect((metadata.title as { default?: string })?.default).toBe(EXPECTED_TAGLINE);
    expect(metadata.description).toBe(EXPECTED_TAGLINE);
    expect(metadata.openGraph?.description).toBe(EXPECTED_TAGLINE);
    expect(metadata.twitter?.description).toBe(EXPECTED_TAGLINE);

    const html = renderToStaticMarkup(React.createElement(LandingPage));
    expect(html).toContain(EXPECTED_TAGLINE);
  });

  it("removes real bank details, Verified Store badge, and old phrases, and renders updated copy & FAQs", () => {
    const html = renderToStaticMarkup(React.createElement(LandingPage));
    const demoHtml = renderToStaticMarkup(React.createElement(LiveAppDemo));

    expect(html).not.toContain("2806");
    expect(html).not.toContain("Asiegbu");
    expect(demoHtml).not.toContain("2806");
    expect(demoHtml).not.toContain("Asiegbu");
    expect(demoHtml).not.toContain("Verified Store");

    expect(html).toContain("Amara Studio");
    expect(html).toContain("0123456789");
    expect(html).toContain("© 2026 Ondar.");
    expect(html).not.toContain("Ondar Technologies Ltd");

    expect(html).toContain("Share one link on all of them");
    expect(html).not.toContain("Works seamlessly with your channels");

    expect(html).toContain("Fewer");
    expect(html).toContain("sorry, it&#x27;s gone");
    expect(html).not.toContain("Eliminates");

    // All FAQ answers render in SSR HTML (for mobile and no-JS crawlers)
    expect(html).toContain("Straight to your bank account.");
    expect(html).toContain("3-day grace period");
    expect(html).toContain("your data is always yours to export");
    expect(html).toContain("Yes, any time.");
    expect(html).toContain("Sellers who run everything alone");

    // Built by section present, empty testimonial slot hidden
    expect(html).toContain("Built by");
    expect(html).toContain("Founder photo placeholder");
    expect(html).not.toContain("<blockquote");
  });

  it("labels analytics mockup traffic sources cleanly", () => {
    const html = renderToStaticMarkup(React.createElement(AnalyticsPreviewFrame));
    expect(html).toContain("Instagram");
    expect(html).toContain("WhatsApp");
    expect(html).toContain("TikTok");
    expect(html).toContain("Direct");
  });
});
