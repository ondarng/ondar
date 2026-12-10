import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/holdExpiry", () => ({
  releaseExpiredHolds: vi.fn().mockResolvedValue({
    releasedOrders: 2,
    releasedCustomLinks: 1,
  }),
}));

vi.mock("@/lib/paystack", () => ({
  resolveBankAccount: vi.fn().mockResolvedValue({
    account_name: "ADA OKAFOR",
    account_number: "0123456789",
  }),
  createPaystackSubaccount: vi.fn().mockResolvedValue({
    subaccount_code: "ACCT_new_123",
  }),
  updatePaystackSubaccount: vi.fn().mockResolvedValue({
    subaccount_code: "ACCT_existing_123",
  }),
  computeOndarCutKobo: vi.fn(() => BigInt(0)),
  initializePaystackTransaction: vi.fn(),
}));

const mockMerchantState = {
  id: "merch_1",
  email: "ada@example.com",
  passwordHash: "hashed",
  onboardingStep: 5,
  onboardingState: "COMPLETED",
  payoutReauthProofHash: null as string | null,
  payoutReauthExpiresAt: null as Date | null,
  businessProfile: {
    businessName: "Ada's Edit",
    slug: "adas-edit",
  },
  payoutAccount: {
    bankName: "GTBank",
    bankCode: "058",
    accountNumber: "0123456789",
    accountName: "ADA OKAFOR",
    paystackSubaccountCode: "ACCT_existing_123",
    isVerified: true,
    updatedAt: new Date(),
  },
};

vi.mock("@/lib/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth")>();
  return {
    ...actual,
    getCurrentMerchant: vi.fn(async () => ({ ...mockMerchantState })),
  };
});

vi.mock("@/lib/prisma", () => ({
  prisma: {
    merchant: {
      findUnique: vi.fn(async () => ({
        ...mockMerchantState,
        businessProfile: { businessName: '<script>alert("xss")</script> Store' },
      })),
      update: vi.fn(async ({ data }: any) => {
        if ("payoutReauthProofHash" in data) {
          mockMerchantState.payoutReauthProofHash = data.payoutReauthProofHash;
        }
        if ("payoutReauthExpiresAt" in data) {
          mockMerchantState.payoutReauthExpiresAt = data.payoutReauthExpiresAt;
        }
        return { ...mockMerchantState };
      }),
      updateMany: vi.fn(async ({ where, data }: any) => {
        if (where.id && where.id !== mockMerchantState.id) return { count: 0 };
        if (
          where.payoutReauthProofHash &&
          where.payoutReauthProofHash !== mockMerchantState.payoutReauthProofHash
        ) {
          return { count: 0 };
        }
        if (
          where.payoutReauthExpiresAt?.gt &&
          (!mockMerchantState.payoutReauthExpiresAt ||
            mockMerchantState.payoutReauthExpiresAt <= where.payoutReauthExpiresAt.gt)
        ) {
          return { count: 0 };
        }
        mockMerchantState.payoutReauthProofHash = data.payoutReauthProofHash;
        mockMerchantState.payoutReauthExpiresAt = data.payoutReauthExpiresAt;
        return { count: 1 };
      }),
    },
    businessProfile: {
      findUnique: vi.fn(async () => mockMerchantState.businessProfile),
    },
    payoutAccount: {
      findUnique: vi.fn(async () => mockMerchantState.payoutAccount),
      upsert: vi.fn(async ({ create }: any) => ({
        ...create,
        updatedAt: new Date(),
      })),
    },
    product: {
      findFirst: vi.fn(async () => null),
    },
  },
}));

import { CONFIG } from "@/lib/config";
import { buildMerchantOrderAlertHtml } from "@/lib/orderEmails";
import { GET as cronGET } from "@/app/api/cron/expire-holds/route";
import { POST as paymentsInitPOST } from "@/app/api/payments/initialize/route";
import { POST as payoutReauthPOST } from "@/app/api/settings/payouts/reauth/route";
import { POST as payoutSavePOST } from "@/app/api/settings/payouts/route";
import { GET as profileGET } from "@/app/api/settings/profile/route";
import { GET as onboardingGET } from "@/app/api/onboarding/route";
import { POST as forgotPasswordPOST } from "@/app/api/auth/forgot-password/route";

