export type PromoType = "PERCENT" | "FIXED_KOBO" | "FREE_SHIPPING";

export interface PromoEvalInput {
  code: string;
  type: PromoType;
  value: number;
  minOrderKobo: bigint | null;
  maxUses: number | null;
  usedCount: number;
  expiresAt: Date | null;
  isActive: boolean;
  appliesToCategory?: string | null;
  appliesToProductIds?: string[] | null;
}

export interface PromoCartLine {
  productId: string;
  category?: string | null;
  lineTotalKobo: bigint;
}

export interface PromoEvalOptions {
  deliveryFeeKobo?: bigint;
  items?: PromoCartLine[];
}

export type PromoEvalResult =
  | {
      valid: true;
      discountKobo: bigint;
      shippingDiscountKobo: bigint;
      freeShipping: boolean;
      label: string;
    }
  | { valid: false; error: string };

export function formatPromoLabel(type: PromoType, value: number): string {
  if (type === "FREE_SHIPPING") {
    return "Free delivery";
  }
  if (type === "PERCENT") {
    const pct = Math.max(0, Math.min(100, value));
    return `${pct}% off`;
  }
  const naira = (Math.max(0, value) / 100).toLocaleString("en-NG");
  return `₦${naira} off`;
}

export function evaluatePromoForSubtotal(
  promo: PromoEvalInput,
  subtotalKobo: bigint,
  now: Date = new Date(),
  options: PromoEvalOptions = {}
): PromoEvalResult {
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

  const targetCat = promo.appliesToCategory?.trim().toLowerCase() || "";
  const targetIds = Array.isArray(promo.appliesToProductIds)
    ? promo.appliesToProductIds.filter(Boolean)
    : [];
  const hasScopeRestriction = Boolean(targetCat) || targetIds.length > 0;

  let eligibleSubtotalKobo = subtotalKobo;
  if (hasScopeRestriction) {
    eligibleSubtotalKobo = BigInt(0);
    if (Array.isArray(options.items) && options.items.length > 0) {
      for (const item of options.items) {
        const catMatch = targetCat && (item.category?.trim().toLowerCase() || "") === targetCat;
        const idMatch = targetIds.length > 0 && targetIds.includes(item.productId);
        if (catMatch || idMatch) {
          eligibleSubtotalKobo += item.lineTotalKobo;
        }
      }
    }

    if (eligibleSubtotalKobo <= BigInt(0)) {
      return {
        valid: false,
        error: targetCat
          ? `This promo only applies to items in "${promo.appliesToCategory?.trim()}".`
          : "This promo does not apply to the selected items.",
      };
    }
  }

  if (promo.type === "FREE_SHIPPING") {
    return {
      valid: true,
      discountKobo: BigInt(0),
      shippingDiscountKobo: options.deliveryFeeKobo ?? BigInt(0),
      freeShipping: true,
      label: "Free delivery",
    };
  }

  let discountKobo = BigInt(0);
  const label = formatPromoLabel(promo.type, promo.value);

  if (promo.type === "PERCENT") {
    const pct = Math.max(0, Math.min(100, promo.value));
    discountKobo = (eligibleSubtotalKobo * BigInt(pct)) / BigInt(100);
  } else {
    discountKobo = BigInt(Math.max(0, promo.value));
  }

  if (discountKobo > eligibleSubtotalKobo) {
    discountKobo = eligibleSubtotalKobo;
  }

  return {
    valid: true,
    discountKobo,
    shippingDiscountKobo: BigInt(0),
    freeShipping: false,
    label,
  };
}

export function adjustItemsAfterFlashDiscount(
  items: PromoCartLine[] | undefined,
  flashPromo: Pick<PromoEvalInput, "appliesToCategory" | "appliesToProductIds">,
  subtotalKobo: bigint,
  flashDiscountKobo: bigint
): { postFlashSubtotalKobo: bigint; postFlashItems: PromoCartLine[] | undefined } {
  const postFlashSubtotalKobo =
    subtotalKobo > flashDiscountKobo ? subtotalKobo - flashDiscountKobo : BigInt(0);
  if (!items || items.length === 0 || flashDiscountKobo <= BigInt(0)) {
    return { postFlashSubtotalKobo, postFlashItems: items };
  }

  const targetCat = flashPromo.appliesToCategory?.trim().toLowerCase() || "";
  const targetIds = Array.isArray(flashPromo.appliesToProductIds)
    ? flashPromo.appliesToProductIds.filter(Boolean)
    : [];
  const hasScope = Boolean(targetCat) || targetIds.length > 0;

  let eligibleTotal = BigInt(0);
  const isEligibleList = items.map((item) => {
    if (!hasScope) {
      eligibleTotal += item.lineTotalKobo;
      return true;
    }
    const catMatch = targetCat && (item.category?.trim().toLowerCase() || "") === targetCat;
    const idMatch = targetIds.length > 0 && targetIds.includes(item.productId);
    const ok = Boolean(catMatch || idMatch);
    if (ok) eligibleTotal += item.lineTotalKobo;
    return ok;
  });

  if (eligibleTotal <= BigInt(0)) {
    return { postFlashSubtotalKobo, postFlashItems: items };
  }

  let remainingDiscount = flashDiscountKobo;
  const postFlashItems = items.map((item, idx) => {
    if (!isEligibleList[idx] || remainingDiscount <= BigInt(0)) {
      return item;
    }
    const isLastEligible = !isEligibleList.slice(idx + 1).some(Boolean);
    const itemDiscount = isLastEligible
      ? remainingDiscount
      : (item.lineTotalKobo * flashDiscountKobo) / eligibleTotal;
    const clamped = itemDiscount > item.lineTotalKobo ? item.lineTotalKobo : itemDiscount;
    remainingDiscount -= clamped;
    return {
      ...item,
      lineTotalKobo: item.lineTotalKobo - clamped,
    };
  });

  return { postFlashSubtotalKobo, postFlashItems };
}
