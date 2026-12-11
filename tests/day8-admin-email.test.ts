import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const { mockIsAdminAuth, mockMerchantFindMany } = vi.hoisted(() => ({
  mockIsAdminAuth: vi.fn(),
  mockMerchantFindMany: vi.fn(),
}));

vi.mock("@/lib/adminAuth", () => ({
  isAdminAuthenticated: mockIsAdminAuth,
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    merchant: {
      findMany: mockMerchantFindMany,
    },
  },
}));

import { POST as postAdminEmail } from "@/app/api/admin/email/route";
import { buildAdminBroadcastEmail } from "@/lib/adminEmailTemplates";

describe("Admin Merchant Support & Broadcast Email", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockIsAdminAuth.mockResolvedValue(true);
    process.env.RESEND_API_KEY = "re_test_123";
  });

  it("rejects unauthenticated requests with 401", async () => {
    mockIsAdminAuth.mockResolvedValue(false);
    const res = await postAdminEmail(
      new NextRequest("http://localhost/api/admin/email", {
        method: "POST",
        body: JSON.stringify({ subject: "Hi", body: "Hello" }),
      })
    );
    expect(res.status).toBe(401);
  });

  it("escapes HTML in email body and interpolates {{storeName}} and {{storeUrl}}", () => {
    const built = buildAdminBroadcastEmail({
      subject: "Hello {{storeName}}",
      heading: "Welcome {{storeName}}",
      body: "Visit {{storeUrl}} <script>alert(1)</script>",
      ctaLabel: "Open",
      ctaUrl: "https://ondar.ng/dashboard",
      storeName: "Ada & Co",
      storeUrl: "https://ada.ondar.ng",
    });

    expect(built.subject).toBe("Hello Ada & Co");
    expect(built.html).toContain("Welcome Ada &amp; Co");
    expect(built.html).toContain("https://ada.ondar.ng");
    expect(built.html).not.toContain("<script>");
    expect(built.html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(built.html).toContain("support@ondar.ng");
  });

  it("sends test email with reply_to support@ondar.ng", async () => {
    const fetchSpy = vi.fn(async () => new Response(JSON.stringify({ id: "em_1" }), { status: 200 }));
    vi.stubGlobal("fetch", fetchSpy);

    const res = await postAdminEmail(
      new NextRequest("http://localhost/api/admin/email", {
        method: "POST",
        body: JSON.stringify({
          mode: "test",
          testEmail: "founder@ondar.ng",
          subject: "Hello {{storeName}}",
          body: "Checking in on you.",
        }),
      })
    );

    expect(res.status).toBe(200);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [, init] = fetchSpy.mock.calls[0] as unknown as [string, RequestInit];
    const payload = JSON.parse(String(init.body));
    expect(payload.to).toEqual(["founder@ondar.ng"]);
    expect(payload.reply_to).toBe("support@ondar.ng");
    expect(payload.subject).toBe("[TEST] Hello Sample Store");
  });

  it("broadcasts only to matching audience and personalizes per merchant", async () => {
    const fetchSpy = vi.fn(async () => new Response(JSON.stringify({ id: "em_2" }), { status: 200 }));
    vi.stubGlobal("fetch", fetchSpy);

    mockMerchantFindMany.mockResolvedValue([
      {
        id: "m1",
        email: "completed@example.com",
        onboardingState: "COMPLETED",
        plan: "TRIAL",
        trialEndsAt: new Date(Date.now() + 5 * 86400_000),
        paidUntil: null,
        businessProfile: { businessName: "Zara Bags", slug: "zara-bags" },
      },
      {
        id: "m2",
        email: "pending@example.com",
        onboardingState: "IN_PROGRESS",
        plan: "TRIAL",
        trialEndsAt: new Date(Date.now() + 5 * 86400_000),
        paidUntil: null,
        businessProfile: { businessName: "Halfway Shop", slug: "halfway" },
      },
    ]);

    const res = await postAdminEmail(
      new NextRequest("http://localhost/api/admin/email", {
        method: "POST",
        body: JSON.stringify({
          mode: "broadcast",
          audience: "completed",
          subject: "Hi {{storeName}}",
          body: "Your link is {{storeUrl}}",
        }),
      })
    );

    const data = await res.json();
    expect(res.status).toBe(200);
    expect(data.sentCount).toBe(1);
    expect(data.totalTargeted).toBe(1);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [, init] = fetchSpy.mock.calls[0] as unknown as [string, RequestInit];
    const payload = JSON.parse(String(init.body));
    expect(payload.to).toEqual(["completed@example.com"]);
    expect(payload.subject).toBe("Hi Zara Bags");
  });

  it("allows choosing custom fromEmail and replyTo and rejects invalid fromEmail", async () => {
    const fetchSpy = vi.fn(async () => new Response(JSON.stringify({ id: "em_3" }), { status: 200 }));
    vi.stubGlobal("fetch", fetchSpy);

    const res = await postAdminEmail(
      new NextRequest("http://localhost/api/admin/email", {
        method: "POST",
        body: JSON.stringify({
          mode: "test",
          testEmail: "founder@ondar.ng",
          fromEmail: "Ondar <noreply@ondar.ng>",
          replyTo: "hello@ondar.ng",
          subject: "Hello",
          body: "Custom sender test",
        }),
      })
    );

    expect(res.status).toBe(200);
    const [, init] = fetchSpy.mock.calls[0] as unknown as [string, RequestInit];
    const payload = JSON.parse(String(init.body));
    expect(payload.from).toBe("Ondar <noreply@ondar.ng>");
    expect(payload.reply_to).toBe("hello@ondar.ng");

    const badRes = await postAdminEmail(
      new NextRequest("http://localhost/api/admin/email", {
        method: "POST",
        body: JSON.stringify({
          mode: "test",
          testEmail: "founder@ondar.ng",
          fromEmail: "not-an-email",
          subject: "Hello",
          body: "Bad sender",
        }),
      })
    );
    expect(badRes.status).toBe(400);
  });
});
