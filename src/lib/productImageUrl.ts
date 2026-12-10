/**
 * Converts a stored ProductImage record into a lightweight public URL.
 * Inline base64 data URIs are served via `/api/images/product/[id]` so SSR HTML
 * and cart/checkout payloads stay small.
 */
export function getPublicProductImageUrl(image: { id?: string | null; url: string }): string {
  if (image.id && image.url.startsWith("data:")) {
    return `/api/images/product/${encodeURIComponent(image.id)}`;
  }
  return image.url;
}
