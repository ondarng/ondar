/**
 * Ondar Feature Configuration (PRD v2 authoritative)
 *
 * In Stage A (Momentum Launch) and Stage B, Paystack is switched OFF by default (D-02, D-03).
 * When OFF, all orders flow through manual bank transfer directly to the vendor's verified account.
 * Paystack cannot be enabled until the gate in Section 12 is fully satisfied.
 */

const BANK_TRANSFER_HOLD_HOURS = 6;

export const CONFIG = {
  // Paystack Off Switch (Ticket A-01, D-03). Default: false.
  ENABLE_PAYSTACK: process.env.NEXT_PUBLIC_ENABLE_PAYSTACK === "true",

  // Stock hold durations (authoritative single source of truth)
  HOLD_HOURS: BANK_TRANSFER_HOLD_HOURS,
  HOLD_DURATION_AWAITING_PAYMENT_MINUTES: BANK_TRANSFER_HOLD_HOURS * 60,
  HOLD_DURATION_PAYMENT_SENT_HOURS: BANK_TRANSFER_HOLD_HOURS,

  // Platform cut (Subscription-only model: 0% cut)
  ONDAR_CUT_PERCENT: 0,
  ONDAR_CUT_CAP_NAIRA: 0,

  // Subscription & Founding-member pricing (single source of truth)
  FOUNDING_PRICE_NAIRA: 1500,
  FOUNDING_LOCK_MONTHS: 6,
  TRIAL_DAYS: 14,
  GRACE_DAYS: 3,

  // Optional landing-page testimonial (renders only when quote is non-empty)
  TESTIMONIAL_QUOTE: "" as string,
  TESTIMONIAL_AUTHOR: "" as string,

  // Public contact & social links
  SUPPORT_EMAIL: "support@ondar.ng",
  INSTAGRAM_URL: "" as string,
  TIKTOK_URL: "" as string,
  FOUNDER_PHOTO_URL: "" as string,
} as const;
