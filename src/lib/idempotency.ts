export function extractIdempotencyKey(
  req: { headers: { get(name: string): string | null } },
  body?: { idempotencyKey?: unknown }
): string | undefined {
  const raw =
    req.headers.get("idempotency-key") ||
    req.headers.get("Idempotency-Key") ||
    (body && typeof body.idempotencyKey === "string" ? body.idempotencyKey : undefined);

  if (!raw) return undefined;
  const trimmed = raw.trim().slice(0, 128);
  return trimmed || undefined;
}

export function generateIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}
