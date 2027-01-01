import crypto from "crypto";

const DATA_IMAGE_RE = /^data:image\/(?:png|jpe?g|webp|gif);base64,/i;

function getCloudinaryConfig() {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();

  if (!cloudName || !apiKey || !apiSecret) {
    return null;
  }

  return { cloudName, apiKey, apiSecret };
}

/**
 * Injects Cloudinary automatic format and quality optimization (`f_auto,q_auto`)
 * into a standard Cloudinary `/image/upload/...` URL.
 */
export function optimizeCloudinaryUrl(url: string): string {
  if (!url.includes("res.cloudinary.com") || url.includes("/upload/f_auto,q_auto/")) {
    return url;
  }
  return url.replace("/image/upload/", "/image/upload/f_auto,q_auto/");
}

/**
 * Uploads a base64 `data:image/...` string to Cloudinary using a signed REST upload.
 * - If input is already an `https://` URL (or empty/null), returns it unchanged.
 * - If Cloudinary env vars are not configured, returns input unchanged.
 */
export async function uploadImageDataUrlToCloudinary(
  input: string | null | undefined,
  folder: "products" | "variants" | "logos" | "banners" = "products"
): Promise<string | null> {
  if (!input) return input ?? null;
  const trimmed = input.trim();
  if (!trimmed) return null;

  if (!DATA_IMAGE_RE.test(trimmed)) {
    return trimmed;
  }

  const cfg = getCloudinaryConfig();
  if (!cfg) {
    return trimmed;
  }

  const timestamp = Math.floor(Date.now() / 1000).toString();
  const fullFolder = `ondar/${folder}`;
  const signaturePayload = `folder=${fullFolder}&timestamp=${timestamp}${cfg.apiSecret}`;
  const signature = crypto.createHash("sha1").update(signaturePayload).digest("hex");

  const form = new FormData();
  form.append("file", trimmed);
  form.append("api_key", cfg.apiKey);
  form.append("timestamp", timestamp);
  form.append("folder", fullFolder);
  form.append("signature", signature);

  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/image/upload`,
    {
      method: "POST",
      body: form,
    }
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Cloudinary upload failed (${res.status}): ${errText.slice(0, 200)}`);
  }

  const data = (await res.json()) as { secure_url?: string };
  if (!data?.secure_url) {
    throw new Error("Cloudinary upload succeeded without secure_url.");
  }

  return optimizeCloudinaryUrl(data.secure_url);
}
