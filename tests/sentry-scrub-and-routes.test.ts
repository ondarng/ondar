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
    customer: {
      findMany: vi.fn(async () => {
        throw new Error("DB error for ada@example.com phone 08012345678");
      }),
    },
  },
}));

import { scrubSentryEvent } from "@/lib/sentryScrub";
import { GET as customersGet } from "@/app/api/customers/route";

describe("MON-GAP-01 complete Sentry scrubbing & API route coverage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("scrubs PII from error messages, URLs, and breadcrumbs", () => {
    const scrubbed = scrubSentryEvent({
      message: "Failed for ada@example.com on 08012345678",
      exception: {
        values: [{ value: "Error for ada@example.com account 0123456789" }],
      },
      request: {
        url: "https://ondar.ng/api/orders/track/tok_secret?email=ada@example.com",
        query_string: "email=ada@example.com",
        data: { customerPhone: "08012345678" },
        headers: { cookie: "ondar_session=xyz" },
      },
      breadcrumbs: [
        {
          category: "fetch",
          message: "POST /api/orders?phone=08012345678",
          data: { url: "https://ondar.ng/api/orders?token=abc", body: "secret" },
        },
      ],
    });

    const serialized = JSON.stringify(scrubbed);
    expect(serialized).not.toContain("ada@example.com");
    expect(serialized).not.toContain("08012345678");
    expect(serialized).not.toContain("0123456789");
    expect(serialized).not.toContain("ondar_session=xyz");
    expect(serialized).not.toContain("token=abc");
  });

  it("routes unexpected 500 in GET /api/customers through handleApiError -> Sentry.captureException", async () => {
    const req = new NextRequest("http://localhost/api/customers");
    const res = await customersGet(req);
    expect(res.status).toBe(500);
    expect(mockCaptureException).toHaveBeenCalledTimes(1);
  });
});
