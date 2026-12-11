export interface OnboardingStep2Draft {
  description?: string;
  whatsappNumber?: string;
  city?: string;
  state?: string;
}

export function readOnboardingStep2Draft(storage: Pick<Storage, "getItem"> | null | undefined): OnboardingStep2Draft | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem("ondar_onboarding_step2");
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? (parsed as OnboardingStep2Draft) : null;
  } catch {
    return null;
  }
}

export async function submitOnboardingStep(
  fetcher: typeof fetch,
  payload: Record<string, unknown>,
  fallbackError: string
): Promise<{ ok: true; data: any } | { ok: false; error: string; status?: number }> {
  try {
    const res = await fetcher("/api/onboarding", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error: (data && typeof data.error === "string" && data.error) || fallbackError,
      };
    }
    return { ok: true, data };
  } catch {
    return {
      ok: false,
      error: "Network error. Your inputs are still here — please try again.",
    };
  }
}
