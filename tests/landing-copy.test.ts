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

    // Sandbox check: no live /s/kriss link or real wa.me redirect in walkthrough
    expect(demoHtml).not.toContain("/s/kriss");
    expect(demoHtml).not.toContain("wa.me/2347070911530");
    expect(demoHtml).toContain("Sample data");

    expect(html).toContain("Amara Studio");
    expect(html).toContain("0123456789");
    expect(html).toContain("Sample data");
    expect(html).toContain("© 2026 Ondar.");
    expect(html).not.toContain("Ondar Technologies Ltd");

    expect(html).toContain("Share one link on all of them");
    expect(html).not.toContain("Works seamlessly with your channels");

    expect(html).toContain("Fewer");
    expect(html).toContain("sorry, it&#x27;s gone");
    expect(html).not.toContain("Eliminates");

    // Step 03 & jargon replacements
    expect(html).toContain("Debt Book");
    expect(html).toContain("Storefront &amp; DM orders");
    expect(html).not.toContain("100% accurate");
    expect(html).toContain("Never sell the same item twice");
    expect(html).toContain("Your customers pay you directly");
    expect(html).not.toContain("Atomic stock reservation");
    expect(html).not.toContain("Zero custody settlement");
    expect(html).not.toContain("Instant liquidity");
    expect(html).not.toContain("Zero escrow");
    expect(html).not.toContain("Commerce operating system");

    // Templates & analytics collapsed behind See more
    expect(html).toContain("See more: storefront templates &amp; analytics");
    expect(html).not.toContain("5 industry templates");

    // All FAQ answers render in SSR HTML (for mobile and no-JS crawlers)
    expect(html).toContain("Straight to your bank account.");
    expect(html).toContain("3-day grace period");
    expect(html).toContain("your data is always yours to export");
    expect(html).toContain("Yes, any time.");
    expect(html).toContain("Sellers who run everything alone");

    // Built by section & footer additions
    expect(html).toContain("Built by");
    expect(html).toContain("Founder photo placeholder");
    expect(html).not.toContain("<blockquote");
    expect(html).toContain("support@ondar.ng");
    expect(html).toContain("Built in Enugu by Caleb.");
    expect(html).toContain("Instagram");
    expect(html).toContain("TikTok");
  });

  it("labels analytics mockup traffic sources cleanly and marks sample data", () => {
    const html = renderToStaticMarkup(React.createElement(AnalyticsPreviewFrame));
    expect(html).toContain("Sample data");
    expect(html).toContain("Instagram");
    expect(html).toContain("WhatsApp");
    expect(html).toContain("TikTok");
    expect(html).toContain("Direct");
  });
});
