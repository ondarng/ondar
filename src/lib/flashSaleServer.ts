import { formatPromoLabel } from "@/lib/promo";
import { prisma } from "@/lib/prisma";
import type { PublicFlashPromo } from "@/lib/flashSalePrice";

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
    appliesToProductIds: active.appliesToProductIds || [],
  };
}
