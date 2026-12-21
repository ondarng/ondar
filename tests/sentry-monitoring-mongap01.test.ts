import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const mockCaptureException = vi.fn();

vi.mock("@sentry/nextjs", () => ({
  captureException: (...args: unknown[]) => mockCaptureException(...args),
}));

vi.mock("@/lib/auth", () => ({
  getCurrentMerchant: vi.fn(async () => ({ id: "merch_1", email: "m@ondar.ng" })),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    product: {
      findFirst: vi.fn(async () => null),
      create: vi.fn(async () => {
        throw new Error("DB connection lost");
      }),
    },
  },
}));

import { POST as createProductPost } from "@/app/api/products/route";

describe("MON-GAP-01 Sentry monitoring & PII scrubbing", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("reports 500 in POST /api/products to Sentry.captureException without request body data", async () => {
    const req = new NextRequest("http://localhost/api/products", {
      method: "POST",
      body: JSON.stringify({
        name: "Secret Product",
        priceNaira: "5000",
        stockOnHand: 10,
      }),
    });
    vi.spyOn(req, "json").mockRejectedValueOnce(new Error("DB connection lost"));

    const res = await createProductPost(req);
    expect(res.status).toBe(500);
    expect(mockCaptureException).toHaveBeenCalledTimes(1);
    const [, context] = mockCaptureException.mock.calls[0];
    expect(JSON.stringify(context || {})).not.toContain("Secret Product");
  });
});
