export const BANNER_MOTION_STYLES = [
  { id: "none", label: "Static", hint: "No motion" },
  { id: "ken_burns", label: "Ken Burns", hint: "Slow luxury zoom & pan" },
  { id: "auto_fade", label: "Auto-Fade", hint: "Crossfades multi-image banner" },
  { id: "curtain_wipe", label: "Curtain Wipe", hint: "2-photo lookbook reveal" },
  { id: "float_3d", label: "3D Float", hint: "Subtle 3D perspective tilt" },
  { id: "shimmer", label: "Luxury Shimmer", hint: "Soft diagonal light sheen" },
  { id: "card_stack", label: "Card Stack", hint: "Rotating photo stack" },
  { id: "focus_pull", label: "Focus Pull", hint: "Dreamy blur to sharp" },
  { id: "dual_track", label: "Dual Drift", hint: "2-column editorial glide" },
  { id: "magazine_reveal", label: "Magazine Reveal", hint: "Editorial headline & scale" },
] as const;

export type BannerMotionStyle = (typeof BANNER_MOTION_STYLES)[number]["id"];

const VALID_STYLE_SET = new Set<string>(BANNER_MOTION_STYLES.map((s) => s.id));

export function normalizeBannerMotionStyle(value: unknown): BannerMotionStyle {
  if (typeof value === "string" && VALID_STYLE_SET.has(value)) {
    return value as BannerMotionStyle;
  }
  return "none";
}
