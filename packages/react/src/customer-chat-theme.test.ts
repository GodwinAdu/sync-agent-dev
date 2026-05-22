/**
 * Unit tests for computeTheme utility
 *
 * Tests:
 * - Light mode color generation with default accent
 * - Dark mode color generation with custom accent
 * - Contrast ratio compliance for text/background pairs
 * - Fallback to default accent when invalid color provided
 *
 * Validates: Requirements 7.2, 7.3, 10.4, 10.5
 */

import { describe, it, expect } from "vitest";
import {
  computeTheme,
  contrastRatio,
  relativeLuminance,
  ThemeColors,
} from "./customer-chat-theme";

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Parse a hex color string into [r, g, b] tuple. */
function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ];
}

/** Check that a contrast ratio between two hex colors meets a minimum threshold. */
function meetsContrast(hex1: string, hex2: string, minRatio: number): boolean {
  const rgb1 = hexToRgb(hex1);
  const rgb2 = hexToRgb(hex2);
  return contrastRatio(rgb1, rgb2) >= minRatio;
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("computeTheme", () => {
  describe("light mode with default accent", () => {
    const theme = computeTheme(undefined, false);

    it("returns all required ThemeColors keys", () => {
      const expectedKeys: (keyof ThemeColors)[] = [
        "background",
        "surface",
        "text",
        "textSecondary",
        "border",
        "accent",
        "accentHover",
        "userBubble",
        "userBubbleText",
        "assistantBubble",
        "assistantBubbleText",
        "inputBackground",
        "inputBorder",
      ];
      for (const key of expectedKeys) {
        expect(theme).toHaveProperty(key);
        expect(theme[key]).toMatch(/^#[0-9a-f]{6}$/);
      }
    });

    it("uses a light background color", () => {
      const [r, g, b] = hexToRgb(theme.background);
      // Light mode background should be bright (high luminance)
      const lum = relativeLuminance(r, g, b);
      expect(lum).toBeGreaterThan(0.9);
    });

    it("uses the default accent color (#6366f1) or an adjusted version", () => {
      // The accent should be derived from the default #6366f1
      // It may be adjusted for contrast, but should be in the indigo/purple range
      const [r, g, b] = hexToRgb(theme.accent);
      // Blue channel should be dominant for indigo
      expect(b).toBeGreaterThan(r);
    });
  });

  describe("dark mode with custom accent", () => {
    const customAccent = "#10b981"; // emerald/green
    const theme = computeTheme(customAccent, true);

    it("uses a dark background color", () => {
      const [r, g, b] = hexToRgb(theme.background);
      // Dark mode background should be dark (low luminance)
      const lum = relativeLuminance(r, g, b);
      expect(lum).toBeLessThan(0.05);
    });

    it("uses light text colors for dark background", () => {
      const [r, g, b] = hexToRgb(theme.text);
      // Text in dark mode should be light
      const lum = relativeLuminance(r, g, b);
      expect(lum).toBeGreaterThan(0.7);
    });

    it("applies the custom accent color (or adjusted version)", () => {
      // The accent should be derived from the green #10b981
      const [r, g, b] = hexToRgb(theme.accent);
      // Green channel should be dominant for emerald
      expect(g).toBeGreaterThan(r);
    });

    it("generates a distinct accentHover from accent", () => {
      expect(theme.accentHover).not.toBe(theme.accent);
    });
  });

  describe("contrast ratio compliance (WCAG AA)", () => {
    const lightTheme = computeTheme("#6366f1", false);
    const darkTheme = computeTheme("#6366f1", true);

    it("light mode: text vs background meets 4.5:1", () => {
      expect(meetsContrast(lightTheme.text, lightTheme.background, 4.5)).toBe(
        true
      );
    });

    it("light mode: textSecondary vs background meets 4.5:1", () => {
      expect(
        meetsContrast(lightTheme.textSecondary, lightTheme.background, 4.5)
      ).toBe(true);
    });

    it("light mode: userBubbleText vs userBubble meets 4.5:1", () => {
      expect(
        meetsContrast(lightTheme.userBubbleText, lightTheme.userBubble, 4.5)
      ).toBe(true);
    });

    it("light mode: assistantBubbleText vs assistantBubble meets 4.5:1", () => {
      expect(
        meetsContrast(
          lightTheme.assistantBubbleText,
          lightTheme.assistantBubble,
          4.5
        )
      ).toBe(true);
    });

    it("light mode: accent vs background meets 3:1 (focus indicator)", () => {
      expect(
        meetsContrast(lightTheme.accent, lightTheme.background, 3)
      ).toBe(true);
    });

    it("dark mode: text vs background meets 4.5:1", () => {
      expect(meetsContrast(darkTheme.text, darkTheme.background, 4.5)).toBe(
        true
      );
    });

    it("dark mode: textSecondary vs background meets 4.5:1", () => {
      expect(
        meetsContrast(darkTheme.textSecondary, darkTheme.background, 4.5)
      ).toBe(true);
    });

    it("dark mode: userBubbleText vs userBubble meets 4.5:1", () => {
      expect(
        meetsContrast(darkTheme.userBubbleText, darkTheme.userBubble, 4.5)
      ).toBe(true);
    });

    it("dark mode: assistantBubbleText vs assistantBubble meets 4.5:1", () => {
      expect(
        meetsContrast(
          darkTheme.assistantBubbleText,
          darkTheme.assistantBubble,
          4.5
        )
      ).toBe(true);
    });

    it("dark mode: accent vs background meets 3:1 (focus indicator)", () => {
      expect(
        meetsContrast(darkTheme.accent, darkTheme.background, 3)
      ).toBe(true);
    });

    it("contrast compliance with various accent colors", () => {
      const accents = ["#ff0000", "#00ff00", "#ffff00", "#ff69b4", "#1e90ff"];
      for (const accent of accents) {
        const light = computeTheme(accent, false);
        const dark = computeTheme(accent, true);

        // Text contrast in both modes
        expect(meetsContrast(light.text, light.background, 4.5)).toBe(true);
        expect(meetsContrast(dark.text, dark.background, 4.5)).toBe(true);

        // User bubble text contrast
        expect(meetsContrast(light.userBubbleText, light.userBubble, 4.5)).toBe(
          true
        );
        expect(meetsContrast(dark.userBubbleText, dark.userBubble, 4.5)).toBe(
          true
        );

        // Focus indicator contrast
        expect(meetsContrast(light.accent, light.background, 3)).toBe(true);
        expect(meetsContrast(dark.accent, dark.background, 3)).toBe(true);
      }
    });
  });

  describe("fallback to default accent when invalid color provided", () => {
    it("falls back for completely invalid string", () => {
      const theme = computeTheme("not-a-color", false);
      const defaultTheme = computeTheme(undefined, false);
      // Should produce the same result as default
      expect(theme.accent).toBe(defaultTheme.accent);
    });

    it("falls back for empty string", () => {
      const theme = computeTheme("", false);
      const defaultTheme = computeTheme(undefined, false);
      expect(theme.accent).toBe(defaultTheme.accent);
    });

    it("falls back for malformed hex", () => {
      const theme = computeTheme("#xyz", false);
      const defaultTheme = computeTheme(undefined, false);
      expect(theme.accent).toBe(defaultTheme.accent);
    });

    it("falls back for partial rgb", () => {
      const theme = computeTheme("rgb(abc)", false);
      const defaultTheme = computeTheme(undefined, false);
      expect(theme.accent).toBe(defaultTheme.accent);
    });

    it("accepts valid hex color", () => {
      const theme = computeTheme("#ff5500", false);
      // Should NOT fall back to default — accent should differ
      const defaultTheme = computeTheme(undefined, false);
      // The accent may be adjusted for contrast, but the overall theme should differ
      expect(theme.userBubble).not.toBe(defaultTheme.userBubble);
    });

    it("accepts valid rgb color", () => {
      const theme = computeTheme("rgb(255, 85, 0)", false);
      const defaultTheme = computeTheme(undefined, false);
      expect(theme.userBubble).not.toBe(defaultTheme.userBubble);
    });

    it("accepts valid hsl color", () => {
      const theme = computeTheme("hsl(200, 80%, 50%)", false);
      const defaultTheme = computeTheme(undefined, false);
      expect(theme.userBubble).not.toBe(defaultTheme.userBubble);
    });
  });
});

describe("contrastRatio", () => {
  it("returns 21 for black vs white", () => {
    const ratio = contrastRatio([0, 0, 0], [255, 255, 255]);
    expect(ratio).toBeCloseTo(21, 0);
  });

  it("returns 1 for same color", () => {
    const ratio = contrastRatio([128, 128, 128], [128, 128, 128]);
    expect(ratio).toBeCloseTo(1, 1);
  });

  it("is symmetric (order does not matter)", () => {
    const r1 = contrastRatio([50, 100, 150], [200, 220, 240]);
    const r2 = contrastRatio([200, 220, 240], [50, 100, 150]);
    expect(r1).toBeCloseTo(r2, 5);
  });
});

describe("relativeLuminance", () => {
  it("returns 0 for black", () => {
    expect(relativeLuminance(0, 0, 0)).toBe(0);
  });

  it("returns 1 for white", () => {
    expect(relativeLuminance(255, 255, 255)).toBeCloseTo(1, 3);
  });

  it("returns value between 0 and 1 for mid-gray", () => {
    const lum = relativeLuminance(128, 128, 128);
    expect(lum).toBeGreaterThan(0);
    expect(lum).toBeLessThan(1);
  });
});
