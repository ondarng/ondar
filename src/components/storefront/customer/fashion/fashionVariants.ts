export interface RawFashionVariant {
  id: string;
  title: string;
  priceKobo: string | null;
  stockOnHand: number;
  stockReserved: number;
  imageUrl?: string | null;
  options: unknown;
}

export interface FashionColorOption {
  label: string;
  swatchHex: string;
  isLight: boolean;
}

export interface FashionOptionGroup {
  key: string;
  values: string[];
}

export interface ParsedFashionVariants {
  hasVariants: boolean;
  colorKey: string | null;
  colors: FashionColorOption[];
  sizeKey: string | null;
  sizes: string[];
  otherGroups: FashionOptionGroup[];
  normalizedVariants: Array<{
    raw: RawFashionVariant;
    color: string | null;
    size: string | null;
    other: Record<string, string>;
    available: number;
  }>;
}

export interface FashionVariantSelection {
  color: string | null;
  size: string | null;
  other: Record<string, string>;
}

const COLOR_HEX_MAP: Record<string, string> = {
  black: "#18181B",
  obsidian: "#1C1917",
  jet: "#0A0A0A",
  onyx: "#171717",
  charcoal: "#27272A",
  slate: "#475569",
  grey: "#71717A",
  gray: "#71717A",
  ash: "#A1A1AA",
  silver: "#CBD5E1",
  white: "#FFFFFF",
  ivory: "#F5F2EB",
  cream: "#F3EDE2",
  "off-white": "#F4F1EA",
  "off white": "#F4F1EA",
  milk: "#F7F4EC",
  pearl: "#EFECE6",
  bone: "#E7E2D8",
  beige: "#DFD3C3",
  nude: "#D8BFA9",
  sand: "#C2A886",
  oat: "#D6CFC2",
  stone: "#A8A29E",
  taupe: "#8C7D70",
  khaki: "#A39374",
  camel: "#C19A6B",
  tan: "#B88A58",
  caramel: "#A66A38",
  cognac: "#6E4F3A",
  cinnamon: "#8B4A2B",
  rust: "#9A3412",
  terracotta: "#A44A3F",
  clay: "#B05B45",
  "burnt orange": "#C2410C",
  orange: "#EA580C",
  coral: "#E06D53",
  peach: "#F2B8A2",
  apricot: "#EAB38F",
  brown: "#5C4033",
  chocolate: "#3E2723",
  espresso: "#4A3728",
  coffee: "#4B3621",
  mocha: "#6F4E37",
  cocoa: "#5D4037",
  walnut: "#4E3524",
  maroon: "#5C1A1B",
  burgundy: "#6B2D39",
  wine: "#5E2129",
  oxblood: "#4A151B",
  crimson: "#991B1B",
  red: "#B91C1C",
  scarlet: "#DC2626",
  cherry: "#881337",
  pink: "#EC4899",
  blush: "#E8B4B8",
  rose: "#C97A7E",
  "dusty pink": "#D4A3A8",
  fuchsia: "#C026D3",
  magenta: "#A21CAF",
  berry: "#701A75",
  plum: "#581C87",
  purple: "#6B21A8",
  lilac: "#C4B5FD",
  lavender: "#B8A9C9",
  violet: "#7C3AED",
  mauve: "#9E7B9B",
  navy: "#172554",
  midnight: "#0F172A",
  indigo: "#1E3A5F",
  cobalt: "#1D4ED8",
  "royal blue": "#1E40AF",
  blue: "#2563EB",
  denim: "#3B5998",
  sky: "#7DD3FC",
  "sky blue": "#7DD3FC",
  "baby blue": "#BAE6FD",
  "powder blue": "#B0C4DE",
  teal: "#115E59",
  turquoise: "#0D9488",
  cyan: "#0891B2",
  aqua: "#2DD4BF",
  emerald: "#047857",
  forest: "#14532D",
  "forest green": "#14532D",
  "bottle green": "#093824",
  hunter: "#2D4739",
  green: "#15803D",
  sage: "#2D4739",
  olive: "#4B5320",
  moss: "#556B2F",
  army: "#4B5320",
  mint: "#A7F3D0",
  pistachio: "#93C572",
  lime: "#65A30D",
  yellow: "#EAB308",
  mustard: "#CA8A04",
  ochre: "#B45309",
  gold: "#C5A059",
  champagne: "#E6D5B8",
  bronze: "#8C6239",
  copper: "#B87333",
};

const FALLBACK_EDITORIAL_SWATCHES = [
  "#4A3728",
  "#2D4739",
  "#1E3A5F",
  "#6B2D39",
  "#6E4F3A",
  "#27272A",
  "#8C7D70",
  "#A44A3F",
];

