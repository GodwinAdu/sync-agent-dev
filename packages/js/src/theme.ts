/**
 * Theme computation for customer chat components.
 *
 * Generates all color tokens from an accent color and dark mode flag,
 * ensuring WCAG AA compliance:
 * - 4.5:1 contrast ratio for text against backgrounds
 * - 3:1 contrast ratio for focus indicators against adjacent colors
 */

// ─── Types ────────────────────────────────────────────────────────────────────

export interface ThemeColors {
  background: string;
  surface: string;
  text: string;
  textSecondary: string;
  border: string;
  accent: string;
  accentHover: string;
  userBubble: string;
  userBubbleText: string;
  assistantBubble: string;
  assistantBubbleText: string;
  inputBackground: string;
  inputBorder: string;
}

// ─── Color Utilities ──────────────────────────────────────────────────────────

/** Parse a CSS hex color (#RGB or #RRGGBB) into [r, g, b] (0-255). */
function parseHex(hex: string): [number, number, number] | null {
  const h = hex.replace("#", "");
  if (h.length === 3) {
    const r = parseInt(h[0] + h[0], 16);
    const g = parseInt(h[1] + h[1], 16);
    const b = parseInt(h[2] + h[2], 16);
    if (isNaN(r) || isNaN(g) || isNaN(b)) return null;
    return [r, g, b];
  }
  if (h.length === 6) {
    const r = parseInt(h.slice(0, 2), 16);
    const g = parseInt(h.slice(2, 4), 16);
    const b = parseInt(h.slice(4, 6), 16);
    if (isNaN(r) || isNaN(g) || isNaN(b)) return null;
    return [r, g, b];
  }
  return null;
}

/** Parse rgb(r, g, b) or rgba(r, g, b, a) into [r, g, b]. */
function parseRgb(color: string): [number, number, number] | null {
  const m = color.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
  if (!m) return null;
  return [parseInt(m[1]), parseInt(m[2]), parseInt(m[3])];
}

/** Parse hsl(h, s%, l%) into [r, g, b]. */
function parseHsl(color: string): [number, number, number] | null {
  const m = color.match(/hsla?\(\s*([\d.]+)\s*,\s*([\d.]+)%\s*,\s*([\d.]+)%/);
  if (!m) return null;
  const h = parseFloat(m[1]) / 360;
  const s = parseFloat(m[2]) / 100;
  const l = parseFloat(m[3]) / 100;
  return hslToRgb(h, s, l);
}

/** Convert HSL (0-1 range) to RGB (0-255). */
function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  if (s === 0) {
    const v = Math.round(l * 255);
    return [v, v, v];
  }
  const hue2rgb = (p: number, q: number, t: number) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [
    Math.round(hue2rgb(p, q, h + 1 / 3) * 255),
    Math.round(hue2rgb(p, q, h) * 255),
    Math.round(hue2rgb(p, q, h - 1 / 3) * 255),
  ];
}

/** Convert RGB (0-255) to HSL (h: 0-360, s: 0-100, l: 0-100). */
function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
      case g: h = ((b - r) / d + 2) / 6; break;
      case b: h = ((r - g) / d + 4) / 6; break;
    }
  }
  return [Math.round(h * 360), Math.round(s * 100), Math.round(l * 100)];
}

/** Parse any supported CSS color string into [r, g, b]. Returns null if invalid. */
function parseColor(color: string): [number, number, number] | null {
  const trimmed = color.trim().toLowerCase();
  if (trimmed.startsWith("#")) return parseHex(trimmed);
  if (trimmed.startsWith("rgb")) return parseRgb(trimmed);
  if (trimmed.startsWith("hsl")) return parseHsl(trimmed);
  return null;
}

