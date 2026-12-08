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
 * Generates 2 agency-grade 1080x1350 daily multi-product business cards:
 * - "grid": Warm Editorial Lookbook (cream canvas, floating price pills, crisp shadows)
 * - "festive": Midnight Gold Drop (deep obsidian-emerald spotlight, gold accents)
 * Dynamically adapts layout for 1 to 6 products with uncropped `contain` framing.
 */
export async function generateDailyBusinessCardDataUrl(opts: {
  businessName: string;
  logoUrl?: string | null;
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
  const headline = isFestive ? "DECEMBER DROP · LIMITED STOCK" : DAILY_HEADLINES[dayIdx].toUpperCase();
  const dateLabel = new Date().toLocaleDateString("en-NG", { day: "numeric", month: "short" }).toUpperCase();

  // 1. Canvas Background + Atmospheric Accent
  if (isFestive) {
    const bg = ctx.createLinearGradient(0, 0, width, height);
    bg.addColorStop(0, "#021811");
    bg.addColorStop(0.5, "#063626");
    bg.addColorStop(1, "#031D15");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    // Warm radial spotlight behind showcase
    const glow = ctx.createRadialGradient(width / 2, 560, 60, width / 2, 560, 560);
    glow.addColorStop(0, "rgba(251, 191, 36, 0.16)");
    glow.addColorStop(0.6, "rgba(16, 185, 129, 0.12)");
    glow.addColorStop(1, "rgba(2, 24, 17, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);

    // Outer hairline gold frame
    ctx.strokeStyle = "rgba(252, 211, 77, 0.35)";
    ctx.lineWidth = 2;
    ctx.strokeRect(28, 28, width - 56, height - 56);
  } else {
    // Warm editorial cream
    ctx.fillStyle = "#F6F3EC";
    ctx.fillRect(0, 0, width, height);

    // Subtle top emerald accent band
    ctx.fillStyle = "#064E3B";
    ctx.fillRect(0, 0, width, 14);

    // Editorial outer hairline frame
    ctx.strokeStyle = "#E2DDD2";
    ctx.lineWidth = 2;
    ctx.strokeRect(28, 34, width - 56, height - 62);
  }

  // 2. Masthead: Optional Merchant Logo + Eyebrow Pill + Brand Name
  let cursorY = 72;
  if (opts.logoUrl) {
    const logoImg = await loadImageSafe(opts.logoUrl);
    if (logoImg) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(width / 2, cursorY + 34, 34, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(width / 2 - 34, cursorY, 68, 68);
      drawImageContain(ctx, logoImg, width / 2 - 30, cursorY + 4, 60, 60);
      ctx.restore();

      ctx.strokeStyle = isFestive ? "#FCD34D" : "#00A859";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(width / 2, cursorY + 34, 35, 0, Math.PI * 2);
      ctx.stroke();
      cursorY += 86;
    }
  }

  // Eyebrow Pill
  const pillText = `${headline}  ·  ${dateLabel}`;
  ctx.font = "800 21px system-ui, -apple-system, sans-serif";
  const pillW = Math.min(width - 140, ctx.measureText(pillText).width + 44);
  ctx.fillStyle = isFestive ? "rgba(252, 211, 77, 0.14)" : "#111827";
  ctx.beginPath();
  ctx.roundRect((width - pillW) / 2, cursorY, pillW, 40, 20);
  ctx.fill();
  if (isFestive) {
    ctx.strokeStyle = "rgba(252, 211, 77, 0.45)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.textAlign = "center";
  ctx.fillStyle = isFestive ? "#FCD34D" : "#FFFFFF";
  ctx.fillText(pillText, width / 2, cursorY + 27);

  cursorY += 96;
  ctx.fillStyle = isFestive ? "#FFFFFF" : "#111827";
  ctx.font = "900 54px system-ui, -apple-system, sans-serif";
  ctx.fillText(opts.businessName.slice(0, 26), width / 2, cursorY);

  // 3. Adaptive Showcase Grid (1 to 6 products)
  const items = opts.products.slice(0, 6);
  const gridTop = cursorY + 34;
  const footerTop = 1104;
  const gridX = 58;
  const gridW = width - 116;
  const gridH = footerTop - gridTop - 24;
  const gap = 22;

  type CellBox = { x: number; y: number; w: number; h: number };
  const cells: CellBox[] = [];

  if (items.length <= 1) {
    cells.push({ x: gridX, y: gridTop, w: gridW, h: gridH });
  } else if (items.length === 2) {
    const cw = (gridW - gap) / 2;
    cells.push({ x: gridX, y: gridTop, w: cw, h: gridH });
    cells.push({ x: gridX + cw + gap, y: gridTop, w: cw, h: gridH });
  } else if (items.length === 3) {
    const topH = Math.round(gridH * 0.52);
    const botH = gridH - topH - gap;
    const cw = (gridW - gap) / 2;
    cells.push({ x: gridX, y: gridTop, w: gridW, h: topH });
    cells.push({ x: gridX, y: gridTop + topH + gap, w: cw, h: botH });
    cells.push({ x: gridX + cw + gap, y: gridTop + topH + gap, w: cw, h: botH });
  } else if (items.length === 4) {
    const cw = (gridW - gap) / 2;
    const ch = (gridH - gap) / 2;
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 2; c++) {
        cells.push({ x: gridX + c * (cw + gap), y: gridTop + r * (ch + gap), w: cw, h: ch });
      }
    }
  } else {
    // 5 or 6 products: 3 columns x 2 rows
    const cols = 3;
    const rows = 2;
    const cw = (gridW - gap * (cols - 1)) / cols;
    const ch = (gridH - gap * (rows - 1)) / rows;
    for (let i = 0; i < items.length; i++) {
      const r = Math.floor(i / cols);
      const c = i % cols;
      cells.push({ x: gridX + c * (cw + gap), y: gridTop + r * (ch + gap), w: cw, h: ch });
    }
  }

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const box = cells[i];

    // Soft card drop shadow
    ctx.save();
    ctx.shadowColor = isFestive ? "rgba(0, 0, 0, 0.45)" : "rgba(17, 24, 39, 0.08)";
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 10;
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.roundRect(box.x, box.y, box.w, box.h, 26);
    ctx.fill();
    ctx.restore();

    // Crisp border
    ctx.strokeStyle = isFestive ? "rgba(252, 211, 77, 0.25)" : "#E7E2D8";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(box.x, box.y, box.w, box.h, 26);
    ctx.stroke();

    // Inner photo stage
    const footerStripH = items.length >= 5 ? 74 : 84;
    const stageH = box.h - footerStripH - 16;
    ctx.fillStyle = "#F8F7F4";
    ctx.beginPath();
    ctx.roundRect(box.x + 12, box.y + 12, box.w - 24, stageH, 18);
    ctx.fill();

    if (item.imageUrl) {
      const img = await loadImageSafe(item.imageUrl);
      if (img) {
        drawImageContain(ctx, img, box.x + 20, box.y + 20, box.w - 40, stageH - 16);
      }
    }

    // Floating Price Tag Pill (top-right of photo stage)
    const priceLabel = `₦${item.priceNaira}`;
    ctx.font = items.length >= 5 ? "900 22px system-ui, -apple-system, sans-serif" : "900 26px system-ui, -apple-system, sans-serif";
    const tagW = ctx.measureText(priceLabel).width + 28;
    const tagH = items.length >= 5 ? 38 : 44;
    const tagX = box.x + box.w - tagW - 22;
    const tagY = box.y + 22;

    ctx.fillStyle = isFestive ? "#064E3B" : "#111827";
    ctx.beginPath();
    ctx.roundRect(tagX, tagY, tagW, tagH, 14);
    ctx.fill();
    if (isFestive) {
      ctx.strokeStyle = "#FCD34D";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    ctx.textAlign = "center";
    ctx.fillStyle = isFestive ? "#FCD34D" : "#FFFFFF";
    ctx.fillText(priceLabel, tagX + tagW / 2, tagY + (items.length >= 5 ? 26 : 30));

    // Product Title in bottom strip
    ctx.textAlign = "left";
    ctx.fillStyle = "#111827";
    ctx.font = items.length >= 5 ? "800 21px system-ui, -apple-system, sans-serif" : "800 25px system-ui, -apple-system, sans-serif";
    const maxChars = items.length >= 5 ? 18 : items.length === 1 ? 42 : 24;
    ctx.fillText(item.name.slice(0, maxChars), box.x + 20, box.y + box.h - (footerStripH / 2) + 8);
  }

  // 4. Bottom CTA Card + QR Code
  const ctaX = 58;
  const ctaY = footerTop;
  const ctaW = width - 116;
  const ctaH = 180;

  ctx.fillStyle = isFestive ? "#FFFFFF" : "#064E3B";
  ctx.beginPath();
  ctx.roundRect(ctaX, ctaY, ctaW, ctaH, 28);
  ctx.fill();

  ctx.textAlign = "left";
  ctx.fillStyle = isFestive ? "#047857" : "#A7F3D0";
  ctx.font = "800 21px system-ui, -apple-system, sans-serif";
  ctx.fillText("TAP LINK OR SCAN TO ORDER · 6H STOCK HOLD", ctaX + 32, ctaY + 52);

  ctx.fillStyle = isFestive ? "#F3F4F6" : "rgba(255,255,255,0.14)";
  ctx.beginPath();
  ctx.roundRect(ctaX + 32, ctaY + 72, 650, 72, 16);
  ctx.fill();

  ctx.fillStyle = isFestive ? "#111827" : "#FFFFFF";
  ctx.font = "800 27px ui-monospace, SFMono-Regular, monospace";
  ctx.fillText(opts.displayPath.slice(0, 34), ctaX + 54, ctaY + 117);

  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&margin=4&data=${encodeURIComponent(
    opts.targetUrl
  )}`;
  const qrImg = await loadImageSafe(qrUrl);
  const qrSize = 136;
  const qrX = ctaX + ctaW - qrSize - 24;
  const qrY = ctaY + 22;
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.roundRect(qrX - 6, qrY - 6, qrSize + 12, qrSize + 12, 14);
  ctx.fill();
  if (qrImg) {
    ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);
  }

  ctx.textAlign = "center";
  ctx.fillStyle = isFestive ? "rgba(255,255,255,0.65)" : "#6B7280";
  ctx.font = "600 21px system-ui, -apple-system, sans-serif";
  ctx.fillText("Powered by ondar.ng · Direct Bank Transfer", width / 2, 1316);

  return canvas.toDataURL("image/png");
}
