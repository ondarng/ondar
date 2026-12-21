import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const mockGetUser = vi.fn();
const mockExchangeCodeForSession = vi.fn();
const mockMerchantFindFirst = vi.fn();
const mockMerchantCreate = vi.fn();
const mockMerchantUpdate = vi.fn();
const mockSetSessionCookie = vi.fn();

vi.mock("@/lib/supabase", () => ({
  supabase: {
    auth: {
      getUser: (...args: unknown[]) => mockGetUser(...args),
    },
  },
}));

vi.mock("@supabase/ssr", () => ({
  createServerClient: vi.fn(() => ({
    auth: {
      exchangeCodeForSession: (...args: unknown[]) => mockExchangeCodeForSession(...args),
    },
  })),
}));

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({
    getAll: () => [],
    set: vi.fn(),
  })),
}));

vi.mock("@/lib/auth", async () => {
  const actual = await vi.importActual<typeof import("@/lib/auth")>("@/lib/auth");
  return {
    ...actual,
    setSessionCookie: (...args: unknown[]) => mockSetSessionCookie(...args),
    createSessionToken: vi.fn(() => "mock-session-token"),
  };
});

vi.mock("@/lib/prisma", () => ({
  prisma: {
    merchant: {
      findFirst: (...args: unknown[]) => mockMerchantFindFirst(...args),
      create: (...args: unknown[]) => mockMerchantCreate(...args),
      update: (...args: unknown[]) => mockMerchantUpdate(...args),
    },
  },
}));

import { POST as syncSessionPost } from "@/app/api/auth/sync-session/route";
import { GET as callbackGet } from "@/app/api/auth/callback/route";

describe("SEC-04 OAuth / sync-session verification", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-key";
    process.env.DATABASE_URL = "postgresql://localhost/test";
  });

  it("sync-session rejects unverified email (email_confirmed_at: null) with 403 and sets no session", async () => {
    mockGetUser.mockResolvedValueOnce({
      data: {
        user: {
          id: "supa_1",
          email: "victim@store.ng",
          email_confirmed_at: null,
          confirmed_at: null,
        },
      },
      error: null,
    });

    const req = new NextRequest("http://localhost/api/auth/sync-session", {
      method: "POST",
      headers: { authorization: "Bearer test-token" },
    });

    const res = await syncSessionPost(req);
    expect(res.status).toBe(403);
    expect(mockSetSessionCookie).not.toHaveBeenCalled();
    expect(res.cookies.get("ondar_session")).toBeUndefined();
  });

  it("sync-session rejects mismatched provider id (googleId) with 403 and sets no session", async () => {
    mockGetUser.mockResolvedValueOnce({
      data: {
        user: {
          id: "provider-B",
          email: "victim@store.ng",
          email_confirmed_at: "2026-01-01T00:00:00Z",
        },
      },
      error: null,
    });
    mockMerchantFindFirst.mockResolvedValueOnce({
      id: "merch_1",
      email: "victim@store.ng",
      googleId: "provider-A",
      onboardingState: "COMPLETED",
    });

    const req = new NextRequest("http://localhost/api/auth/sync-session", {
      method: "POST",
      headers: { authorization: "Bearer test-token" },
    });

    const res = await syncSessionPost(req);
    expect(res.status).toBe(403);
    expect(mockSetSessionCookie).not.toHaveBeenCalled();
    expect(res.cookies.get("ondar_session")).toBeUndefined();
  });

  it("callback rejects unverified email without setting ondar_session", async () => {
    mockExchangeCodeForSession.mockResolvedValueOnce({
      data: {
        user: {
          id: "supa_1",
          email: "victim@store.ng",
          email_confirmed_at: null,
          confirmed_at: null,
        },
      },
      error: null,
    });

    const req = new NextRequest("http://localhost/api/auth/callback?code=abc");
    const res = await callbackGet(req);
    expect(res.status).toBeGreaterThanOrEqual(300);
    expect(res.headers.get("location") || "").toContain("error=");
    expect(res.cookies.get("ondar_session")).toBeUndefined();
  });

  it("callback rejects mismatched googleId without setting ondar_session", async () => {
    mockExchangeCodeForSession.mockResolvedValueOnce({
      data: {
        user: {
          id: "provider-B",
          email: "victim@store.ng",
          email_confirmed_at: "2026-01-01T00:00:00Z",
        },
      },
      error: null,
    });
    mockMerchantFindFirst.mockResolvedValueOnce({
      id: "merch_1",
      email: "victim@store.ng",
      googleId: "provider-A",
      onboardingState: "COMPLETED",
    });

    const req = new NextRequest("http://localhost/api/auth/callback?code=abc");
    const res = await callbackGet(req);
    expect(res.status).toBeGreaterThanOrEqual(300);
    expect(res.headers.get("location") || "").toContain("error=");
    expect(res.cookies.get("ondar_session")).toBeUndefined();
  });
});
