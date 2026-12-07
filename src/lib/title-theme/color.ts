/**
 * sRGB <-> OKLab / OKLch, with a gamut fit back to sRGB.
 *
 * Pure math (Björn Ottosson's OKLab), no dependencies, so the palette code can
 * run on the server against decoded poster pixels and stay unit-testable.
 */

export interface Rgb {
  r: number; // 0-255
  g: number;
  b: number;
}

export interface Lch {
  l: number; // 0-1
  c: number; // 0-~0.37
  h: number; // degrees 0-360
}

function srgbToLinear(v: number): number {
  const x = v / 255;
  return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
}

function linearToSrgb(v: number): number {
  const x = v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
  return x * 255;
}

export function rgbToOklch({ r, g, b }: Rgb): Lch {
  const lr = srgbToLinear(r);
  const lg = srgbToLinear(g);
  const lb = srgbToLinear(b);

  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);

  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;

  const c = Math.sqrt(A * A + B * B);
  let h = (Math.atan2(B, A) * 180) / Math.PI;
  if (h < 0) h += 360;
  return { l: L, c, h };
}

/** Unclamped linear-RGB channels for an OKLch color (may fall outside 0-1). */
function oklchToLinear({ l, c, h }: Lch): [number, number, number] {
  const hr = (h * Math.PI) / 180;
  const A = c * Math.cos(hr);
  const B = c * Math.sin(hr);

  const l_ = Math.pow(l + 0.3963377774 * A + 0.2158037573 * B, 3);
  const m_ = Math.pow(l - 0.1055613458 * A - 0.0638541728 * B, 3);
  const s_ = Math.pow(l - 0.0894841775 * A - 1.291485548 * B, 3);

  return [
    4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_,
    -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_,
    -0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_,
  ];
}

function inGamut(lin: [number, number, number]): boolean {
  const eps = 0.0005;
  return lin.every((v) => v >= -eps && v <= 1 + eps);
}

/**
 * Bring an OKLch color into sRGB by lowering chroma (keeps lightness and hue,
 * which is what the eye reads as "the same color").
 */
export function fitToSrgb(color: Lch): Lch {
  if (inGamut(oklchToLinear(color))) return color;
  let lo = 0;
  let hi = color.c;
  for (let i = 0; i < 20; i++) {
    const mid = (lo + hi) / 2;
    if (inGamut(oklchToLinear({ ...color, c: mid }))) lo = mid;
    else hi = mid;
  }
  return { ...color, c: lo };
}

export function oklchToRgb(color: Lch): Rgb {
  const [r, g, b] = oklchToLinear(fitToSrgb(color));
  const to = (v: number) => Math.round(Math.min(255, Math.max(0, linearToSrgb(Math.min(1, Math.max(0, v))))));
  return { r: to(r), g: to(g), b: to(b) };
}

/** Relative luminance (WCAG) of an sRGB color. */
export function luminance({ r, g, b }: Rgb): number {
  return 0.2126 * srgbToLinear(r) + 0.7152 * srgbToLinear(g) + 0.0722 * srgbToLinear(b);
}

export function contrastRatio(a: Rgb, b: Rgb): number {
  const la = luminance(a);
  const lb = luminance(b);
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

/** Smallest angle between two hues, in degrees (0-180). */
export function hueDistance(a: number, b: number): number {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
}

export function formatOklch({ l, c, h }: Lch): string {
  return `oklch(${l.toFixed(3)} ${c.toFixed(3)} ${h.toFixed(1)})`;
}

export function formatRgbTriplet({ r, g, b }: Rgb): string {
  return `${r} ${g} ${b}`;
}
