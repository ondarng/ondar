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
});
