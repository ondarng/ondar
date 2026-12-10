import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/auth", () => ({
  getCurrentMerchant: vi.fn(),
}));

vi.mock("@/lib/owned", () => ({
  getOwnedProduct: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    product: {
      create: vi.fn(),
    },
  },
}));

import { getCurrentMerchant } from "@/lib/auth";
import { getOwnedProduct } from "@/lib/owned";
import { MAX_IMAGE_DATA_URL_BYTES, validateImageInput } from "@/lib/imageValidation";
import { POST as productsPOST } from "@/app/api/products/route";
import { PATCH as productPatchPATCH } from "@/app/api/products/[id]/route";
import { POST as bulkProductsPOST } from "@/app/api/products/bulk/route";
import { POST as onboardingPOST } from "@/app/api/onboarding/route";
import { POST as profilePOST } from "@/app/api/settings/profile/route";

describe("Day 4 Image Validation & Draft Product Fix", () => {
  const oversizedImage = `data:image/jpeg;base64,${"A".repeat(MAX_IMAGE_DATA_URL_BYTES + 10)}`;
  const htmlDataUrl = "data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==";
  const validPng = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";

  beforeEach(() => {
    vi.clearAllMocks();
    (getCurrentMerchant as any).mockResolvedValue({
      id: "merch_1",
      email: "ada@example.com",
      onboardingStep: 2,
    });
    (getOwnedProduct as any).mockResolvedValue({
      id: "prod_1",
      merchantId: "merch_1",
      stockOnHand: 5,
      stockReserved: 0,
    });
  });

  describe("validateImageInput", () => {
    it("accepts valid data:image/* and https URLs", () => {
      expect(validateImageInput(validPng)).toEqual({ ok: true, value: validPng });
      expect(validateImageInput("https://cdn.ondar.ng/a.png")).toEqual({
        ok: true,
        value: "https://cdn.ondar.ng/a.png",
      });
      expect(validateImageInput(null)).toEqual({ ok: true, value: null });
    });

    it("rejects non-image data URLs and javascript: URLs with 400", () => {
      const badData = validateImageInput(htmlDataUrl);
      expect(badData.ok).toBe(false);
      if (!badData.ok) expect(badData.status).toBe(400);

      const jsUrl = validateImageInput("javascript:alert(1)");
      expect(jsUrl.ok).toBe(false);
      if (!jsUrl.ok) expect(jsUrl.status).toBe(400);
    });

    it("rejects oversized base64 image data URLs with 413", () => {
      const big = validateImageInput(oversizedImage);
      expect(big.ok).toBe(false);
      if (!big.ok) expect(big.status).toBe(413);
    });
  });

  describe("POST /api/products unnamed DRAFT fix", () => {
    it("returns 400 (not 500) when creating a DRAFT product without a name", async () => {
      const res = await productsPOST(
        new NextRequest("http://localhost/api/products", {
          method: "POST",
          body: JSON.stringify({
            status: "DRAFT",
            priceNaira: "2500",
            stockQuantity: "5",
          }),
        })
      );
      const data = await res.json();
      expect(res.status).toBe(400);
      expect(data.error).toMatch(/name is required/i);
    });
  });

  describe("Server-side image rejection across endpoints", () => {
    it("rejects oversized or non-image data URLs in POST /api/products", async () => {
      const resBig = await productsPOST(
        new NextRequest("http://localhost/api/products", {
          method: "POST",
          body: JSON.stringify({
            name: "Tote",
            priceNaira: "5000",
            stockQuantity: "3",
            photoUrl: oversizedImage,
          }),
        })
      );
      expect(resBig.status).toBe(413);

      const resHtml = await productsPOST(
        new NextRequest("http://localhost/api/products", {
          method: "POST",
          body: JSON.stringify({
            name: "Tote",
            priceNaira: "5000",
            stockQuantity: "3",
            images: [htmlDataUrl],
          }),
        })
      );
      expect(resHtml.status).toBe(400);
    });

    it("rejects oversized or non-image data URLs in PATCH /api/products/[id]", async () => {
      const resBig = await productPatchPATCH(
        new NextRequest("http://localhost/api/products/prod_1", {
          method: "PATCH",
          body: JSON.stringify({ images: [oversizedImage] }),
        }),
        { params: Promise.resolve({ id: "prod_1" }) }
      );
      expect(resBig.status).toBe(413);

      const resHtml = await productPatchPATCH(
        new NextRequest("http://localhost/api/products/prod_1", {
          method: "PATCH",
          body: JSON.stringify({ photoUrl: htmlDataUrl }),
        }),
        { params: Promise.resolve({ id: "prod_1" }) }
      );
      expect(resHtml.status).toBe(400);
    });

    it("rejects oversized or non-image data URLs in POST /api/products/bulk", async () => {
      const resBig = await bulkProductsPOST(
        new NextRequest("http://localhost/api/products/bulk", {
          method: "POST",
          body: JSON.stringify({
            products: [{ name: "Tote", priceNaira: "5000", photoUrl: oversizedImage }],
          }),
        })
      );
      expect(resBig.status).toBe(413);

      const resHtml = await bulkProductsPOST(
        new NextRequest("http://localhost/api/products/bulk", {
          method: "POST",
          body: JSON.stringify({
            products: [{ name: "Tote", priceNaira: "5000", imageUrls: [htmlDataUrl] }],
          }),
        })
      );
      expect(resHtml.status).toBe(400);
    });

    it("rejects oversized or non-image data URLs in POST /api/onboarding", async () => {
      const resBig = await onboardingPOST(
        new NextRequest("http://localhost/api/onboarding", {
          method: "POST",
          body: JSON.stringify({
            step: 2,
            whatsappNumber: "08031234567",
            city: "Ikeja",
            state: "Lagos",
            logoUrl: oversizedImage,
          }),
        })
      );
      expect(resBig.status).toBe(413);

      const resHtml = await onboardingPOST(
        new NextRequest("http://localhost/api/onboarding", {
          method: "POST",
          body: JSON.stringify({
            step: 3,
            name: "First Item",
            priceNaira: "1000",
            stockQuantity: "1",
            photoUrl: htmlDataUrl,
          }),
        })
      );
      expect(resHtml.status).toBe(400);
    });

    it("rejects oversized or non-image data URLs in POST /api/settings/profile", async () => {
      const resBig = await profilePOST(
        new NextRequest("http://localhost/api/settings/profile", {
          method: "POST",
          body: JSON.stringify({ logoUrl: oversizedImage }),
        })
      );
      expect(resBig.status).toBe(413);

      const resHtml = await profilePOST(
        new NextRequest("http://localhost/api/settings/profile", {
          method: "POST",
          body: JSON.stringify({ logoUrl: htmlDataUrl }),
        })
      );
      expect(resHtml.status).toBe(400);
    });
  });
});
