import { describe, expect, it } from "vitest";
import { formatTrackingCode, parseTrackingCode } from "@/lib/trackingCode";
import { buildCustomerOrderTrackingHtml } from "@/lib/orderEmails";

describe("Order tracking code rollout", () => {
  it("formats and parses tracking codes case-insensitively", () => {
    const code = formatTrackingCode(1005, "7f3a-99bc-1234");
    expect(code).toBe("OND-1005-7F3A");

    expect(parseTrackingCode("ond-1005-7f3a")).toEqual({
      kind: "code",
      orderNumber: 1005,
      tokenPrefix: "7F3A",
    });

    expect(parseTrackingCode("#1005-7f3a")).toEqual({
      kind: "code",
      orderNumber: 1005,
      tokenPrefix: "7F3A",
    });

    expect(parseTrackingCode("abc123def4567890")).toEqual({
      kind: "token",
      rawToken: "abc123def4567890",
    });
  });

  it("includes tracking code and track page link in customer order email", () => {
    const { html, text } = buildCustomerOrderTrackingHtml({
      toEmail: "buyer@example.com",
      storeName: "Amara Studio",
      orderNumber: 1005,
      totalKobo: BigInt(1500000),
      customerName: "Ada",
      deliveryType: "delivery",
      deliveryArea: "Lekki",
      trackingUrl: "https://ondar.ng/s/amara/order/7f3a-99bc",
      trackingCode: "OND-1005-7F3A",
      trackPageUrl: "https://ondar.ng/s/amara/track",
      paymentRoute: "BANK_TRANSFER",
    });

    expect(html).toContain("OND-1005-7F3A");
    expect(html).toContain("https://ondar.ng/s/amara/track");
    expect(text).toContain("Tracking Code: OND-1005-7F3A");
  });
});
