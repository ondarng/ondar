export interface BillingBannerInfo {
  plan: string;
  daysLeft: number | null;
  expired: boolean;
  label: string;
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

  if (plan === "PAID" || (paidUntilDate && !Number.isNaN(paidUntilDate.getTime()))) {
    if (paidUntilDate && !Number.isNaN(paidUntilDate.getTime())) {
      const diffMs = paidUntilDate.getTime() - now.getTime();
      if (diffMs <= 0) {
        return {
          plan,
          daysLeft: 0,
          expired: true,
          label: "Paid period ended · Contact Ondar to renew",
        };
      }
      const daysLeft = Math.ceil(diffMs / MS_PER_DAY);
      return {
        plan,
        daysLeft,
        expired: false,
        label: `Paid plan · ${daysLeft} ${daysLeft === 1 ? "day" : "days"} left`,
      };
    }

    return {
      plan,
      daysLeft: null,
      expired: false,
      label: "Paid plan active",
    };
  }

  if (trialEndsDate && !Number.isNaN(trialEndsDate.getTime())) {
    const diffMs = trialEndsDate.getTime() - now.getTime();
    if (diffMs <= 0) {
      return {
        plan,
        daysLeft: 0,
        expired: true,
        label: "Free trial ended · Message Ondar to upgrade",
      };
    }
    const daysLeft = Math.ceil(diffMs / MS_PER_DAY);
    return {
      plan,
      daysLeft,
      expired: false,
      label: `Free trial · ${daysLeft} ${daysLeft === 1 ? "day" : "days"} left`,
    };
  }

  return {
    plan,
    daysLeft: 14,
    expired: false,
    label: "Free trial · 14 days left",
  };
}
