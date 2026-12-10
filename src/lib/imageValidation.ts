export const MAX_IMAGE_DATA_URL_BYTES = 1_500_000;

const ALLOWED_IMAGE_DATA_URL_REGEX = /^data:image\/(png|jpe?g|webp|gif|svg\+xml);base64,/i;

export type ImageValidationResult =
  | { ok: true; value: string | null }
  | { ok: false; status: 400 | 413; error: string };

/**
 * Validates a base64 image data URL or HTTP(S)/relative image URL.
 * Rejects non-image data URLs (e.g. data:text/html) with 400 and oversized payloads with 413.
 */
export function validateImageInput(
  raw: unknown,
  label = "Image"
): ImageValidationResult {
  if (raw === null || raw === undefined) {
    return { ok: true, value: null };
  }

  if (typeof raw !== "string") {
    return { ok: false, status: 400, error: `${label} must be a valid image string.` };
  }

  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: true, value: null };
  }

  if (trimmed.startsWith("data:")) {
    if (!ALLOWED_IMAGE_DATA_URL_REGEX.test(trimmed)) {
      return {
        ok: false,
        status: 400,
        error: `${label} must be a valid PNG, JPEG, WebP, GIF, or SVG image.`,
      };
    }

    if (trimmed.length > MAX_IMAGE_DATA_URL_BYTES) {
      return {
        ok: false,
        status: 413,
        error: `${label} is too large. Please compress or use a smaller image (max 1.5MB).`,
      };
    }

    return { ok: true, value: trimmed };
  }

  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith("/")) {
    return { ok: true, value: trimmed };
  }

  return {
    ok: false,
    status: 400,
    error: `${label} must be a valid image URL or data:image/* string.`,
  };
}
