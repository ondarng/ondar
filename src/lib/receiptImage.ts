import { toPng } from "html-to-image";

export interface ReceiptImageData {
  businessName: string;
  storeSlug: string;
  logoUrl?: string | null;
  orderNumber: number;
  placedDate: string;
  verifiedTime: string;
  customerName: string;
  customerPhone?: string | null;
  paymentMethod: string;
  reference: string;
  items: Array<{
    name: string;
    quantity: number;
    unitPriceText: string;
    lineTotalText: string;
  }>;
  subtotalText: string;
  deliveryText: string;
  feeText?: string | null;
  totalPaidText: string;
  refundedText?: string | null;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    if (!src.startsWith("data:")) {
      img.crossOrigin = "anonymous";
    }
    const timer = setTimeout(() => resolve(null), 3500);
    img.onload = async () => {
      try {
        if (typeof img.decode === "function") {
          await img.decode();
        }
      } catch {
        // Ignore decode warning if image already loaded
      }
      clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}

function triggerDataUrlDownload(dataUrl: string, filename: string) {
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

/**
 * Captures the exact live DOM receipt card (matching the PDF/HTML receipt pixel-for-pixel,
 * including the store logo) at 3x retina resolution, framed cleanly on a soft background.
 * Falls back to offscreen canvas rendering if DOM capture is blocked by the browser.
 */
export async function captureReceiptElementAsPng(
  element: HTMLElement | null,
  orderNumber: number,
  fallbackData: ReceiptImageData
): Promise<void> {
  if (!element) {
    return downloadReceiptAsPng(fallbackData);
  }

  try {
    // Ensure any <img> inside the receipt card (e.g. store logo) is decoded before snapshot
    const imgs = Array.from(element.querySelectorAll("img"));
    await Promise.all(
      imgs.map(async (img) => {
        try {
          if (!img.complete) {
            await new Promise<void>((res) => {
              img.addEventListener("load", () => res(), { once: true });
              img.addEventListener("error", () => res(), { once: true });
              setTimeout(res, 2000);
            });
          }
          if (typeof img.decode === "function") {
            await img.decode();
          }
        } catch {
          // Continue snapshot
        }
      })
    );

    const cardPngDataUrl = await toPng(element, {
      pixelRatio: 3,
      cacheBust: false,
      backgroundColor: "#FFFFFF",
    });

    const cardImg = await loadImage(cardPngDataUrl);
    if (!cardImg || !cardImg.naturalWidth || !cardImg.naturalHeight) {
      triggerDataUrlDownload(cardPngDataUrl, `ondar-receipt-${orderNumber}.png`);
      return;
    }

    // Frame the captured 3x card on a clean off-white canvas so rounded borders look crisp
    const margin = 48;
    const canvas = document.createElement("canvas");
    canvas.width = cardImg.naturalWidth + margin * 2;
    canvas.height = cardImg.naturalHeight + margin * 2;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      triggerDataUrlDownload(cardPngDataUrl, `ondar-receipt-${orderNumber}.png`);
      return;
    }

    ctx.fillStyle = "#F5F5F4";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(cardImg, margin, margin);

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob) {
      triggerDataUrlDownload(cardPngDataUrl, `ondar-receipt-${orderNumber}.png`);
      return;
    }

    const url = URL.createObjectURL(blob);
    triggerDataUrlDownload(url, `ondar-receipt-${orderNumber}.png`);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  } catch (err) {
    console.warn("DOM receipt capture fallback to canvas:", err);
    await downloadReceiptAsPng(fallbackData);
  }
}

/**
 * Fallback offscreen HTML5 canvas renderer for environments blocking SVG foreignObject.
 */
