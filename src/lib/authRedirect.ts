/**
 * Validates an auth callback `next` redirect path.
 * Only permits relative paths starting with a single "/" (no "//", backslashes, or absolute URLs).
 */
export function sanitizeAuthRedirectPath(
  nextParam: string | null | undefined,
  fallback = "/dashboard"
): string {
  if (!nextParam || typeof nextParam !== "string") {
    return fallback;
  }

  const trimmed = nextParam.trim();
  if (!trimmed.startsWith("/")) return fallback;
  if (trimmed.startsWith("//")) return fallback;
  if (trimmed.includes("\\")) return fallback;
  if (/[\r\n]/.test(trimmed)) return fallback;

  return trimmed;
}
