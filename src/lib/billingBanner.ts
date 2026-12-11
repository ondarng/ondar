import { CONFIG } from "@/lib/config";

export type BillingStatus = "ACTIVE" | "TRIAL" | "GRACE" | "EXPIRED";

export interface BillingBannerInfo {
  plan: string;
  status: BillingStatus;
  daysLeft: number | null;
  expired: boolean;
  inGrace: boolean;
  graceDaysLeft: number;
  storefrontBlocked: boolean;
  label: string;
  actionText: string | null;
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function computeBillingBannerState(
  input: {
    plan?: string | null;
    trialEndsAt?: Date | string | null;
    paidUntil?: Date | string | null;
  },
  now: Date = new Date()
): BillingBannerInfo {
  const plan = (input.plan || "TRIAL").toUpperCase();
  const paidUntilDate = input.paidUntil ? new Date(input.paidUntil) : null;
  const trialEndsDate = input.trialEndsAt ? new Date(input.trialEndsAt) : null;
  const priceFormatted = `₦${CONFIG.FOUNDING_PRICE_NAIRA.toLocaleString("en-NG")}`;
  const graceWindowMs = CONFIG.GRACE_DAYS * MS_PER_DAY;

  const buildExpiredOrGrace = (endedAt: Date, prefix: string): BillingBannerInfo => {
    const elapsedMs = Math.max(0, now.getTime() - endedAt.getTime());
    const inGrace = elapsedMs < graceWindowMs;
    const graceDaysLeft = inGrace ? Math.max(1, Math.ceil((graceWindowMs - elapsedMs) / MS_PER_DAY)) : 0;

    return {
      plan,
      status: inGrace ? "GRACE" : "EXPIRED",
      daysLeft: 0,
      expired: true,
      inGrace,
      graceDaysLeft,
      storefrontBlocked: !inGrace,
      label: inGrace
        ? `${prefix} · ${graceDaysLeft} ${graceDaysLeft === 1 ? "day" : "days"} grace left`
        : `${prefix} · Storefront paused (data & exports stay open)`,
      actionText: `Pay ${priceFormatted} to keep your store live`,
    };
  };

  if (plan === "PAID" || (paidUntilDate && !Number.isNaN(paidUntilDate.getTime()))) {
    if (paidUntilDate && !Number.isNaN(paidUntilDate.getTime())) {
      const diffMs = paidUntilDate.getTime() - now.getTime();
      if (diffMs <= 0) {
        return buildExpiredOrGrace(paidUntilDate, "Paid period ended");
      }
      const daysLeft = Math.ceil(diffMs / MS_PER_DAY);
      return {
        plan,
        status: "ACTIVE",
        daysLeft,
        expired: false,
        inGrace: false,
        graceDaysLeft: 0,
        storefrontBlocked: false,
        label: `Paid plan · ${daysLeft} ${daysLeft === 1 ? "day" : "days"} left`,
        actionText: null,
      };
    }

    return {
      plan,
      status: "ACTIVE",
      daysLeft: null,
      expired: false,
      inGrace: false,
      graceDaysLeft: 0,
      storefrontBlocked: false,
      label: "Paid plan active",
      actionText: null,
    };
  }

  if (trialEndsDate && !Number.isNaN(trialEndsDate.getTime())) {
    const diffMs = trialEndsDate.getTime() - now.getTime();
    if (diffMs <= 0) {
      return buildExpiredOrGrace(trialEndsDate, "Free trial ended");
    }
    const daysLeft = Math.ceil(diffMs / MS_PER_DAY);
    return {
      plan,
      status: "TRIAL",
      daysLeft,
      expired: false,
      inGrace: false,
      graceDaysLeft: 0,
      storefrontBlocked: false,
      label: `Free trial · ${daysLeft} ${daysLeft === 1 ? "day" : "days"} left`,
      actionText: null,
    };
  }

  return {
    plan,
    status: "TRIAL",
    daysLeft: CONFIG.TRIAL_DAYS,
    expired: false,
    inGrace: false,
    graceDaysLeft: 0,
    storefrontBlocked: false,
    label: `Free trial · ${CONFIG.TRIAL_DAYS} days left`,
    actionText: null,
  };
}
