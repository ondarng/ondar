import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const mockMerchantState = {
  id: "merch_1",
  email: "owner@store.ng",
  onboardingState: "COMPLETED",
  onboardingStep: 5,
  payoutReauthProofHash: null as string | null,
  payoutReauthExpiresAt: null as Date | null,
  businessProfile: { businessName: "Amara Studio" },
  payoutAccount: {
    bankName: "GTBank",
    bankCode: "058",
    accountNumber: "0123456789",
    accountName: "Amara Studio",
  },
};

const mockPayoutUpsert = vi.fn(async ({ create }: any) => ({ ...create }));
const mockMerchantUpdateMany = vi.fn(async ({ where, data }: any) => {
  if (
    where.payoutReauthProofHash &&
    where.payoutReauthProofHash !== mockMerchantState.payoutReauthProofHash
  ) {
    return { count: 0 };
  }
  if (
    where.payoutReauthExpiresAt?.gt &&
    (!mockMerchantState.payoutReauthExpiresAt ||
      mockMerchantState.payoutReauthExpiresAt <= where.payoutReauthExpiresAt.gt)
  ) {
    return { count: 0 };
  }
  mockMerchantState.payoutReauthProofHash = data.payoutReauthProofHash;
  mockMerchantState.payoutReauthExpiresAt = data.payoutReauthExpiresAt;
  return { count: 1 };
});

const mockResolveBankAccount = vi.fn();

vi.mock("@/lib/auth", async () => {
  const actual = await vi.importActual<typeof import("@/lib/auth")>("@/lib/auth");
  return {
    ...actual,
    getCurrentMerchant: vi.fn(async () => ({ ...mockMerchantState })),
  };
});

vi.mock("@/lib/paystack", () => ({
  resolveBankAccount: (...args: unknown[]) => mockResolveBankAccount(...args),
  createPaystackSubaccount: vi.fn(async () => ({ subaccount_code: "ACCT_123" })),
  updatePaystackSubaccount: vi.fn(async () => ({ subaccount_code: "ACCT_123" })),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    merchant: {
      findUnique: vi.fn(async () => ({ ...mockMerchantState })),
      update: vi.fn(async () => ({ ...mockMerchantState })),
      updateMany: (...args: unknown[]) => mockMerchantUpdateMany(...(args as [any])),
    },
    businessProfile: {
      findUnique: vi.fn(async () => mockMerchantState.businessProfile),
    },
    payoutAccount: {
      findUnique: vi.fn(async () => mockMerchantState.payoutAccount),
      upsert: (...args: unknown[]) => mockPayoutUpsert(...(args as [any])),
    },
  },
}));

import { hashPayoutReauthProof } from "@/lib/auth";
import { POST as onboardingPOST } from "@/app/api/onboarding/route";
import { POST as payoutSavePOST } from "@/app/api/settings/payouts/route";

describe("SEC-03 + PFL-03 payout security", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockMerchantState.onboardingState = "COMPLETED";
    mockMerchantState.payoutReauthProofHash = hashPayoutReauthProof("valid-proof-token");
    mockMerchantState.payoutReauthExpiresAt = new Date(Date.now() + 600_000);
  });

  it("SEC-03: rejects POST /api/onboarding step 4 once onboarding is COMPLETED (403)", async () => {
    const req = new NextRequest("http://localhost/api/onboarding", {
      method: "POST",
      body: JSON.stringify({
        step: 4,
        bankCode: "058",
        bankName: "GTBank",
        accountNumber: "9999999999",
        accountName: "Attacker",
      }),
    });

    const res = await onboardingPOST(req);
    expect(res.status).toBe(403);
    expect(mockPayoutUpsert).not.toHaveBeenCalled();
  });

  it("PFL-03: does not burn single-use OTP proof when resolveBankAccount fails, allowing retry", async () => {
    mockResolveBankAccount.mockRejectedValueOnce(new Error("Could not resolve account name"));
    mockResolveBankAccount.mockResolvedValueOnce({ account_name: "Amara Studio" });

    const req1 = new NextRequest("http://localhost/api/settings/payouts", {
      method: "POST",
      headers: { "x-payout-reauth-proof": "valid-proof-token" },
      body: JSON.stringify({
        bankCode: "058",
        bankName: "GTBank",
        accountNumber: "0123456789",
      }),
    });

    const res1 = await payoutSavePOST(req1);
    expect(res1.status).toBe(400);
    // Proof must still be intact
    expect(mockMerchantState.payoutReauthProofHash).not.toBeNull();

    // Retry with the same proof now succeeds
    const req2 = new NextRequest("http://localhost/api/settings/payouts", {
      method: "POST",
      headers: { "x-payout-reauth-proof": "valid-proof-token" },
      body: JSON.stringify({
        bankCode: "058",
        bankName: "GTBank",
        accountNumber: "0123456789",
      }),
    });

    const res2 = await payoutSavePOST(req2);
    expect(res2.status).toBe(200);
    expect(mockMerchantState.payoutReauthProofHash).toBeNull();
  });
});