/** Convert [r, g, b] to hex string. */
function toHex(r: number, g: number, b: number): string {
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

/**
 * Compute relative luminance per WCAG 2.1.
 * https://www.w3.org/TR/WCAG21/#dfn-relative-luminance
 */
export function relativeLuminance(r: number, g: number, b: number): number {
  const [rs, gs, bs] = [r / 255, g / 255, b / 255].map((c) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
  );
  return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
}

/**
 * Compute contrast ratio between two colors (each as [r, g, b]).
 * Returns a value between 1 and 21.
 */
export function contrastRatio(
  color1: [number, number, number],
  color2: [number, number, number]
): number {
  const l1 = relativeLuminance(...color1);
  const l2 = relativeLuminance(...color2);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

/** Clamp a value between min and max. */
function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Adjust lightness of an RGB color by a delta (-100 to +100). */
function adjustLightness(rgb: [number, number, number], delta: number): [number, number, number] {
  const [h, s, l] = rgbToHsl(...rgb);
  const newL = clamp(l + delta, 0, 100);
  return hslToRgb(h / 360, s / 100, newL / 100);
}

/**
 * Ensure a text color meets the target contrast ratio against a background.
 * Adjusts the text color lighter or darker until the ratio is met.
 */
function ensureContrast(
  textRgb: [number, number, number],
  bgRgb: [number, number, number],
  targetRatio: number
): [number, number, number] {
  let current = textRgb;
  const bgLum = relativeLuminance(...bgRgb);
  // Determine direction: if bg is dark, make text lighter; if bg is light, make text darker
  const direction = bgLum < 0.5 ? 1 : -1;

  for (let i = 0; i < 50; i++) {
    if (contrastRatio(current, bgRgb) >= targetRatio) {
      return current;
    }
    current = adjustLightness(current, direction * 5);
  }
  // Fallback: use white or black depending on background
  return bgLum < 0.5 ? [255, 255, 255] : [0, 0, 0];
}

// ─── Default Values ───────────────────────────────────────────────────────────

const DEFAULT_ACCENT = "#6366f1";

// ─── Main Function ────────────────────────────────────────────────────────────

/**
 * Compute a complete theme color palette from an accent color and dark mode flag.
 *
 * Ensures:
 * - WCAG AA 4.5:1 contrast ratio for text colors against their backgrounds
 * - 3:1 contrast ratio for focus indicators (accent against background)
 *
 * @param accentColor - CSS color string (hex, rgb, or hsl). Falls back to default if invalid.
 * @param darkMode - Whether to use dark color scheme.
 * @returns Complete ThemeColors object with all tokens.
 */
export function computeTheme(accentColor?: string, darkMode: boolean = false): ThemeColors {
  // Parse accent color, fall back to default if invalid
  let accentRgb = parseColor(accentColor || DEFAULT_ACCENT);
  if (!accentRgb) {
    accentRgb = parseColor(DEFAULT_ACCENT)!;
  }

  if (darkMode) {
    return computeDarkTheme(accentRgb);
  }
  return computeLightTheme(accentRgb);
}

// ─── Light Theme ──────────────────────────────────────────────────────────────

/**
 * Darken a bubble color just enough so that white text achieves 4.5:1 contrast.
 * Returns the original color if white already meets the threshold.
 */
function ensureBubbleContrast(
  bubbleRgb: [number, number, number]
): { bubble: [number, number, number]; text: [number, number, number] } {
  const white: [number, number, number] = [255, 255, 255];
  const black: [number, number, number] = [0, 0, 0];

  // If white text already meets 4.5:1, use as-is
  if (contrastRatio(white, bubbleRgb) >= 4.5) {
    return { bubble: bubbleRgb, text: white };
  }

  // Try darkening the bubble so white text works
  let darkened = bubbleRgb;
  for (let i = 0; i < 30; i++) {
    darkened = adjustLightness(darkened, -3);
    if (contrastRatio(white, darkened) >= 4.5) {
      return { bubble: darkened, text: white };
    }
  }

  // If darkening didn't work, try black text on original
  if (contrastRatio(black, bubbleRgb) >= 4.5) {
    return { bubble: bubbleRgb, text: black };
  }

  // Last resort
  return { bubble: bubbleRgb, text: white };
}

function computeLightTheme(accentRgb: [number, number, number]): ThemeColors {
  const background: [number, number, number] = [255, 255, 255];       // #ffffff
  const surface: [number, number, number] = [249, 250, 251];          // #f9fafb
  const border: [number, number, number] = [229, 231, 235];           // #e5e7eb
  const inputBackground: [number, number, number] = [255, 255, 255];  // #ffffff
  const inputBorder: [number, number, number] = [209, 213, 219];      // #d1d5db

  // Text colors — ensure 4.5:1 against background
  let text: [number, number, number] = [17, 24, 39];                  // #111827
  let textSecondary: [number, number, number] = [107, 114, 128];      // #6b7280

  text = ensureContrast(text, background, 4.5);
  textSecondary = ensureContrast(textSecondary, background, 4.5);

  // Accent — ensure 3:1 against background for focus indicators
  let accent = accentRgb;
  if (contrastRatio(accent, background) < 3) {
    accent = ensureContrast(accent, background, 3);
  }

  // Accent hover — slightly darker
  const accentHover = adjustLightness(accent, -8);

  // User bubble uses accent color; text must be 4.5:1 against it
  const { bubble: userBubble, text: userBubbleText } = ensureBubbleContrast(accent);

  // Assistant bubble — light gray surface
  const assistantBubble: [number, number, number] = [243, 244, 246];  // #f3f4f6
  let assistantBubbleText: [number, number, number] = [31, 41, 55];   // #1f2937
  assistantBubbleText = ensureContrast(assistantBubbleText, assistantBubble, 4.5);

  return {
    background: toHex(...background),
    surface: toHex(...surface),
    text: toHex(...text),
    textSecondary: toHex(...textSecondary),
    border: toHex(...border),
    accent: toHex(...accent),
    accentHover: toHex(...accentHover),
    userBubble: toHex(...userBubble),
    userBubbleText: toHex(...userBubbleText),
    assistantBubble: toHex(...assistantBubble),
    assistantBubbleText: toHex(...assistantBubbleText),
    inputBackground: toHex(...inputBackground),
    inputBorder: toHex(...inputBorder),
  };
}

// ─── Dark Theme ───────────────────────────────────────────────────────────────

function computeDarkTheme(accentRgb: [number, number, number]): ThemeColors {
  const background: [number, number, number] = [24, 24, 27];          // #18181b
  const surface: [number, number, number] = [39, 39, 42];             // #27272a
  const border: [number, number, number] = [63, 63, 70];              // #3f3f46
  const inputBackground: [number, number, number] = [39, 39, 42];     // #27272a
  const inputBorder: [number, number, number] = [63, 63, 70];         // #3f3f46

  // Text colors — ensure 4.5:1 against dark background
  let text: [number, number, number] = [244, 244, 245];               // #f4f4f5
  let textSecondary: [number, number, number] = [161, 161, 170];      // #a1a1aa

  text = ensureContrast(text, background, 4.5);
  textSecondary = ensureContrast(textSecondary, background, 4.5);

  // Accent — ensure 3:1 against dark background for focus indicators
  let accent = accentRgb;
  if (contrastRatio(accent, background) < 3) {
    accent = ensureContrast(accent, background, 3);
  }

  // Accent hover — slightly lighter in dark mode
  const accentHover = adjustLightness(accent, 8);

  // User bubble uses accent; text must be 4.5:1 against it
  const { bubble: userBubble, text: userBubbleText } = ensureBubbleContrast(accent);

  // Assistant bubble — dark surface
  const assistantBubble: [number, number, number] = [52, 52, 56];     // #343438
  let assistantBubbleText: [number, number, number] = [228, 228, 231]; // #e4e4e7
  assistantBubbleText = ensureContrast(assistantBubbleText, assistantBubble, 4.5);

  return {
    background: toHex(...background),
    surface: toHex(...surface),
    text: toHex(...text),
    textSecondary: toHex(...textSecondary),
    border: toHex(...border),
    accent: toHex(...accent),
    accentHover: toHex(...accentHover),
    userBubble: toHex(...userBubble),
    userBubbleText: toHex(...userBubbleText),
    assistantBubble: toHex(...assistantBubble),
    assistantBubbleText: toHex(...assistantBubbleText),
    inputBackground: toHex(...inputBackground),
    inputBorder: toHex(...inputBorder),
  };
}