const KNOWN_SIZE_REGEX =
  /^(xxs|xs|s|m|l|xl|xxl|xxxl|[2-6]xl|one\s*size|free\s*size|os|small|medium|large|uk\s*\d{1,2}|us\s*\d{1,2}|eu\s*\d{2}|\d{1,2}|[2-5]\d(\.\d)?)$/i;

const COLOR_KEY_REGEX = /^(colou?r|shade|hue|tone|wash|finish|print|pattern)$/i;
const SIZE_KEY_REGEX = /^(size|sizes|uk\s*size|us\s*size|eu\s*size|waist|fit)$/i;

function isLightHex(hex: string): boolean {
  const clean = hex.replace("#", "");
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  if (full.length !== 6) return false;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.78;
}

export function resolveColorSwatchHex(label: string): { swatchHex: string; isLight: boolean } {
  const raw = (label || "").trim();
  if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(raw)) {
    return { swatchHex: raw, isLight: isLightHex(raw) };
  }

  const lower = raw.toLowerCase();
  if (COLOR_HEX_MAP[lower]) {
    const hex = COLOR_HEX_MAP[lower];
    return { swatchHex: hex, isLight: isLightHex(hex) };
  }

  // Substring match (e.g. "Adire Indigo" -> indigo, "Deep Olive" -> olive)
  const matchedKey = Object.keys(COLOR_HEX_MAP)
    .sort((a, b) => b.length - a.length)
    .find((k) => lower.includes(k));
  if (matchedKey) {
    const hex = COLOR_HEX_MAP[matchedKey];
    return { swatchHex: hex, isLight: isLightHex(hex) };
  }

  let hash = 0;
  for (let i = 0; i < lower.length; i++) {
    hash = (hash * 31 + lower.charCodeAt(i)) >>> 0;
  }
  const hex = FALLBACK_EDITORIAL_SWATCHES[hash % FALLBACK_EDITORIAL_SWATCHES.length];
  return { swatchHex: hex, isLight: isLightHex(hex) };
}

function isKnownColorName(val: string): boolean {
  const lower = val.trim().toLowerCase();
  if (!lower) return false;
  if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(lower)) return true;
  if (COLOR_HEX_MAP[lower]) return true;
  return Object.keys(COLOR_HEX_MAP).some((k) => k.length >= 4 && lower.includes(k));
}

function isKnownSizeValue(val: string): boolean {
  return KNOWN_SIZE_REGEX.test(val.trim());
}

export function parseFashionVariants(
  variants: RawFashionVariant[] | undefined | null,
  trackStock = true
): ParsedFashionVariants {
  if (!variants || variants.length === 0) {
    return {
      hasVariants: false,
      colorKey: null,
      colors: [],
      sizeKey: null,
      sizes: [],
      otherGroups: [],
      normalizedVariants: [],
    };
  }

  // Extract option key-values per variant, falling back to title parsing when options JSON is empty
  const extractedPerVariant: Array<{
    raw: RawFashionVariant;
    map: Record<string, string>;
  }> = variants.map((v) => {
    const map: Record<string, string> = {};
    if (v.options && typeof v.options === "object" && !Array.isArray(v.options)) {
      for (const [k, val] of Object.entries(v.options as Record<string, unknown>)) {
        if (typeof val === "string" && val.trim()) {
          map[k.trim()] = val.trim();
        }
      }
    }

    if (Object.keys(map).length === 0 && v.title) {
      const parts = v.title
        .split("/")
        .map((s) => s.trim())
        .filter(Boolean);

      if (parts.length >= 2) {
        parts.forEach((part, idx) => {
          if (!map.Size && isKnownSizeValue(part)) {
            map.Size = part;
          } else if (!map.Color && isKnownColorName(part)) {
            map.Color = part;
          } else {
            map[`Option ${idx + 1}`] = part;
          }
        });
      } else if (parts.length === 1) {
        const single = parts[0];
        if (isKnownSizeValue(single)) {
          map.Size = single;
        } else if (isKnownColorName(single)) {
          map.Color = single;
        } else {
          map.Option = single;
        }
      }
    }

    return { raw: v, map };
  });

  // Collect all distinct keys and ordered distinct values
  const allKeys: string[] = [];
  const keyValues = new Map<string, string[]>();

  for (const item of extractedPerVariant) {
    for (const [k, val] of Object.entries(item.map)) {
      if (!keyValues.has(k)) {
        allKeys.push(k);
        keyValues.set(k, []);
      }
      const arr = keyValues.get(k)!;
      if (!arr.includes(val)) {
        arr.push(val);
      }
    }
  }

  let colorKey: string | null = null;
  let sizeKey: string | null = null;

  for (const k of allKeys) {
    if (!colorKey && COLOR_KEY_REGEX.test(k)) {
      colorKey = k;
    } else if (!sizeKey && SIZE_KEY_REGEX.test(k)) {
      sizeKey = k;
    }
  }

  // Secondary heuristic if merchant named a group "Option" or custom label
  for (const k of allKeys) {
    if (k === colorKey || k === sizeKey) continue;
    const vals = keyValues.get(k) || [];
    if (!sizeKey && vals.length > 0 && vals.every(isKnownSizeValue)) {
      sizeKey = k;
    } else if (!colorKey && vals.length > 0 && vals.every(isKnownColorName)) {
      colorKey = k;
    }
  }

  const colors: FashionColorOption[] = colorKey
    ? (keyValues.get(colorKey) || []).map((label) => ({
        label,
        ...resolveColorSwatchHex(label),
      }))
    : [];

  const sizes: string[] = sizeKey ? keyValues.get(sizeKey) || [] : [];

  const otherGroups: FashionOptionGroup[] = allKeys
    .filter((k) => k !== colorKey && k !== sizeKey)
    .map((k) => ({
      key: k,
      values: keyValues.get(k) || [],
    }));

  const normalizedVariants = extractedPerVariant.map(({ raw, map }) => {
    const other: Record<string, string> = {};
    for (const g of otherGroups) {
      if (map[g.key]) other[g.key] = map[g.key];
    }
    const available = trackStock ? Math.max(0, raw.stockOnHand - raw.stockReserved) : 99;
    return {
      raw,
      color: colorKey ? map[colorKey] || null : null,
      size: sizeKey ? map[sizeKey] || null : null,
      other,
      available,
    };
  });

  return {
    hasVariants: true,
    colorKey,
    colors,
    sizeKey,
    sizes,
    otherGroups,
    normalizedVariants,
  };
}

