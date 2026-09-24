import { expect, test, describe } from 'vitest';
import { parse } from 'css-what'; // or just manual testing logic
// Actually I can just write a script that calculates it.

// L values for standard RGB
const RED = 0.2126;
const GREEN = 0.7152;
const BLUE = 0.0722;

function hexToRgb(hex: string) {
  const h = hex.replace('#', '');
  return {
    r: parseInt(h.substring(0, 2), 16),
    g: parseInt(h.substring(2, 4), 16),
    b: parseInt(h.substring(4, 6), 16)
  };
}

function srgbToLinear(c: number) {
  c = c / 255;
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function getLuminance(hex: string) {
  const rgb = hexToRgb(hex);
  return (
    RED * srgbToLinear(rgb.r) +
    GREEN * srgbToLinear(rgb.g) +
    BLUE * srgbToLinear(rgb.b)
  );
}

function getContrast(hex1: string, hex2: string) {
  const lum1 = getLuminance(hex1);
  const lum2 = getLuminance(hex2);
  const brightest = Math.max(lum1, lum2);
  const darkest = Math.min(lum1, lum2);
  return (brightest + 0.05) / (darkest + 0.05);
}

// Okabe-Ito colors mapped roughly to dark background
const BACKGROUND = "#22222b"; // approx oklch(0.15 0.02 260)
const FOREGROUND = "#ececee"; // approx oklch(0.95 0.005 260)

const colors = {
  okabeOrange: "#E69F00",
  okabeSky: "#56B4E9",
  okabeGreen: "#009E73",
  okabeYellow: "#F0E442",
  okabeBlue: "#0072B2",
  okabeVermilion: "#D55E00",
  okabePurple: "#CC79A7",
  signalCyan: "#3B82F6", // Approx for testing
  threatCrimson: "#EF4444"
};

describe('WCAG 2.2 AA Contrast Checks', () => {
  test('Semantic colors against background', () => {
    // WCAG 2.2 AA requires 4.5:1 for normal text, 3:1 for large text / UI components
    for (const [name, hex] of Object.entries(colors)) {
      const contrast = getContrast(hex, BACKGROUND);
      // Most of these are used for UI elements (graphs, badges) so 3.0 is the minimum
      expect(contrast).toBeGreaterThanOrEqual(3.0);
    }
  });

  test('Foreground against background', () => {
    const contrast = getContrast(FOREGROUND, BACKGROUND);
    // Body text must be >= 4.5
    expect(contrast).toBeGreaterThanOrEqual(4.5);
  });
});