describe("Day 3 Security & Hardening", () => {
  const originalEnv = { ...process.env };
  const originalFetch = global.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    mockMerchantState.payoutReauthProofHash = null;
    mockMerchantState.payoutReauthExpiresAt = null;
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    global.fetch = originalFetch;
  });

  describe("Cron /api/cron/expire-holds fail-closed auth", () => {
    it("returns 401 when CRON_SECRET is unset", async () => {
      delete process.env.CRON_SECRET;
      const req = new NextRequest("http://localhost/api/cron/expire-holds");
      const res = await cronGET(req);
      expect(res.status).toBe(401);
    });

    it("returns 401 when Authorization header has wrong secret", async () => {
      process.env.CRON_SECRET = "super-secret-cron";
      const req = new NextRequest("http://localhost/api/cron/expire-holds", {
        headers: { authorization: "Bearer wrong-secret" },
      });
      const res = await cronGET(req);
      expect(res.status).toBe(401);
    });

    it("returns 200 when Authorization header matches CRON_SECRET", async () => {
      process.env.CRON_SECRET = "super-secret-cron";
      const req = new NextRequest("http://localhost/api/cron/expire-holds", {
        headers: { authorization: "Bearer super-secret-cron" },
      });
      const res = await cronGET(req);
      const data = await res.json();
      expect(res.status).toBe(200);
      expect(data.success).toBe(true);
    });
  });

  describe("Paystack feature flag gating", () => {
    it("rejects POST /api/payments/initialize with 403 when CONFIG.ENABLE_PAYSTACK is false", async () => {
      const prev = CONFIG.ENABLE_PAYSTACK;
      (CONFIG as any).ENABLE_PAYSTACK = false;
      try {
        const res = await paymentsInitPOST(
          new NextRequest("http://localhost/api/payments/initialize", {
            method: "POST",
            body: JSON.stringify({ publicToken: "tok_1" }),
          })
        );
        expect(res.status).toBe(403);
      } finally {
        (CONFIG as any).ENABLE_PAYSTACK = prev;
      }
    });
  });

  describe("Payout re-auth OTP & single-use proof", () => {
    const validBody = {
      bankName: "GTBank",
      bankCode: "058",
      accountNumber: "0123456789",
    };

    it("rejects payout update without proof (403)", async () => {
      const res = await payoutSavePOST(
        new NextRequest("http://localhost/api/settings/payouts", {
          method: "POST",
          body: JSON.stringify(validBody),
        })
      );
      expect(res.status).toBe(403);
    });

    it("succeeds with valid OTP-issued proof, sends alert email, and rejects reuse", async () => {
      process.env.RESEND_API_KEY = "re_test_key";
      let capturedOtp = "";
      const sentSubjects: string[] = [];

      global.fetch = vi.fn(async (_url: any, init: any) => {
        const payload = JSON.parse(init.body);
        sentSubjects.push(payload.subject);
        const match = String(payload.text || "").match(/(\d{6})/);
        if (match) capturedOtp = match[1];
        return new Response(JSON.stringify({ id: "email_1" }), { status: 200 });
      }) as any;

      // Step 1: Request 6-digit email OTP
      const sendRes = await payoutReauthPOST(
        new NextRequest("http://localhost/api/settings/payouts/reauth", {
          method: "POST",
          body: JSON.stringify({ action: "send_code" }),
        })
      );
      const sendData = await sendRes.json();
      expect(sendRes.status).toBe(200);
      expect(capturedOtp).toMatch(/^\d{6}$/);

      // Step 2: Verify OTP -> receives single-use proof stored server-side
      const verifyRes = await payoutReauthPOST(
        new NextRequest("http://localhost/api/settings/payouts/reauth", {
          method: "POST",
          body: JSON.stringify({
            action: "verify_code",
            otpToken: sendData.otpToken,
            code: capturedOtp,
          }),
        })
      );
      const verifyData = await verifyRes.json();
      expect(verifyRes.status).toBe(200);
      expect(typeof verifyData.reauthProof).toBe("string");

      // Step 3: Save payout account with proof -> succeeds & sends alert email
      const saveRes = await payoutSavePOST(
        new NextRequest("http://localhost/api/settings/payouts", {
          method: "POST",
          body: JSON.stringify({
            ...validBody,
            reauthProof: verifyData.reauthProof,
          }),
        })
      );
      const saveData = await saveRes.json();
      expect(saveRes.status).toBe(200);
      expect(saveData.success).toBe(true);
      expect(saveData.payoutAccount.accountNumber).toBe("••••••6789");
      expect(sentSubjects.some((s) => /updated/i.test(s))).toBe(true);

      // Step 4: Reusing the same proof fails with 403
      const reuseRes = await payoutSavePOST(
        new NextRequest("http://localhost/api/settings/payouts", {
          method: "POST",
          body: JSON.stringify({
            ...validBody,
            reauthProof: verifyData.reauthProof,
          }),
        })
      );
      expect(reuseRes.status).toBe(403);
    });

    it("rejects expired payout re-auth proof (403)", async () => {
      process.env.RESEND_API_KEY = "re_test_key";
      let capturedOtp = "";
      global.fetch = vi.fn(async (_url: any, init: any) => {
        const payload = JSON.parse(init.body);
        const match = String(payload.text || "").match(/(\d{6})/);
        if (match) capturedOtp = match[1];
        return new Response(JSON.stringify({ id: "email_1" }), { status: 200 });
      }) as any;

      const sendData = await (
        await payoutReauthPOST(
          new NextRequest("http://localhost/api/settings/payouts/reauth", {
            method: "POST",
            body: JSON.stringify({ action: "send_code" }),
          })
        )
      ).json();

      const verifyData = await (
        await payoutReauthPOST(
          new NextRequest("http://localhost/api/settings/payouts/reauth", {
            method: "POST",
            body: JSON.stringify({
              action: "verify_code",
              otpToken: sendData.otpToken,
              code: capturedOtp,
            }),
          })
        )
      ).json();

      // Force server-side expiry into the past
      mockMerchantState.payoutReauthExpiresAt = new Date(Date.now() - 1000);

      const expiredRes = await payoutSavePOST(
        new NextRequest("http://localhost/api/settings/payouts", {
          method: "POST",
          body: JSON.stringify({
            ...validBody,
            reauthProof: verifyData.reauthProof,
          }),
        })
      );
      expect(expiredRes.status).toBe(403);
    });
  });

  describe("Bank account masking in profile & onboarding GET", () => {
    it("masks accountNumber to last 4 digits", async () => {
      const profData = await (await profileGET()).json();
      expect(profData.payout.accountNumber).toBe("••••••6789");

      const onbData = await (await onboardingGET()).json();
      expect(onbData.payout.accountNumber).toBe("••••••6789");
    });
  });

  describe("HTML escaping in email templates", () => {
    it("escapes <script> in storeName, customerName, senderName, and product names", () => {
      const { html } = buildMerchantOrderAlertHtml({
        toEmail: "ada@example.com",
        storeName: '<script>alert("store")</script>',
        orderNumber: 1050,
        totalKobo: BigInt(500000),
        customerName: '<script>alert("cust")</script>',
        customerPhone: "+2348031234567",
        deliveryType: "pickup",
        type: "PAYMENT_CLAIMED",
        senderName: '<script>alert("sender")</script>',
        ordersUrl: "https://ondar.ng/orders",
        itemSummaries: [{ name: '<script>alert("prod")</script>', quantity: 1 }],
      });

      expect(html).not.toContain("<script>");
      expect(html).toContain("&lt;script&gt;alert(&quot;store&quot;)&lt;/script&gt;");
      expect(html).toContain("&lt;script&gt;alert(&quot;cust&quot;)&lt;/script&gt;");
      expect(html).toContain("&lt;script&gt;alert(&quot;sender&quot;)&lt;/script&gt;");
      expect(html).toContain("&lt;script&gt;alert(&quot;prod&quot;)&lt;/script&gt;");
    });

    it("escapes <script> in forgot-password storeName", async () => {
      process.env.RESEND_API_KEY = "re_test_key";
      let sentHtml = "";
      global.fetch = vi.fn(async (_url: any, init: any) => {
        sentHtml = JSON.parse(init.body).html;
        return new Response(JSON.stringify({ id: "email_pw" }), { status: 200 });
      }) as any;

      const res = await forgotPasswordPOST(
        new NextRequest("http://localhost/api/auth/forgot-password", {
          method: "POST",
          body: JSON.stringify({ email: "ada@example.com" }),
        })
      );
      expect(res.status).toBe(200);
      expect(sentHtml).not.toContain("<script>");
      expect(sentHtml).toContain("&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;");
    });
  });

  describe("HOLD_HOURS constant", () => {
    it("exports CONFIG.HOLD_HOURS as 6 and aligns minute/hour fields", () => {
      expect(CONFIG.HOLD_HOURS).toBe(6);
      expect(CONFIG.HOLD_DURATION_AWAITING_PAYMENT_MINUTES).toBe(360);
      expect(CONFIG.HOLD_DURATION_PAYMENT_SENT_HOURS).toBe(6);
    });
  });
});
