import type React from "react";

export interface StorefrontAccentTheme {
  accentHex: string;
  accentTextHex: string;
  accentSoftBg: string;
  cssVars: React.CSSProperties;
}

const DEFAULT_ACCENT = "#14110F";

function parseHex(hex?: string | null): [number, number, number] | null {
  if (!hex || typeof hex !== "string") return null;
  const clean = hex.trim().replace(/^#/, "");
  if (/^[0-9a-f]{3}$/i.test(clean)) {
    return [
      parseInt(clean[0] + clean[0], 16),
      parseInt(clean[1] + clean[1], 16),
      parseInt(clean[2] + clean[2], 16),
    ];
  }
  if (/^[0-9a-f]{6}$/i.test(clean)) {
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16),
    ];
  }
  return null;
}

function relativeLuminance([r, g, b]: [number, number, number]): number {
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

function contrastRatio(l1: number, l2: number): number {
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function resolveStorefrontAccent(brandColor?: string | null): StorefrontAccentTheme {
  const rgb = parseHex(brandColor);
  if (!rgb) {
    return {
      accentHex: DEFAULT_ACCENT,
      accentTextHex: "#FFFFFF",
      accentSoftBg: "#F3EEE5",
      cssVars: {
        "--store-accent": DEFAULT_ACCENT,
        "--store-accent-fg": "#FFFFFF",
        "--store-accent-soft": "#F3EEE5",
      } as React.CSSProperties,
    };
  }

  const normalizedHex = `#${rgb.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
  const lum = relativeLuminance(rgb);
  const whiteContrast = contrastRatio(1, lum);
  const darkLum = relativeLuminance([20, 17, 15]); // #14110F
  const darkContrast = contrastRatio(lum, darkLum);

  // Pick foreground ensuring WCAG AA (>= 4.5:1)
  const accentTextHex = whiteContrast >= 4.5 || whiteContrast >= darkContrast ? "#FFFFFF" : "#14110F";
  const accentSoftBg = `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.1)`;

  return {
    accentHex: normalizedHex,
    accentTextHex,
    accentSoftBg,
    cssVars: {
      "--store-accent": normalizedHex,
      "--store-accent-fg": accentTextHex,
      "--store-accent-soft": accentSoftBg,
    } as React.CSSProperties,
  };
}
