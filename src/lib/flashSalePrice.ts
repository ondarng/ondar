import { formatPromoLabel } from "@/lib/promo";
import { prisma } from "@/lib/prisma";

export interface PublicFlashPromo {
  code: string;
  type: "PERCENT" | "FIXED_KOBO" | "FREE_SHIPPING";
  value: number;
  label: string;
  isAutomatic: boolean;
  expiresAt: string | null;
  minOrderKobo: string | null;
  appliesToCategory: string | null;
}

export function computeFlashSaleUnitPrice(
  originalKoboStrOrNum: string | number,
  category: string | null | undefined,
  promo: PublicFlashPromo | null | undefined
): {
  originalKobo: number;
  effectiveKobo: number;
  hasFlashDiscount: boolean;
  badgeLabel: string | null;
} {
  const originalKobo = Math.max(0, Math.round(Number(originalKoboStrOrNum || 0)));
  if (!promo || !promo.isAutomatic || promo.type === "FREE_SHIPPING") {
    return {
      originalKobo,
      effectiveKobo: originalKobo,
      hasFlashDiscount: false,
      badgeLabel: null,
    };
  }

  if (promo.expiresAt && new Date(promo.expiresAt).getTime() <= Date.now()) {
    return {
      originalKobo,
      effectiveKobo: originalKobo,
      hasFlashDiscount: false,
      badgeLabel: null,
    };
  }

  // Cart-minimum promos apply at checkout once threshold is met, not per item on the grid
  if (promo.minOrderKobo && Number(promo.minOrderKobo) > 0) {
    return {
      originalKobo,
      effectiveKobo: originalKobo,
      hasFlashDiscount: false,
      badgeLabel: null,
    };
  }

  if (promo.appliesToCategory && promo.appliesToCategory.trim()) {
    const prodCat = (category || "").trim().toLowerCase();
    if (prodCat !== promo.appliesToCategory.trim().toLowerCase()) {
      return {
        originalKobo,
        effectiveKobo: originalKobo,
        hasFlashDiscount: false,
        badgeLabel: null,
      };
    }
  }

  let effectiveKobo = originalKobo;
  if (promo.type === "PERCENT") {
    const pct = Math.min(99, Math.max(0, Number(promo.value || 0)));
    effectiveKobo = Math.max(0, Math.round((originalKobo * (100 - pct)) / 100));
  } else if (promo.type === "FIXED_KOBO") {
    const flat = Math.max(0, Number(promo.value || 0));
    effectiveKobo = Math.max(0, originalKobo - flat);
  }

  return {
    originalKobo,
    effectiveKobo,
    hasFlashDiscount: effectiveKobo < originalKobo,
    badgeLabel: promo.label,
  };
}

export async function getActiveAutomaticFlashPromoForMerchant(
  merchantId: string
): Promise<PublicFlashPromo | null> {
  const now = new Date();
  const candidates = await prisma.promoCode.findMany({
    where: {
      merchantId,
      isActive: true,
      isAutomatic: true,
    },
    orderBy: [{ createdAt: "desc" }],
  });

  const active = candidates.find((p) => {
    if (p.expiresAt && p.expiresAt <= now) return false;
    if (p.maxUses !== null && p.usedCount >= p.maxUses) return false;
    return true;
  });

  if (!active) return null;

  return {
    code: active.code,
    type: active.type as PublicFlashPromo["type"],
    value: active.value,
    label: formatPromoLabel(active.type, active.value),
    isAutomatic: active.isAutomatic,
    expiresAt: active.expiresAt ? active.expiresAt.toISOString() : null,
    minOrderKobo: active.minOrderKobo ? active.minOrderKobo.toString() : null,
    appliesToCategory: active.appliesToCategory,
  };
}
