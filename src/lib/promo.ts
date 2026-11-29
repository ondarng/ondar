export interface PromoEvalInput {
  code: string;
  type: "PERCENT" | "FIXED_KOBO";
  value: number;
  minOrderKobo: bigint | null;
  maxUses: number | null;
  usedCount: number;
  expiresAt: Date | null;
  isActive: boolean;
}

export function evaluatePromoForSubtotal(
  promo: PromoEvalInput,
  subtotalKobo: bigint,
  now: Date = new Date()
): { valid: true; discountKobo: bigint; label: string } | { valid: false; error: string } {
  if (!promo.isActive) {
    return { valid: false, error: "This promo code is currently paused." };
  }
  if (promo.expiresAt && promo.expiresAt <= now) {
    return { valid: false, error: "This promo code has expired." };
  }
  if (promo.maxUses !== null && promo.usedCount >= promo.maxUses) {
    return { valid: false, error: "This promo code has reached its usage limit." };
  }
  if (promo.minOrderKobo !== null && subtotalKobo < promo.minOrderKobo) {
    const minNaira = (Number(promo.minOrderKobo) / 100).toLocaleString("en-NG");
    return {
      valid: false,
      error: `Minimum order of ₦${minNaira} required for this code.`,
    };
  }

  let discountKobo = BigInt(0);
  let label = "";

  if (promo.type === "PERCENT") {
    const pct = Math.max(0, Math.min(100, promo.value));
    discountKobo = (subtotalKobo * BigInt(pct)) / BigInt(100);
    label = `${pct}% off`;
  } else {
    discountKobo = BigInt(Math.max(0, promo.value));
    const naira = (Number(discountKobo) / 100).toLocaleString("en-NG");
    label = `₦${naira} off`;
  }

  if (discountKobo > subtotalKobo) {
    discountKobo = subtotalKobo;
  }

  return { valid: true, discountKobo, label };
}
