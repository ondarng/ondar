import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const {
  mockIsAdminAuth,
  mockProfileFindFirst,
  mockMerchantCreate,
  mockProductCreate,
  mockMerchantFindUnique,
  mockMerchantFindFirst,
  mockMerchantUpdate,
  mockSetSessionCookie,
} = vi.hoisted(() => ({
  mockIsAdminAuth: vi.fn(),
  mockProfileFindFirst: vi.fn(),
  mockMerchantCreate: vi.fn(),
  mockProductCreate: vi.fn(),
  mockMerchantFindUnique: vi.fn(),
  mockMerchantFindFirst: vi.fn(),
  mockMerchantUpdate: vi.fn(),
  mockSetSessionCookie: vi.fn(),
}));

vi.mock("@/lib/supabase", () => ({
  supabase: {
    auth: {
      getUser: vi.fn(),
    },
  },
}));

vi.mock("@/lib/adminAuth", () => ({
  isAdminAuthenticated: mockIsAdminAuth,
}));

vi.mock("@/lib/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth")>();
  return {
    ...actual,
    setSessionCookie: mockSetSessionCookie,
  };
});

vi.mock("@/lib/prisma", () => ({
  prisma: {
    businessProfile: {
      findFirst: mockProfileFindFirst,
    },
    merchant: {
      findUnique: mockMerchantFindUnique,
      findFirst: mockMerchantFindFirst,
      update: mockMerchantUpdate,
    },
    $transaction: async (cb: any) =>
      cb({
        merchant: { create: mockMerchantCreate },
        product: { create: mockProductCreate },
      }),
  },
}));

import { POST as createStorePost } from "@/app/api/admin/merchants/create-store/route";
import { POST as claimPost } from "@/app/api/claim/route";
import { createStoreClaimToken } from "@/lib/claimToken";

describe("Admin 1-click Create Store & Claim payout redirect", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockIsAdminAuth.mockResolvedValue(true);
  });

  it("rejects unauthenticated requests with 401 and reserved slugs with 400", async () => {
    mockIsAdminAuth.mockResolvedValueOnce(false);
    const unauth = await createStorePost(
      new NextRequest("http://localhost/api/admin/merchants/create-store", {
        method: "POST",
        body: JSON.stringify({ businessName: "Amara" }),
      })
    );
    expect(unauth.status).toBe(401);

    const reserved = await createStorePost(
      new NextRequest("http://localhost/api/admin/merchants/create-store", {
        method: "POST",
        body: JSON.stringify({
          businessName: "Admin",
          slug: "admin",
          whatsappNumber: "08031234567",
        }),
      })
    );
    expect(reserved.status).toBe(400);
  });

  it("creates merchant, profile, and parsed WhatsApp products and returns claimUrl + whatsappShareUrl", async () => {
    mockProfileFindFirst.mockResolvedValueOnce(null);
    mockMerchantCreate.mockResolvedValueOnce({
      id: "m_new_1",
      email: "pending-amara-abc123@claim.ondar.ng",
    });
    mockProductCreate.mockResolvedValue({});

    const res = await createStorePost(
      new NextRequest("http://localhost/api/admin/merchants/create-store", {
        method: "POST",
        body: JSON.stringify({
          businessName: "Amara Studio",
          slug: "amara-studio",
          whatsappNumber: "08031234567",
          city: "Lekki",
          state: "Lagos",
          brandColor: "#008751",
          productsText: "Canvas Tote - ₦12,500 (5)\nLeather Slides - 18000",
        }),
      })
    );
    const data = await res.json();
    expect(res.status).toBe(200);
    expect(data.success).toBe(true);
    expect(data.productCount).toBe(2);
    expect(data.claimUrl).toContain("/claim?token=");
    expect(data.whatsappShareUrl).toContain("https://wa.me/2348031234567");
    expect(mockProductCreate).toHaveBeenCalledTimes(2);
  });

  it("supports structured products with uploaded imageUrl and rejects invalid SVG images", async () => {
    mockProfileFindFirst.mockResolvedValueOnce(null);
    const svgRes = await createStorePost(
      new NextRequest("http://localhost/api/admin/merchants/create-store", {
        method: "POST",
        body: JSON.stringify({
          businessName: "Amara Studio",
          slug: "amara-studio",
          whatsappNumber: "08031234567",
          products: [
            {
              name: "Tote Bag",
              priceNaira: 15000,
              stockOnHand: 4,
              imageUrl: "data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=",
            },
          ],
        }),
      })
    );
    expect(svgRes.status).toBe(400);

    mockProfileFindFirst.mockResolvedValueOnce(null);
    mockMerchantCreate.mockResolvedValueOnce({
      id: "m_new_2",
      email: "pending-amara2@claim.ondar.ng",
    });
    mockProductCreate.mockResolvedValue({});

    const okRes = await createStorePost(
      new NextRequest("http://localhost/api/admin/merchants/create-store", {
        method: "POST",
        body: JSON.stringify({
          businessName: "Amara Studio",
          slug: "amara-two",
          whatsappNumber: "08031234567",
          products: [
            {
              name: "Tote Bag",
              priceNaira: 15000,
              stockOnHand: 4,
              imageUrl: "data:image/png;base64,AAAA",
            },
          ],
        }),
      })
    );
    expect(okRes.status).toBe(200);
    expect(mockProductCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          images: { create: [{ url: "data:image/png;base64,AAAA", position: 0 }] },
        }),
      })
    );
  });

  it("POST /api/claim redirects to /settings/payouts?claimed=1 when no payoutAccount exists", async () => {
    const token = createStoreClaimToken("m_new_1", "pending-amara@claim.ondar.ng", 14);
    mockMerchantFindUnique.mockResolvedValueOnce({
      id: "m_new_1",
      email: "pending-amara@claim.ondar.ng",
      payoutAccount: null,
    });
    mockMerchantFindFirst.mockResolvedValueOnce(null);
    mockMerchantUpdate.mockResolvedValueOnce({ id: "m_new_1" });

    const res = await claimPost(
      new NextRequest("http://localhost/api/claim", {
        method: "POST",
        body: JSON.stringify({
          token,
          email: "owner@amarastudio.com",
          password: "password123",
        }),
      })
    );
    const data = await res.json();
    expect(res.status).toBe(200);
    expect(data.redirectTo).toBe("/settings/payouts?claimed=1");
  });
});
