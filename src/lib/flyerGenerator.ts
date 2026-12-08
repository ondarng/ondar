/**
 * Shared client-side HTML5 Canvas generator for 9:16 (1080x1920)
 * WhatsApp Status & Instagram Story flyers for Ondar stores and products.
 */

export interface FlyerOptions {
  businessName: string;
  storeSlug: string;
  targetUrl: string;
  displayPath: string;
  subtitle?: string | null;
  logoUrl?: string | null;
  productName?: string;
  priceNaira?: string;
  category?: string | null;
  imageUrl?: string | null;
}

function loadImageSafe(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 2
): number {
  const words = text.split(/\s+/);
  let line = "";
  let linesDrawn = 0;

  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(testLine).width > maxWidth && line) {
      linesDrawn++;
      if (linesDrawn >= maxLines) {
        ctx.fillText(`${line.trim()}…`, x, y);
        return y + lineHeight;
      }
      ctx.fillText(line.trim(), x, y);
      line = words[i];
      y += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line) {
    ctx.fillText(line.trim(), x, y);
    y += lineHeight;
  }
  return y;
}

export async function generateStoryFlyerDataUrl(opts: FlyerOptions): Promise<string | null> {
  if (typeof document === "undefined") return null;

  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1920;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  // 1. Rich emerald gradient background
  const grad = ctx.createLinearGradient(0, 0, 1080, 1920);
  grad.addColorStop(0, "#05472A");
  grad.addColorStop(0.55, "#007A41");
  grad.addColorStop(1, "#00A859");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1080, 1920);

  // Subtle decorative circles
  ctx.fillStyle = "rgba(255, 255, 255, 0.05)";
  ctx.beginPath();
  ctx.arc(960, 180, 260, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(120, 1740, 300, 0, Math.PI * 2);
  ctx.fill();

  // 2. Top Brand Header
  ctx.textAlign = "center";
  ctx.fillStyle = "#A7F3D0";
  ctx.font = "bold 28px system-ui, -apple-system, sans-serif";
  ctx.fillText(opts.productName ? "SHOP THIS PIECE" : "WE ARE OPEN FOR ORDERS", 540, 145);

  ctx.fillStyle = "#FFFFFF";
  ctx.font = "900 58px system-ui, -apple-system, sans-serif";
  ctx.fillText(opts.businessName.slice(0, 24), 540, 222);

  if (opts.subtitle) {
    ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
    ctx.font = "500 30px system-ui, -apple-system, sans-serif";
    ctx.fillText(opts.subtitle.slice(0, 48), 540, 276);
  }

  // 3. Main White Showcase Card
  const cardX = 76;
  const cardY = 335;
  const cardW = 928;
  const cardH = 1230;

  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, 52);
  ctx.fill();

  // Optional Product / Hero Photo inside card
  const imgBoxX = cardX + 48;
  const imgBoxY = cardY + 48;
  const imgBoxW = cardW - 96;
  const imgBoxH = opts.productName ? 680 : 520;

  ctx.fillStyle = "#F4F6F5";
  ctx.beginPath();
  ctx.roundRect(imgBoxX, imgBoxY, imgBoxW, imgBoxH, 36);
  ctx.fill();

  const heroSrc = opts.imageUrl || opts.logoUrl;
  const loadedHero = heroSrc ? await loadImageSafe(heroSrc) : null;

  if (loadedHero) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(imgBoxX, imgBoxY, imgBoxW, imgBoxH, 36);
    ctx.clip();
    const scale = Math.max(imgBoxW / loadedHero.width, imgBoxH / loadedHero.height);
    const dw = loadedHero.width * scale;
    const dh = loadedHero.height * scale;
    ctx.drawImage(
      loadedHero,
      imgBoxX + (imgBoxW - dw) / 2,
      imgBoxY + (imgBoxH - dh) / 2,
      dw,
      dh
    );
    ctx.restore();
  } else {
    // Clean monogram fallback
    const initials = opts.businessName
      .split(/\s+/)
      .map((w) => w[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();
    ctx.fillStyle = "#E8F8EF";
    ctx.beginPath();
    ctx.arc(540, imgBoxY + imgBoxH / 2, 130, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#008751";
    ctx.font = "900 84px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(initials || "ON", 540, imgBoxY + imgBoxH / 2 + 28);
  }

  // Details inside card below image
  ctx.textAlign = "left";
  let textY = imgBoxY + imgBoxH + 68;

  if (opts.category) {
    ctx.fillStyle = "#008751";
    ctx.font = "800 26px system-ui, -apple-system, sans-serif";
    ctx.fillText(opts.category.toUpperCase(), imgBoxX, textY);
    textY += 54;
  }

  if (opts.productName) {
    ctx.fillStyle = "#111827";
    ctx.font = "900 46px system-ui, -apple-system, sans-serif";
    textY = drawWrappedText(ctx, opts.productName, imgBoxX, textY, imgBoxW, 58, 2);

    if (opts.priceNaira) {
      ctx.fillStyle = "#008751";
      ctx.font = "900 62px system-ui, -apple-system, sans-serif";
      ctx.fillText(`₦${opts.priceNaira}`, imgBoxX, textY + 34);
    }
  } else {
    ctx.fillStyle = "#111827";
    ctx.font = "900 44px system-ui, -apple-system, sans-serif";
    ctx.fillText("Browse our catalog & order", imgBoxX, textY);
    ctx.fillStyle = "#4B5563";
    ctx.font = "600 30px system-ui, -apple-system, sans-serif";
    ctx.fillText("6-hour stock hold • Direct bank transfer", imgBoxX, textY + 54);
  }

  // Bottom strip inside card: Link pill + QR code
  const footerBoxY = cardY + cardH - 255;
  ctx.strokeStyle = "#E5E7EB";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(imgBoxX, footerBoxY - 24);
  ctx.lineTo(imgBoxX + imgBoxW, footerBoxY - 24);
  ctx.stroke();

  // Left: Scan / Tap prompt + URL pill
  ctx.fillStyle = "#6B7280";
  ctx.font = "700 26px system-ui, -apple-system, sans-serif";
  ctx.fillText("SCAN OR TAP LINK TO ORDER", imgBoxX, footerBoxY + 36);

  ctx.fillStyle = "#E8F8EF";
  ctx.beginPath();
  ctx.roundRect(imgBoxX, footerBoxY + 62, 570, 76, 20);
  ctx.fill();

  ctx.fillStyle = "#007A41";
  ctx.font = "800 28px ui-monospace, SFMono-Regular, monospace";
  ctx.fillText(opts.displayPath.slice(0, 32), imgBoxX + 26, footerBoxY + 110);

  // Right: QR Code
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=6&data=${encodeURIComponent(
    opts.targetUrl
  )}`;
  const qrImg = await loadImageSafe(qrUrl);
  const qrSize = 186;
  const qrX = imgBoxX + imgBoxW - qrSize;
  const qrY = footerBoxY + 6;

  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.roundRect(qrX - 8, qrY - 8, qrSize + 16, qrSize + 16, 20);
  ctx.fill();
  ctx.strokeStyle = "#D1D5DB";
  ctx.lineWidth = 2;
  ctx.stroke();

  if (qrImg) {
    ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);
  } else {
    ctx.fillStyle = "#111827";
    ctx.textAlign = "center";
    ctx.font = "800 24px system-ui, sans-serif";
    ctx.fillText("ONDAR", qrX + qrSize / 2, qrY + qrSize / 2 + 8);
  }

  // 4. Bottom "Powered by ondar." Viral Footer
  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
  ctx.font = "700 32px system-ui, -apple-system, sans-serif";
  ctx.fillText("Shop powered by ondar.", 540, 1715);
  ctx.fillStyle = "rgba(255, 255, 255, 0.7)";
  ctx.font = "500 24px system-ui, -apple-system, sans-serif";
  ctx.fillText("Create your free social storefront at ondar.ng", 540, 1765);

  return canvas.toDataURL("image/png");
}

export interface DailyCardProduct {
  name: string;
  priceNaira: string;
  imageUrl?: string | null;
}

const DAILY_HEADLINES = [
  "Fresh Picks Available Today",
  "December Deals · Ready to Ship",
  "Shop Today · Fast Dispatch",
  "Customer Favourites In Stock",
  "Festive Season Picks",
  "Order Now · Direct Bank Transfer",
];

function drawImageContain(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const scale = Math.min(w / img.width, h / img.height);
  const drawW = img.width * scale;
  const drawH = img.height * scale;
  const dx = x + (w - drawW) / 2;
  const dy = y + (h - drawH) / 2;
  ctx.drawImage(img, dx, dy, drawW, drawH);
}

/**
 * Generates 2 ready-designed daily multi-product business cards (1080x1350)
 * for merchants to post on WhatsApp Status, Instagram, or X every day.
 */
export async function generateDailyBusinessCardDataUrl(opts: {
  businessName: string;
  displayPath: string;
  targetUrl: string;
  products: DailyCardProduct[];
  version: "grid" | "festive";
}): Promise<string> {
  const width = 1080;
  const height = 1350;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas not supported");

  const isFestive = opts.version === "festive";
  const dayIdx = new Date().getDate() % DAILY_HEADLINES.length;
  const headline = isFestive ? "Festive December Showcase" : DAILY_HEADLINES[dayIdx];

  // Background
  const bg = ctx.createLinearGradient(0, 0, width, height);
  if (isFestive) {
    bg.addColorStop(0, "#052E23");
    bg.addColorStop(1, "#0B4F39");
  } else {
    bg.addColorStop(0, "#00A859");
    bg.addColorStop(1, "#047857");
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Header
  ctx.textAlign = "center";
  ctx.fillStyle = isFestive ? "#FCD34D" : "rgba(255,255,255,0.88)";
  ctx.font = "800 28px system-ui, -apple-system, sans-serif";
  ctx.fillText(headline.toUpperCase(), width / 2, 74);

  ctx.fillStyle = "#FFFFFF";
  ctx.font = "900 56px system-ui, -apple-system, sans-serif";
  ctx.fillText(opts.businessName.slice(0, 26), width / 2, 138);

  // White Showcase Card
  const cardX = 56;
  const cardY = 178;
  const cardW = width - 112;
  const cardH = 1030;

  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, 38);
  ctx.fill();

  const items = opts.products.slice(0, 4);
  const cols = 2;
  const gap = 24;
  const pad = 36;
  const cellW = (cardW - pad * 2 - gap) / cols;
  const cellH = 370;

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = cardX + pad + col * (cellW + gap);
    const y = cardY + pad + row * (cellH + gap);

    ctx.fillStyle = "#F9FAFB";
    ctx.beginPath();
    ctx.roundRect(x, y, cellW, cellH, 24);
    ctx.fill();
    ctx.strokeStyle = "#E5E7EB";
    ctx.lineWidth = 2;
    ctx.stroke();

    const imgBoxH = 246;
    if (item.imageUrl) {
      const img = await loadImageSafe(item.imageUrl);
      if (img) {
        drawImageContain(ctx, img, x + 12, y + 12, cellW - 24, imgBoxH - 12);
      }
    }

    ctx.textAlign = "left";
    ctx.fillStyle = "#111827";
    ctx.font = "800 26px system-ui, -apple-system, sans-serif";
    ctx.fillText(item.name.slice(0, 22), x + 18, y + imgBoxH + 42);

    ctx.fillStyle = "#00A859";
    ctx.font = "900 32px system-ui, -apple-system, sans-serif";
    ctx.fillText(`₦${item.priceNaira}`, x + 18, y + imgBoxH + 88);
  }

  // Footer inside card: Link + QR
  const footerY = cardY + cardH - 185;
  ctx.strokeStyle = "#E5E7EB";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cardX + pad, footerY - 20);
  ctx.lineTo(cardX + cardW - pad, footerY - 20);
  ctx.stroke();

  ctx.textAlign = "left";
  ctx.fillStyle = "#6B7280";
  ctx.font = "700 24px system-ui, -apple-system, sans-serif";
  ctx.fillText("SHOP ALL ITEMS ONLINE", cardX + pad, footerY + 26);

  ctx.fillStyle = isFestive ? "#FEF3C7" : "#E8F8EF";
  ctx.beginPath();
  ctx.roundRect(cardX + pad, footerY + 48, 560, 74, 18);
  ctx.fill();

  ctx.fillStyle = isFestive ? "#92400E" : "#007A41";
  ctx.font = "800 28px ui-monospace, SFMono-Regular, monospace";
  ctx.fillText(opts.displayPath.slice(0, 32), cardX + pad + 22, footerY + 94);

  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&margin=4&data=${encodeURIComponent(
    opts.targetUrl
  )}`;
  const qrImg = await loadImageSafe(qrUrl);
  const qrSize = 148;
  const qrX = cardX + cardW - pad - qrSize;
  const qrY = footerY - 4;
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.roundRect(qrX - 6, qrY - 6, qrSize + 12, qrSize + 12, 16);
  ctx.fill();
  if (qrImg) {
    ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);
  }

  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(255,255,255,0.88)";
  ctx.font = "700 26px system-ui, -apple-system, sans-serif";
  ctx.fillText("Powered by ondar.ng · 6-hour stock hold · Direct bank transfer", width / 2, 1278);

  return canvas.toDataURL("image/png");
}