export async function downloadReceiptAsPng(data: ReceiptImageData): Promise<void> {
  const outerW = 820;
  const cardPad = 30;
  const cardX = cardPad;
  const cardY = cardPad;
  const cardW = outerW - cardPad * 2;
  const innerPad = 40;
  const leftX = cardX + innerPad;
  const rightX = cardX + cardW - innerPad;

  const lineH = 50;
  const headerH = 266;
  const itemsH = Math.max(1, data.items.length) * lineH + 46;
  const totalsH = 192 + (data.feeText ? 34 : 0) + (data.refundedText ? 34 : 0);
  const footerH = 166;
  const cardH = headerH + itemsH + totalsH + footerH;
  const outerH = cardH + cardPad * 2;

  const scale = 2;
  const canvas = document.createElement("canvas");
  canvas.width = outerW * scale;
  canvas.height = outerH * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.scale(scale, scale);

  ctx.fillStyle = "#F5F5F4";
  ctx.fillRect(0, 0, outerW, outerH);

  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.06)";
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, 24);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, 24);
  ctx.clip();
  ctx.fillStyle = "#00A859";
  ctx.fillRect(cardX, cardY, cardW, 12);
  ctx.restore();

  ctx.strokeStyle = "#E5E5E5";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, 24);
  ctx.stroke();

  const headerTop = cardY + 40;
  const logoSize = 60;

  const logoSrc =
    data.logoUrl && /^https?:\/\//i.test(data.logoUrl) && data.storeSlug
      ? `/api/images/logo/${encodeURIComponent(data.storeSlug)}`
      : data.logoUrl || null;
  const loadedLogo = logoSrc ? await loadImage(logoSrc) : null;
  if (loadedLogo) {
    const natW = loadedLogo.naturalWidth || logoSize;
    const natH = loadedLogo.naturalHeight || logoSize;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(leftX, headerTop, logoSize, logoSize, 14);
    ctx.clip();
    ctx.fillStyle = "#FAFAFA";
    ctx.fillRect(leftX, headerTop, logoSize, logoSize);
    const ratio = Math.min((logoSize - 6) / natW, (logoSize - 6) / natH);
    const dw = natW * ratio;
    const dh = natH * ratio;
    ctx.drawImage(
      loadedLogo,
      leftX + (logoSize - dw) / 2,
      headerTop + (logoSize - dh) / 2,
      dw,
      dh
    );
    ctx.restore();
    ctx.strokeStyle = "#E5E5E5";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(leftX, headerTop, logoSize, logoSize, 14);
    ctx.stroke();
  } else {
    ctx.fillStyle = "#E6F7EF";
    ctx.beginPath();
    ctx.roundRect(leftX, headerTop, logoSize, logoSize, 14);
    ctx.fill();
    ctx.fillStyle = "#00A859";
    ctx.font = "800 26px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(
      (data.businessName || "O").slice(0, 1).toUpperCase(),
      leftX + logoSize / 2,
      headerTop + 39
    );
    ctx.textAlign = "left";
  }

  const textX = leftX + logoSize + 16;
  let y = headerTop + 26;

  ctx.fillStyle = "#171717";
  ctx.font = "800 24px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
  ctx.fillText((data.businessName || "Ondar Store").slice(0, 26), textX, y);

  ctx.fillStyle = "#E6F7EF";
  ctx.beginPath();
  ctx.roundRect(rightX - 92, headerTop + 6, 92, 32, 16);
  ctx.fill();
  ctx.strokeStyle = "#B3E8CE";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = "#00703C";
  ctx.font = "800 13px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("PAID", rightX - 46, headerTop + 27);
  ctx.textAlign = "left";

  y += 24;
  ctx.fillStyle = "#737373";
  ctx.font = "600 13px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
  const subtitlePrefix = "Official Store Receipt · ";
  ctx.fillText(subtitlePrefix, textX, y);
  const prefixW = ctx.measureText(subtitlePrefix).width;
  ctx.fillStyle = "#00A859";
  ctx.fillText(`${data.storeSlug}.ondar.ng`, textX + prefixW, y);

  y = headerTop + logoSize + 24;
  ctx.strokeStyle = "#E5E5E5";
  ctx.lineWidth = 1;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(leftX, y);
  ctx.lineTo(rightX, y);
  ctx.stroke();
  ctx.setLineDash([]);

  y += 22;
  ctx.fillStyle = "#FAFAFA";
  ctx.beginPath();
  ctx.roundRect(leftX, y, rightX - leftX, 96, 16);
  ctx.fill();
  ctx.strokeStyle = "#F0F0F0";
  ctx.stroke();

  const col2X = leftX + (rightX - leftX) / 2 + 12;
  ctx.fillStyle = "#A3A3A3";
  ctx.font = "700 11px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
  ctx.fillText("RECEIPT NO.", leftX + 18, y + 26);
  ctx.fillText("BILLED TO", col2X, y + 26);

  ctx.fillStyle = "#171717";
  ctx.font = "800 17px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
  ctx.fillText(`#OND-${data.orderNumber}`, leftX + 18, y + 52);
  ctx.fillText(data.customerName.slice(0, 24), col2X, y + 52);

  ctx.fillStyle = "#737373";
  ctx.font = "500 13px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
  ctx.fillText(data.placedDate, leftX + 18, y + 76);
  if (data.customerPhone) {
    ctx.fillText(data.customerPhone, col2X, y + 76);
  }

  y += 130;

  ctx.fillStyle = "#171717";
  ctx.font = "800 16px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
  ctx.fillText("Items", leftX, y);
  y += 28;

  for (const item of data.items) {
    ctx.fillStyle = "#171717";
    ctx.font = "600 15px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
    const label = `${item.name} × ${item.quantity}`.slice(0, 44);
    ctx.fillText(label, leftX, y);

    ctx.textAlign = "right";
    ctx.font = "700 15px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
    ctx.fillText(item.lineTotalText, rightX, y);
    ctx.textAlign = "left";

    y += 19;
    ctx.fillStyle = "#737373";
    ctx.font = "400 13px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
    ctx.fillText(`${item.unitPriceText} each`, leftX, y);
    y += 31;
  }

  ctx.strokeStyle = "#EEEEEE";
  ctx.beginPath();
  ctx.moveTo(leftX, y);
  ctx.lineTo(rightX, y);
  ctx.stroke();
  y += 30;

  const drawRow = (label: string, value: string, bold = false, color = "#525252") => {
    ctx.fillStyle = color;
    ctx.font = bold
      ? "800 19px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
      : "500 15px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
    ctx.fillText(label, leftX, y);
    ctx.textAlign = "right";
    ctx.fillText(value, rightX, y);
    ctx.textAlign = "left";
    y += bold ? 38 : 30;
  };

  drawRow("Subtotal", data.subtotalText);
  drawRow("Delivery", data.deliveryText);
  if (data.feeText) {
    drawRow("Customer-paid fee", data.feeText);
  }
  y += 6;
  drawRow("Total paid", data.totalPaidText, true, "#171717");
  if (data.refundedText) {
    drawRow("Refunds recorded", data.refundedText, false, "#DC2626");
  }

  y += 10;
  ctx.strokeStyle = "#E5E5E5";
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(leftX, y);
  ctx.lineTo(rightX, y);
  ctx.stroke();
  ctx.setLineDash([]);
  y += 28;

  const drawMeta = (k: string, v: string) => {
    ctx.fillStyle = "#737373";
    ctx.font = "500 13px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
    ctx.fillText(k, leftX, y);
    ctx.textAlign = "right";
    ctx.fillStyle = "#404040";
    ctx.font = "600 13px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
    ctx.fillText(v, rightX, y);
    ctx.textAlign = "left";
    y += 24;
  };

  drawMeta("Payment method", data.paymentMethod);
  drawMeta("Reference", data.reference);
  drawMeta("Verified", data.verifiedTime);

  y += 16;
  ctx.strokeStyle = "#F5F5F5";
  ctx.beginPath();
  ctx.moveTo(leftX, y);
  ctx.lineTo(rightX, y);
  ctx.stroke();
  y += 26;

  ctx.fillStyle = "#00A859";
  ctx.font = "700 13px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("Powered by ondar.ng · Thank you for your patronage", outerW / 2, y);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) return;

  const url = URL.createObjectURL(blob);
  triggerDataUrlDownload(url, `ondar-receipt-${data.orderNumber}.png`);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
