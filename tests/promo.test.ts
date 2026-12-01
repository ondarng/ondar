import { describe, it, expect } from "vitest";
import { evaluatePromoForSubtotal, type PromoEvalInput } from "@/lib/promo";

const basePromo: PromoEvalInput = {
  code: "SAVE10",
  type: "PERCENT",
  value: 10,
  minOrderKobo: null,
  maxUses: null,
  usedCount: 0,
  expiresAt: null,
  isActive: true,
};

describe("evaluatePromoForSubtotal", () => {
  it("calculates percentage discount accurately", () => {
    const res = evaluatePromoForSubtotal(basePromo, BigInt(100_000)); // ₦1,000
    expect(res).toEqual({
      valid: true,
      discountKobo: BigInt(10_000),
      shippingDiscountKobo: BigInt(0),
      freeShipping: false,
      label: "10% off",
    });
  });

  it("calculates fixed kobo discount accurately", () => {
    const res = evaluatePromoForSubtotal(
      { ...basePromo, type: "FIXED_KOBO", value: 50_000 },
      BigInt(200_000)
    );
    expect(res).toEqual({
      valid: true,
      discountKobo: BigInt(50_000),
      shippingDiscountKobo: BigInt(0),
      freeShipping: false,
      label: "₦500 off",
    });
  });

  it("caps fixed discount at subtotalKobo", () => {
    const res = evaluatePromoForSubtotal(
      { ...basePromo, type: "FIXED_KOBO", value: 500_000 },
      BigInt(120_000)
    );
    expect(res).toEqual({
      valid: true,
      discountKobo: BigInt(120_000),
      shippingDiscountKobo: BigInt(0),
      freeShipping: false,
      label: "₦5,000 off",
    });
  });

  it("rejects paused / inactive promo codes", () => {
    const res = evaluatePromoForSubtotal(
      { ...basePromo, isActive: false },
      BigInt(100_000)
    );
    expect(res).toEqual({
      valid: false,
      error: "This promo code is currently paused.",
    });
  });

  it("rejects expired promo codes", () => {
    const now = new Date("2026-11-30T12:00:00Z");
    const res = evaluatePromoForSubtotal(
      { ...basePromo, expiresAt: new Date("2026-11-29T12:00:00Z") },
      BigInt(100_000),
      now
    );
    expect(res).toEqual({
      valid: false,
      error: "This promo code has expired.",
    });
  });

  it("rejects promo codes that reached maxUses", () => {
    const res = evaluatePromoForSubtotal(
      { ...basePromo, maxUses: 5, usedCount: 5 },
      BigInt(100_000)
    );
    expect(res).toEqual({
      valid: false,
      error: "This promo code has reached its usage limit.",
    });
  });

  it("rejects orders below minOrderKobo", () => {
    const res = evaluatePromoForSubtotal(
      { ...basePromo, minOrderKobo: BigInt(500_000) },
      BigInt(400_000)
    );
    expect(res.valid).toBe(false);
    if (!res.valid) {
      expect(res.error).toContain("Minimum order");
    }
  });

  it("applies FREE_SHIPPING and returns delivery fee waiver", () => {
    const res = evaluatePromoForSubtotal(
      { ...basePromo, type: "FREE_SHIPPING", value: 0 },
      BigInt(200_000),
      new Date(),
      { deliveryFeeKobo: BigInt(150_000) }
    );
    expect(res).toEqual({
      valid: true,
      discountKobo: BigInt(0),
      shippingDiscountKobo: BigInt(150_000),
      freeShipping: true,
      label: "Free delivery",
    });
  });

  it("restricts discount to matching category items only", () => {
    const res = evaluatePromoForSubtotal(
      { ...basePromo, type: "PERCENT", value: 20, appliesToCategory: "Bags" },
      BigInt(300_000),
      new Date(),
      {
        items: [
          { productId: "p1", category: "Bags", lineTotalKobo: BigInt(100_000) },
          { productId: "p2", category: "Shoes", lineTotalKobo: BigInt(200_000) },
        ],
      }
    );
    expect(res).toEqual({
      valid: true,
      discountKobo: BigInt(20_000),
      shippingDiscountKobo: BigInt(0),
      freeShipping: false,
      label: "20% off",
    });
  });

  it("rejects category-restricted promo when no cart items match", () => {
    const res = evaluatePromoForSubtotal(
      { ...basePromo, type: "PERCENT", value: 20, appliesToCategory: "Bags" },
      BigInt(200_000),
      new Date(),
      {
        items: [{ productId: "p2", category: "Shoes", lineTotalKobo: BigInt(200_000) }],
      }
    );
    expect(res.valid).toBe(false);
  });
});
