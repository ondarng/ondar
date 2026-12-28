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

function formatVersionSuffix(version?: Date | number | string | null): string {
  if (!version) return "";
  if (version instanceof Date) {
    const t = version.getTime();
    return Number.isFinite(t) ? `?v=${t}` : "";
  }
  return `?v=${encodeURIComponent(String(version))}`;
}

export function getPublicStoreLogoUrl(
  slug: string,
  logoUrl?: string | null,
  version?: Date | number | string | null
): string | null {
  if (!logoUrl || !logoUrl.trim()) return null;
  if (logoUrl.trim().startsWith("data:")) {
    return `/api/images/logo/${encodeURIComponent(slug.toLowerCase().trim())}${formatVersionSuffix(version)}`;
  }
  return logoUrl.trim();
}

export function getPublicStoreBannerUrl(
  slug: string,
  bannerImageUrl?: string | null,
  version?: Date | number | string | null
): string | null {
  if (!bannerImageUrl || !bannerImageUrl.trim()) return null;
  if (bannerImageUrl.trim().startsWith("data:")) {
    return `/api/images/banner/${encodeURIComponent(slug.toLowerCase().trim())}${formatVersionSuffix(version)}`;
  }
  return bannerImageUrl.trim();
}

export function handleProductImageError(e: { currentTarget: HTMLImageElement }) {
  const img = e.currentTarget;
  if (img.dataset.fallbackApplied) return;
  img.dataset.fallbackApplied = "1";
  img.src = "/sample-product.png";
}
