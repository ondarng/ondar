export function formatTrackingCode(
  orderNumber: number,
  publicToken: string
): string {
  const suffix = (publicToken || "")
    .replace(/[^a-zA-Z0-9]/g, "")
    .slice(0, 4)
    .toUpperCase();
  return `OND-${orderNumber}-${suffix}`;
}

export type ParsedTrackingInput =
  | { kind: "code"; orderNumber: number; tokenPrefix: string }
  | { kind: "token"; rawToken: string };

export function parseTrackingCode(input: string): ParsedTrackingInput | null {
  const trimmed = (input || "").trim().replace(/^#/, "");
  if (!trimmed) return null;

  const match = trimmed.match(/^(?:OND-)?(\d+)-([A-Za-z0-9]{4,})$/i);
  if (match) {
    const orderNumber = Number(match[1]);
    if (Number.isInteger(orderNumber) && orderNumber > 0) {
      return {
        kind: "code",
        orderNumber,
        tokenPrefix: match[2].toUpperCase(),
      };
    }
  }

  if (trimmed.length >= 12) {
    return { kind: "token", rawToken: trimmed };
  }

  return null;
}
