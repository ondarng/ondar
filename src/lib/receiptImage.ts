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

function loadLogoImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    if (!src.startsWith("data:")) {
      img.crossOrigin = "anonymous";
    }
    const timer = setTimeout(() => resolve(null), 2500);
    img.onload = () => {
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

/**
 * Renders a crisp high-DPI PNG receipt on an offscreen HTML5 canvas and triggers download.
 */
export async function downloadReceiptAsPng(data: ReceiptImageData): Promise<void> {
  const width = 760;
  const lineH = 44;
  const headerH = 264;
  const itemsH = Math.max(1, data.items.length) * lineH + 40;
  const totalsH = 180 + (data.feeText ? 34 : 0) + (data.refundedText ? 34 : 0);
  const footerH = 150;
  const height = headerH + itemsH + totalsH + footerH;

  const scale = 2;
  const canvas = document.createElement("canvas");
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.scale(scale, scale);

  // Background
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, width, height);

  // Top emerald accent bar
  ctx.fillStyle = "#00A859";
  ctx.fillRect(0, 0, width, 14);

  const padX = 48;
  const logoSize = 58;
  const headerTop = 38;

  // Store logo or monogram
  const loadedLogo = data.logoUrl ? await loadLogoImage(data.logoUrl) : null;
  if (loadedLogo) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(padX, headerTop, logoSize, logoSize, 14);
    ctx.clip();
    ctx.fillStyle = "#FAFAFA";
    ctx.fillRect(padX, headerTop, logoSize, logoSize);
    ctx.drawImage(loadedLogo, padX, headerTop, logoSize, logoSize);
    ctx.restore();
    ctx.strokeStyle = "#E5E5E5";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(padX, headerTop, logoSize, logoSize, 14);
    ctx.stroke();
  } else {
    ctx.fillStyle = "#E6F7EF";
    ctx.beginPath();
    ctx.roundRect(padX, headerTop, logoSize, logoSize, 14);
    ctx.fill();
    ctx.fillStyle = "#00A859";
    ctx.font = "800 26px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText((data.businessName || "O").slice(0, 1).toUpperCase(), padX + logoSize / 2, headerTop + 38);
    ctx.textAlign = "left";
  }

  const textX = padX + logoSize + 16;
  let y = headerTop + 26;

  // Store name + PAID badge
  ctx.fillStyle = "#171717";
  ctx.font = "800 26px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
  ctx.fillText((data.businessName || "Ondar Store").slice(0, 26), textX, y);

  // PAID pill
  ctx.fillStyle = "#E6F7EF";
  ctx.beginPath();
  ctx.roundRect(width - padX - 96, headerTop + 6, 96, 34, 17);
  ctx.fill();
  ctx.fillStyle = "#00703C";
  ctx.font = "800 14px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("PAID", width - padX - 48, headerTop + 28);
  ctx.textAlign = "left";

  y += 24;
  ctx.fillStyle = "#00A859";
  ctx.font = "600 14px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
  ctx.fillText(`${data.storeSlug}.ondar.ng · Official Store Receipt`, textX, y);

  // Dashed divider
  y = headerTop + logoSize + 24;
  ctx.strokeStyle = "#E5E5E5";
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(padX, y);
  ctx.lineTo(width - padX, y);
  ctx.stroke();
  ctx.setLineDash([]);

  // Receipt No + Billed To box
  y += 22;
  ctx.fillStyle = "#FAFAFA";
  ctx.beginPath();
  ctx.roundRect(padX, y, width - padX * 2, 92, 14);
  ctx.fill();

  ctx.fillStyle = "#737373";
  ctx.font = "700 12px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
  ctx.fillText("RECEIPT NO.", padX + 20, y + 26);
  ctx.fillText("BILLED TO", width / 2 + 10, y + 26);

  ctx.fillStyle = "#171717";
  ctx.font = "800 18px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
  ctx.fillText(`#OND-${data.orderNumber}`, padX + 20, y + 52);
  ctx.fillText(data.customerName.slice(0, 26), width / 2 + 10, y + 52);

  ctx.fillStyle = "#737373";
  ctx.font = "500 13px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
  ctx.fillText(data.placedDate, padX + 20, y + 74);
  if (data.customerPhone) {
    ctx.fillText(data.customerPhone, width / 2 + 10, y + 74);
  }

  y += 126;

  // Items header
  ctx.fillStyle = "#171717";
  ctx.font = "800 16px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
  ctx.fillText("Items", padX, y);
  y += 26;

  for (const item of data.items) {
    ctx.fillStyle = "#171717";
    ctx.font = "600 16px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
    const label = `${item.name} × ${item.quantity}`.slice(0, 42);
    ctx.fillText(label, padX, y);

    ctx.textAlign = "right";
    ctx.font = "700 16px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
    ctx.fillText(item.lineTotalText, width - padX, y);
    ctx.textAlign = "left";

    y += 18;
    ctx.fillStyle = "#737373";
    ctx.font = "400 13px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
    ctx.fillText(`${item.unitPriceText} each`, padX, y);
    y += 26;
  }

  // Totals divider
  ctx.strokeStyle = "#E5E5E5";
  ctx.beginPath();
  ctx.moveTo(padX, y);
  ctx.lineTo(width - padX, y);
  ctx.stroke();
  y += 30;

  const drawRow = (label: string, value: string, bold = false, color = "#525252") => {
    ctx.fillStyle = color;
    ctx.font = bold
      ? "800 20px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
      : "500 16px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
    ctx.fillText(label, padX, y);
    ctx.textAlign = "right";
    ctx.fillText(value, width - padX, y);
    ctx.textAlign = "left";
    y += bold ? 36 : 30;
  };

  drawRow("Subtotal", data.subtotalText);
  drawRow("Delivery", data.deliveryText);
  if (data.feeText) {
    drawRow("Customer-paid fee", data.feeText);
  }
  y += 4;
  drawRow("Total paid", data.totalPaidText, true, "#171717");
  if (data.refundedText) {
    drawRow("Refunds recorded", data.refundedText, false, "#DC2626");
  }

  // Meta footer
  y += 10;
  ctx.strokeStyle = "#E5E5E5";
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(padX, y);
  ctx.lineTo(width - padX, y);
  ctx.stroke();
  ctx.setLineDash([]);
  y += 28;

  ctx.fillStyle = "#737373";
  ctx.font = "500 13px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
  ctx.fillText(`Payment: ${data.paymentMethod} · Ref: ${data.reference}`, padX, y);
  y += 22;
  ctx.fillText(`Verified: ${data.verifiedTime}`, padX, y);

  y += 38;
  ctx.fillStyle = "#00A859";
  ctx.font = "700 14px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("Powered by ondar.ng · Thank you for your patronage", width / 2, y);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) return;

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `ondar-receipt-${data.orderNumber}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