export function getInitialFashionSelection(parsed: ParsedFashionVariants): FashionVariantSelection {
  if (!parsed.hasVariants || parsed.normalizedVariants.length === 0) {
    return { color: null, size: null, other: {} };
  }
  const preferred =
    parsed.normalizedVariants.find((v) => v.available > 0) || parsed.normalizedVariants[0];
  return {
    color: preferred.color,
    size: preferred.size,
    other: { ...preferred.other },
  };
}

export function resolveFashionVariant(
  parsed: ParsedFashionVariants,
  selection: FashionVariantSelection,
  preferField?: "color" | "size" | string
) {
  if (!parsed.hasVariants || parsed.normalizedVariants.length === 0) {
    return null;
  }

  const exact = parsed.normalizedVariants.find((v) => {
    if (parsed.colorKey && v.color !== selection.color) return false;
    if (parsed.sizeKey && v.size !== selection.size) return false;
    for (const g of parsed.otherGroups) {
      if (v.other[g.key] !== selection.other[g.key]) return false;
    }
    return true;
  });

  if (exact) return exact;

  // Fallback to best match prioritizing the dimension the shopper just tapped
  const candidates = parsed.normalizedVariants.filter((v) => {
    if (preferField === "color" && parsed.colorKey) return v.color === selection.color;
    if (preferField === "size" && parsed.sizeKey) return v.size === selection.size;
    if (preferField && selection.other[preferField]) {
      return v.other[preferField] === selection.other[preferField];
    }
    if (parsed.colorKey && selection.color) return v.color === selection.color;
    return true;
  });

  return (
    candidates.find((v) => v.available > 0) ||
    candidates[0] ||
    parsed.normalizedVariants.find((v) => v.available > 0) ||
    parsed.normalizedVariants[0]
  );
}

export function isSizeAvailableForSelection(
  parsed: ParsedFashionVariants,
  selection: FashionVariantSelection,
  candidateSize: string
): boolean {
  const matches = parsed.normalizedVariants.filter((v) => {
    if (v.size !== candidateSize) return false;
    if (parsed.colorKey && selection.color && v.color !== selection.color) return false;
    return true;
  });
  if (matches.length === 0) return false;
  return matches.some((m) => m.available > 0);
}

export function formatSizeLabel(size: string | null | undefined): string {
  const trimmed = (size || "").trim();
  if (!trimmed) return "";
  if (
    /^(\d*x)?(xs|s|m|l|xl)$/i.test(trimmed) ||
    /^\d+xl$/i.test(trimmed) ||
    /^os$/i.test(trimmed)
  ) {
    return trimmed.toUpperCase();
  }
  return trimmed;
}

export function computeDiscountPct(originalKobo: number, effectiveKobo: number): number {
  if (!originalKobo || originalKobo <= effectiveKobo || effectiveKobo < 0) return 0;
  return Math.round(((originalKobo - effectiveKobo) / originalKobo) * 100);
}
