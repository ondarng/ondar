import { describe, it, expect, vi } from "vitest";
import { readOnboardingStep2Draft, submitOnboardingStep } from "@/lib/onboardingSave";

describe("Day 8 Fix 5: Onboarding step save & Step 2 draft hydration", () => {
  it("keeps step data and returns ok: false when /api/onboarding fails or drops on 3G", async () => {
    const failingFetch = vi.fn(async () => ({
      ok: false,
      status: 500,
      json: async () => ({ error: "Database temporarily unavailable" }),
    })) as unknown as typeof fetch;

    const result500 = await submitOnboardingStep(
      failingFetch,
      { step: 2, city: "Ikeja", whatsappNumber: "08012345678" },
      "Could not save store profile."
    );
    expect(result500).toEqual({
      ok: false,
      status: 500,
      error: "Database temporarily unavailable",
    });

    const networkDropFetch = vi.fn(async () => {
      throw new Error("Failed to fetch");
    }) as unknown as typeof fetch;

    const resultNetwork = await submitOnboardingStep(
      networkDropFetch,
      { step: 3, name: "Red Bag", priceNaira: "15000", stockQuantity: "5" },
      "Could not save first product."
    );
    expect(resultNetwork.ok).toBe(false);
    if (!resultNetwork.ok) {
      expect(resultNetwork.error).toContain("inputs are still here");
    }
  });

  it("reads Step 2 localStorage draft safely on mount", () => {
    const mockStorage = {
      getItem: vi.fn(() =>
        JSON.stringify({
          description: "Quality leather bags",
          whatsappNumber: "2348012345678",
          city: "Yaba",
          state: "Lagos",
        })
      ),
    };

    const draft = readOnboardingStep2Draft(mockStorage);
    expect(draft).toEqual({
      description: "Quality leather bags",
      whatsappNumber: "2348012345678",
      city: "Yaba",
      state: "Lagos",
    });

    const corruptStorage = {
      getItem: vi.fn(() => "{invalid-json"),
    };
    expect(readOnboardingStep2Draft(corruptStorage)).toBeNull();
  });
});
