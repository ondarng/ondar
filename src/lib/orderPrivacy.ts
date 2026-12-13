/**
 * Masks buyer PII on public order-tracking pages/APIs so a leaked tracking
 * link never exposes full phone numbers, emails, surnames, or street addresses.
 */
export function maskFirstName(fullName?: string | null): string {
  const trimmed = (fullName || "").trim();
  if (!trimmed) return "Customer";
  const first = trimmed.split(/\s+/)[0];
  return first || "Customer";
}

export function maskPhoneLast3(phone?: string | null): string {
  const digits = (phone || "").replace(/\D/g, "");
  if (!digits) return "";
  const last3 = digits.slice(-3);
  return `•••••••${last3}`;
}

export function maskEmail(email?: string | null): string | null {
  const trimmed = (email || "").trim();
  if (!trimmed) return null;
  const atIndex = trimmed.indexOf("@");
  if (atIndex <= 0) return null;
  const local = trimmed.slice(0, atIndex);
  const domain = trimmed.slice(atIndex + 1);
  if (!domain) return null;
  return `${local[0]}***@${domain}`;
}
