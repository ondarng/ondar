/**
 * Client-side image compression using HTML5 Canvas so phone photos (3–10 MB)
 * shrink to ~40–150 KB data URLs and never hit Vercel's 4.5 MB payload limit.
 */
export async function compressImageFileToDataUrl(
  file: File,
  options: { maxWidth?: number; maxHeight?: number; quality?: number } = {}
): Promise<string> {
  if (file.type === "image/svg+xml") {
    throw new Error("SVG images are not supported. Please upload a PNG, JPEG, or WebP photo.");
  }

  const { maxWidth = 800, maxHeight = 800, quality = 0.7 } = options;

  // Read raw file first
  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.readAsDataURL(file);
  });

  // Skip canvas for SVGs
  if (file.type === "image/svg+xml") {
    return rawDataUrl;
  }

  return new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        let { width, height } = img;
        if (width > maxWidth || height > maxHeight) {
          const ratio = Math.min(maxWidth / width, maxHeight / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(rawDataUrl);
          return;
        }

        // Preserve transparency for PNG logos, use JPEG for large photos
        const isPng = file.type === "image/png";
        if (!isPng) {
          ctx.fillStyle = "#FFFFFF";
          ctx.fillRect(0, 0, width, height);
        }
        ctx.drawImage(img, 0, 0, width, height);

        const mime = isPng ? "image/png" : "image/jpeg";
        let out = canvas.toDataURL(mime, quality);

        // Target under 150 KB binary (~200,000 base64 chars): step down to JPEG if larger
        if (out.length > 200_000) {
          out = canvas.toDataURL("image/jpeg", Math.min(quality, 0.7));
        }
        if (out.length > 200_000) {
          out = canvas.toDataURL("image/jpeg", 0.55);
        }

        resolve(out);
      } catch {
        resolve(rawDataUrl);
      }
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
  });
}
