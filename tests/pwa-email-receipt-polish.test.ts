import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/holdExpiry", () => ({
  triggerLazyHoldRelease: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {},
}));

import manifest from "@/app/manifest";
import { buildCustomerOrderTrackingHtml } from "@/lib/orderEmails";
import { POST as createOrderPOST } from "@/app/api/orders/route";

describe("PWA manifest, mandatory customer email & tracking email", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("exposes a valid standalone PWA manifest", () => {
    const m = manifest();
    expect(m.name).toContain("Ondar");
    expect(m.display).toBe("standalone");
    expect(m.start_url).toBe("/dashboard");
    expect(Array.isArray(m.icons) && m.icons.length).toBeGreaterThan(0);
  });

  it("builds HTML-escaped customer tracking & receipt email", () => {
    const email = buildCustomerOrderTrackingHtml({
      toEmail: "ada@example.com",
      storeName: "Ada <Luxury> Store",
      orderNumber: 1042,
      totalKobo: BigInt(1500000),
      customerName: "Tolu <Buyer>",
      deliveryType: "delivery",
      deliveryArea: "Lekki",
      trackingUrl: "https://ada.ondar.ng/order/tok_123",
      paymentRoute: "BANK_TRANSFER",
      bankDetails: {
        bankName: "GTBank",
        accountNumber: "0123456789",
        accountName: "Ada Store",
      },
      itemSummaries: [{ name: "Silk Dress", quantity: 1 }],
    });

    expect(email.subject).toContain("#OND-1042");
    expect(email.html).toContain("https://ada.ondar.ng/order/tok_123");
    expect(email.html).toContain("Ada &lt;Luxury&gt; Store");
    expect(email.html).toContain("Tolu &lt;Buyer&gt;");
    expect(email.html).toContain("GTBank");
    expect(email.html).not.toContain("<Luxury>");
  });

  it("rejects POST /api/orders when customerEmail is missing or invalid", async () => {
    const req = new NextRequest("http://localhost/api/orders", {
      method: "POST",
      body: JSON.stringify({
        storeSlug: "ada",
        customerName: "Tolu",
        customerPhone: "08012345678",
        customerEmail: "",
        deliveryType: "pickup",
        items: [{ productId: "p1", quantity: 1 }],
      }),
    });

    const res = await createOrderPOST(req);
    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.error).toMatch(/email/i);
  });
});
