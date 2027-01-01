/**
 * Returns a width-constrained, auto-formatted (`f_auto,q_auto,w_<width>,c_limit`)
 * Cloudinary delivery URL when `url` is hosted on `res.cloudinary.com`.
 * Passes non-Cloudinary URLs (`/api/images/...`, `data:...`, etc.) through unchanged.
 */
export function getCloudinaryThumbUrl(
  url: string | null | undefined,
  width = 600
): string {
  if (!url) return "";
  if (!url.includes("res.cloudinary.com") || !url.includes("/image/upload/")) {
    return url;
  }

  if (url.includes("/image/upload/f_auto,q_auto/")) {
    return url.replace(
      "/image/upload/f_auto,q_auto/",
      `/image/upload/f_auto,q_auto,w_${width},c_limit/`
    );
  }

  if (/\/image\/upload\/[^/]*w_\d+/.test(url)) {
    return url;
  }

  return url.replace(
    "/image/upload/",
    `/image/upload/f_auto,q_auto,w_${width},c_limit/`
  );
}
