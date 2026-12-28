import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const { mockMerchantFindUnique, mockMerchantFindFirst, mockMerchantUpdate, mockSetSessionCookie, mockGetUser } =
  vi.hoisted(() => ({
    mockMerchantFindUnique: vi.fn(),
    mockMerchantFindFirst: vi.fn(),
    mockMerchantUpdate: vi.fn(),
    mockSetSessionCookie: vi.fn(),
    mockGetUser: vi.fn(),
  }));

vi.mock("@/lib/supabase", () => ({
  supabase: {
    auth: {
      getUser: mockGetUser,
    },
  },
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    merchant: {
      findUnique: mockMerchantFindUnique,
      findFirst: mockMerchantFindFirst,
      update: mockMerchantUpdate,
    },
  },
}));

vi.mock("@/lib/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth")>();
  return {
    ...actual,
    setSessionCookie: mockSetSessionCookie,
  };
});

import {
  createStoreClaimToken,
  extractClaimMerchantId,
  verifyStoreClaimToken,
} from "@/lib/claimToken";
import { POST as claimPost } from "@/app/api/claim/route";

describe("Concierge Store Claim Flow (/claim + /api/claim)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("creates a signed claim token that invalidates automatically once merchant email changes", () => {
    const token = createStoreClaimToken("m_123", "onboardinguser@ondar.ng", 14);
    expect(extractClaimMerchantId(token)).toBe("m_123");
    expect(verifyStoreClaimToken(token, "onboardinguser@ondar.ng")).toEqual({
      merchantId: "m_123",
    });

    // Once claimed and email updated, the same token is invalid
    expect(verifyStoreClaimToken(token, "seller@example.com")).toBeNull();

    // Tampered token fails
    expect(extractClaimMerchantId(`${token}x`)).toBeNull();
  });

  it("POST /api/claim replaces email & password, sets session cookie, and blocks reuse", async () => {
    const token = createStoreClaimToken("m_123", "onboardinguser@ondar.ng", 14);

    mockMerchantFindUnique.mockResolvedValueOnce({
      id: "m_123",
      email: "onboardinguser@ondar.ng",
    });
    mockMerchantFindFirst.mockResolvedValueOnce(null);
    mockMerchantUpdate.mockResolvedValueOnce({ id: "m_123" });

    const res = await claimPost(
      new NextRequest("http://localhost/api/claim", {
        method: "POST",
        body: JSON.stringify({
          token,
          email: "amara@example.com",
          password: "new-secure-password",
          whatsappNumber: "08031234567",
        }),
      })
    );
    const data = await res.json();
    expect(res.status).toBe(200);
    expect(data.success).toBe(true);
    expect(mockMerchantUpdate).toHaveBeenCalledTimes(1);
    expect(mockSetSessionCookie).toHaveBeenCalledWith("m_123");

    // Reusing the same token after email changed returns 400
    mockMerchantFindUnique.mockResolvedValueOnce({
      id: "m_123",
      email: "amara@example.com",
    });
    const reuseRes = await claimPost(
      new NextRequest("http://localhost/api/claim", {
        method: "POST",
        body: JSON.stringify({
          token,
          email: "hacker@example.com",
          password: "password123",
        }),
      })
    );
    expect(reuseRes.status).toBe(400);
  });

  it("POST /api/claim supports Google OAuth mode and binds googleId + verified email", async () => {
    const token = createStoreClaimToken("m_g_1", "pending-g@claim.ondar.ng", 14);
    mockMerchantFindUnique.mockResolvedValueOnce({
      id: "m_g_1",
      email: "pending-g@claim.ondar.ng",
      payoutAccount: null,
    });
    mockGetUser.mockResolvedValueOnce({
      data: {
        user: {
          id: "google-uid-99",
          email: "seller.google@gmail.com",
          email_confirmed_at: "2026-12-28T10:00:00Z",
        },
      },
      error: null,
    });
    mockMerchantFindFirst.mockResolvedValueOnce(null);
    mockMerchantUpdate.mockResolvedValueOnce({ id: "m_g_1" });

    const res = await claimPost(
      new NextRequest("http://localhost/api/claim", {
        method: "POST",
        headers: { Authorization: "Bearer supa-access-token" },
        body: JSON.stringify({
          token,
          mode: "google",
        }),
      })
    );
    const data = await res.json();
    expect(res.status).toBe(200);
    expect(data.success).toBe(true);
    expect(data.redirectTo).toBe("/settings/payouts?claimed=1");
    expect(mockMerchantUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          email: "seller.google@gmail.com",
          googleId: "google-uid-99",
        }),
      })
    );
    expect(mockSetSessionCookie).toHaveBeenCalledWith("m_g_1");
  });
});
