import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const mockCookieSet = vi.fn();

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({
    set: mockCookieSet,
    get: vi.fn(),
    delete: vi.fn(),
  })),
}));

// In-memory merchant store shared between OTP verify-code and login
const merchantStore = new Map<
  string,
  {
    id: string;
    email: string;
    passwordHash: string;
    onboardingStep: number;
    onboardingState: string;
    businessProfile: null;
  }
>();

vi.mock("@/lib/prisma", () => ({
  prisma: {
    merchant: {
      findUnique: vi.fn(async ({ where }: { where: { email: string } }) => {
        return merchantStore.get(where.email) ?? null;
      }),
      create: vi.fn(async ({ data }: { data: any }) => {
        const created = {
          id: `merch_${merchantStore.size + 1}`,
          email: data.email,
          passwordHash: data.passwordHash,
          onboardingStep: data.onboardingStep ?? 1,
          onboardingState: data.onboardingState ?? "IN_PROGRESS",
          businessProfile: null,
        };
        merchantStore.set(created.email, created);
        return created;
      }),
    },
  },
}));

import { hashPassword, createEmailOtpToken } from "@/lib/auth";
import { sanitizeAuthRedirectPath } from "@/lib/authRedirect";
import { resetRateLimit } from "@/lib/rateLimit";
import { POST as loginPOST } from "@/app/api/auth/login/route";
import { POST as verifyCodePOST } from "@/app/api/auth/register/verify-code/route";

function makeJsonReq(url: string, body: unknown, ip = "10.0.0.1"): NextRequest {
  return new NextRequest(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-forwarded-for": ip,
    },
    body: JSON.stringify(body),
  });
}

describe("Day 1 Auth Fixes", () => {
  beforeEach(() => {
    merchantStore.clear();
    mockCookieSet.mockClear();
    resetRateLimit("login:10.0.0.1:ada@example.com");
    resetRateLimit("login:10.0.0.2:ratelimit@example.com");
    resetRateLimit("login:10.0.0.3:otp@example.com");
    resetRateLimit("register-verify:10.0.0.3");
  });

  describe("POST /api/auth/login", () => {
    it("logs in a merchant with valid credentials and sets session cookie", async () => {
      const passwordHash = await hashPassword("SecretPass123!");
      merchantStore.set("ada@example.com", {
        id: "merch_ada",
        email: "ada@example.com",
        passwordHash,
        onboardingStep: 5,
        onboardingState: "COMPLETED",
        businessProfile: null,
      });

      const res = await loginPOST(
        makeJsonReq("http://localhost/api/auth/login", {
          email: "ada@example.com",
          password: "SecretPass123!",
        })
      );
      const data = await res.json();

      expect(res.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.merchantId).toBe("merch_ada");
      expect(data.redirectTo).toBe("/dashboard");
      expect(mockCookieSet).toHaveBeenCalledWith(
        "ondar_session",
        expect.any(String),
        expect.objectContaining({ httpOnly: true, path: "/" })
      );
    });

    it("rejects wrong password with 401", async () => {
      const passwordHash = await hashPassword("SecretPass123!");
      merchantStore.set("ada@example.com", {
        id: "merch_ada",
        email: "ada@example.com",
        passwordHash,
        onboardingStep: 5,
        onboardingState: "COMPLETED",
        businessProfile: null,
      });

      const res = await loginPOST(
        makeJsonReq("http://localhost/api/auth/login", {
          email: "ada@example.com",
          password: "WrongPassword!",
        })
      );
      const data = await res.json();

      expect(res.status).toBe(401);
      expect(data.success).toBe(false);
      expect(mockCookieSet).not.toHaveBeenCalled();
    });

    it("rejects unknown email with 401", async () => {
      const res = await loginPOST(
        makeJsonReq("http://localhost/api/auth/login", {
          email: "nobody@example.com",
          password: "SecretPass123!",
        })
      );
      const data = await res.json();

      expect(res.status).toBe(401);
      expect(data.success).toBe(false);
      expect(mockCookieSet).not.toHaveBeenCalled();
    });

    it("enforces rate limit (429) after 8 failed login attempts", async () => {
      const passwordHash = await hashPassword("SecretPass123!");
      merchantStore.set("ratelimit@example.com", {
        id: "merch_rl",
        email: "ratelimit@example.com",
        passwordHash,
        onboardingStep: 1,
        onboardingState: "IN_PROGRESS",
        businessProfile: null,
      });

      for (let i = 0; i < 8; i++) {
        const res = await loginPOST(
          makeJsonReq(
            "http://localhost/api/auth/login",
            { email: "ratelimit@example.com", password: "Wrong!" },
            "10.0.0.2"
          )
        );
        expect(res.status).toBe(401);
      }

      const blocked = await loginPOST(
        makeJsonReq(
          "http://localhost/api/auth/login",
          { email: "ratelimit@example.com", password: "SecretPass123!" },
          "10.0.0.2"
        )
      );
      expect(blocked.status).toBe(429);
    });
  });

  describe("OTP registration -> login integration", () => {
    it("allows a merchant registered via OTP verify-code to log in with the same email and password", async () => {
      const rawPassword = "MyStrongPassword!99";
      const passwordHash = await hashPassword(rawPassword);
      const token = createEmailOtpToken("otp@example.com", passwordHash, "482910");

      const regRes = await verifyCodePOST(
        makeJsonReq(
          "http://localhost/api/auth/register/verify-code",
          { otpToken: token, code: "482910" },
          "10.0.0.3"
        )
      );
      const regData = await regRes.json();

      expect(regRes.status).toBe(200);
      expect(regData.success).toBe(true);
      expect(regData.redirectTo).toBe("/onboarding");

      mockCookieSet.mockClear();

      const loginRes = await loginPOST(
        makeJsonReq(
          "http://localhost/api/auth/login",
          { email: "otp@example.com", password: rawPassword },
          "10.0.0.3"
        )
      );
      const loginData = await loginRes.json();

      expect(loginRes.status).toBe(200);
      expect(loginData.success).toBe(true);
      expect(loginData.merchantId).toBe(regData.merchantId);
      expect(loginData.redirectTo).toBe("/onboarding");
      expect(mockCookieSet).toHaveBeenCalledWith(
        "ondar_session",
        expect.any(String),
        expect.objectContaining({ httpOnly: true })
      );
    });
  });

  describe("Callback `next` redirect validation", () => {
    it("accepts relative paths starting with a single /", () => {
      expect(sanitizeAuthRedirectPath("/dashboard")).toBe("/dashboard");
      expect(sanitizeAuthRedirectPath("/onboarding")).toBe("/onboarding");
      expect(sanitizeAuthRedirectPath("/orders?tab=needs_attention")).toBe(
        "/orders?tab=needs_attention"
      );
    });

    it("rejects external URLs, protocol-relative //, and backslashes", () => {
      expect(sanitizeAuthRedirectPath("https://evil.com")).toBe("/dashboard");
      expect(sanitizeAuthRedirectPath("//evil.com")).toBe("/dashboard");
      expect(sanitizeAuthRedirectPath("/\\evil.com")).toBe("/dashboard");
      expect(sanitizeAuthRedirectPath(null)).toBe("/dashboard");
      expect(sanitizeAuthRedirectPath("")).toBe("/dashboard");
    });
  });
});
