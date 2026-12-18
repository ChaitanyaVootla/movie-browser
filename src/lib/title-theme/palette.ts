/**
 * Pick a title's colors from its art.
 *
 * Sources, in order of trust:
 *   1. the title LOGO, when it carries a real spot color (Barbie's pink, Squid
 *      Game's pink inside a mostly white logo, Breaking Bad's green). A logo is
 *      the title's own brand color. A metallic gold or beige logo is
 *      decoration, so it only breaks ties.
 *   2. the POSTER and BACKDROP together, scored by SALIENCE, not area: a small
 *      very saturated element (Joker's suit, Schindler's coat) must beat large
 *      warm midtones (skin, brick, sand, tungsten light), which otherwise all
 *      re-light into the same khaki gold.
 *
 * The hue is the art's; the lightness and chroma are ours (fixed steps per
 * hue), so every accent is legible on the black canvas.
 *
 * The HERO BASE (the dark color the hero fades into) takes its hue from the
 * strip of the backdrop that the fade actually runs into (left edge on
 * desktop, bottom on mobile), so the fade has no seam.
 *
 * Review that drove these rules: a design critique of 24 titles (Dec 2026),
 * summarized in docs/superpowers/specs/2026-12-07-title-theming-design.md.
 */

import {
  contrastRatio,
  fitToSrgb,
  hueDistance,
  oklchToRgb,
  rgbToOklch,
  type Lch,
  type Rgb,
} from "./color";

export interface TitlePalette {
  /** Accent for the dark theme (buttons, rating bars, links). */
  accentDark: Lch;
  /** Accent for the light theme (darker, for contrast on the light canvas). */
  accentLight: Lch;
  /** A second, distinct hue from the art (effects, highlights). */
  secondary: Lch;
  /** The art's overall color, very dark (legacy wash; effects use it). */
  tint: Lch;
  /** The hero's base color: what the backdrop fades into, and the page glow. */
  base?: Lch;
  /** True when the art is black and white with no colored element at all. */
  mono: boolean;
  /** Where the accent came from (debugging and tests). */
  source: "logo" | "art" | "island" | "mono" | "skin" | "authored";
}

const BUCKETS = 24; // 15 degrees each
const VIVID = 0.06; // chroma above which a pixel counts as colored
const STRONG = 0.15; // chroma above which a logo pixel is a spot color
const MIN_AREA = 0.005; // a hue needs 0.5% of the image to count
const LOGO_MIN_STRONG = 0.03; // 3% of a logo's opaque pixels must be spot color
const MONO_MAX_COLORED = 0.02; // fewer colored pixels than this = black and white
const ISLAND_MIN = 0.003; // ...unless one saturated element covers 0.3%
const ISLAND_CHROMA = 0.12;
// A poster this full of spot color is a designed treatment (a duotone), not
// incidental light: it colors even a black-and-white hero (analyzeTitleArt).
const POSTER_BRAND_STRONG = 0.15;

interface Bucket {
  count: number; // vivid pixels of this hue
  strong: number; // pixels above STRONG
  chroma: number; // chroma sum of the vivid pixels
  x: number; // unit-vector sums for a circular mean hue
  y: number;
}

export interface HueRank {
  hue: number;
  /** Mean chroma of the hue's vivid pixels. */
  chroma: number;
  /** Share of all counted pixels. */
  area: number;
  /** Share of pixels above STRONG. */
  strongArea: number;
  /** Salience: chroma^3 x sqrt(area). */
  score: number;
}

export interface ArtAnalysis {
  /** Hues by salience, strongest first (only hues above MIN_AREA). */
  hues: HueRank[];
  /** Share of pixels that are clearly colored (chroma and relative saturation). */
  colorShare: number;
  /** Share of pixels above STRONG chroma. */
  strongShare: number;
  /** Chroma-weighted mean hue, mean chroma and mean lightness of all pixels. */
  overall: Lch;
}

function circularHue(x: number, y: number): number {
  let h = (Math.atan2(y, x) * 180) / Math.PI;
  if (h < 0) h += 360;
  return h;
}

const maxChromaCache = new Map<number, number>();
/** The most chroma sRGB can show at this hue, at a mid lightness. */
function maxChroma(h: number): number {
  const key = Math.round(h / 5) * 5;
  let c = maxChromaCache.get(key);
  if (c === undefined) {
    c = fitToSrgb({ l: 0.62, c: 0.4, h: key }).c;
    maxChromaCache.set(key, c);
  }
  return c;
}

const isRed = (h: number) => h < 40 || h >= 345;

/** Skin, brick, sand, stone and tungsten light: warm and only mildly colored. */
function isWarmNeutral(h: number, c: number): boolean {
  return h >= 30 && h <= 80 && c < 0.09;
}

/**
 * Metallic gold and beige: a title treatment, not a brand color. Up to hue 110:
 * a dark brushed gold reads at ~105 (The Force Awakens' logo is 107, chroma 0.12),
 * while a vivid yellow there has chroma ~0.17 and stays a brand color (Seinfeld).
 */
function isMetallic(r: HueRank): boolean {
  return r.hue >= 65 && r.hue <= 110 && r.chroma < 0.13;
}

/**
 * Bucket an image's pixels by hue. With `channels === 4`, transparent pixels
 * are skipped (logos are PNGs on transparency). Several images can be passed
 * as one buffer each; they are counted together.
 */
export function analyzeArt(
  images: { pixels: Uint8Array | Uint8ClampedArray; channels: number }[]
): ArtAnalysis | null {
  const buckets: Bucket[] = Array.from({ length: BUCKETS }, () => ({ count: 0, strong: 0, chroma: 0, x: 0, y: 0 }));
  let total = 0;
  let colored = 0;
  let strong = 0;
  let tx = 0;
  let ty = 0;
  let tc = 0;
  let tl = 0;

  for (const { pixels, channels } of images) {
    for (let i = 0; i + 2 < pixels.length; i += channels) {
      if (channels === 4 && pixels[i + 3] < 160) continue;
      const lch = rgbToOklch({ r: pixels[i], g: pixels[i + 1], b: pixels[i + 2] });
      total++;
      tl += lch.l;
      const rad = (lch.h * Math.PI) / 180;
      tx += Math.cos(rad) * lch.c;
      ty += Math.sin(rad) * lch.c;
      tc += lch.c;

      // Colored = real chroma, or high chroma relative to how dark it is (a
      // dark teal is colored even at low absolute chroma: Hereditary).
      if (lch.l > 0.08 && (lch.c >= VIVID || (lch.c >= 0.03 && lch.c / lch.l >= 0.1))) colored++;
      // Spot color: strong chroma, or a deep color that is strong for its
      // lightness (Breaking Bad's dark periodic-table green).
      const spot = lch.c >= STRONG || (lch.c >= 0.09 && lch.c / Math.max(lch.l, 0.01) >= 0.2);
      if (spot) strong++;

      if (lch.c < VIVID || lch.l < 0.12 || lch.l > 0.97) continue;
      if (isWarmNeutral(lch.h, lch.c)) continue;
      const b = buckets[Math.floor(lch.h / (360 / BUCKETS)) % BUCKETS];
      b.count++;
      b.chroma += lch.c;
      b.x += Math.cos(rad);
      b.y += Math.sin(rad);
      if (spot) b.strong++;
    }
  }

  if (total === 0) return null;

  // Merge each bucket with half of its neighbours, so a hue that straddles a
  // boundary (a red at 0/360) is not split in two.
  const hues: HueRank[] = [];
  buckets.forEach((b, i) => {
    if (b.count === 0) return;
    const prev = buckets[(i + BUCKETS - 1) % BUCKETS];
    const next = buckets[(i + 1) % BUCKETS];
    const count = b.count + 0.5 * (prev.count + next.count);
    const chroma = (b.chroma + 0.5 * (prev.chroma + next.chroma)) / count;
    const area = count / total;
    if (area < MIN_AREA) return;
    const hue = circularHue(b.x + 0.5 * (prev.x + next.x), b.y + 0.5 * (prev.y + next.y));
    // Relative chroma: red can be far more saturated on screen than violet or
    // green, so absolute chroma made every red win. Score against the most
    // chroma this hue can have.
    const rel = Math.min(1, chroma / maxChroma(hue));
    hues.push({
      hue,
      chroma,
      area,
      strongArea: (b.strong + 0.5 * (prev.strong + next.strong)) / total,
      // Half absolute, half relative: pure absolute made every red win, pure
      // relative made every cyan win.
      score: (chroma * rel) ** 1.5 * Math.sqrt(area),
    });
  });
  hues.sort((a, z) => z.score - a.score);

  return {
    hues,
    colorShare: colored / total,
    strongShare: strong / total,
    overall: { l: tl / total, c: tc / total, h: circularHue(tx, ty) },
  };
}

type Pixels = { pixels: Uint8Array | Uint8ClampedArray; channels: number };

/**
 * The art a title page's accent is read from: the poster and the hero backdrop
 * together (a poster often carries the signature color: Psycho's printed title,
 * The Matrix's green), EXCEPT when the backdrop the hero shows is black and
 * white and the poster's color is incidental. Then the page reads as black and
 * white, and a color found only in the poster (which the detail page does not
 * show) is a color nobody sees there: The Odyssey (Dec 2026) had a grey hero
 * with red embers, a slate logo and a gold accent from the poster's sunlit haze
 * (2.5% of its pixels spot color). The backdrop alone then decides: mono, or its
 * one saturated island (the red coat). A poster that IS one designed color
 * (Frances Ha's pink duotone: 37% spot color) is the title's brand and still counts.
 */
export function analyzeTitleArt(poster: Pixels | null, backdrop: Pixels | null): ArtAnalysis | null {
  if (backdrop) {
    const alone = analyzeArt([backdrop]);
    const posterIsBrand = poster !== null && (analyzeArt([poster])?.strongShare ?? 0) >= POSTER_BRAND_STRONG;
    if (alone && alone.colorShare < MONO_MAX_COLORED && !posterIsBrand) return alone;
  }
  const images = [poster, backdrop].filter((x): x is Pixels => x !== null);
  return images.length ? analyzeArt(images) : null;
}

/** Mean hue and chroma of a strip of pixels (the edge the hero fades into). */
export function analyzeStrip(pixels: Uint8Array | Uint8ClampedArray, channels: number): { h: number; c: number } | null {
  let x = 0;
  let y = 0;
  let c = 0;
  let n = 0;
  for (let i = 0; i + 2 < pixels.length; i += channels) {
    const lch = rgbToOklch({ r: pixels[i], g: pixels[i + 1], b: pixels[i + 2] });
    const rad = (lch.h * Math.PI) / 180;
    x += Math.cos(rad) * lch.c;
    y += Math.sin(rad) * lch.c;
    c += lch.c;
    n++;
  }
  if (n === 0) return null;
  return { h: circularHue(x, y), c: c / n };
}

/** Accent lightness and chroma floor by hue, dark theme. */
function stepsFor(h: number): { l: number; minC: number } {
  // sRGB's pure yellow sits at OKLch hue ~110, so 95-110 is still yellow (Seinfeld's ellipse is 97).
  if (h >= 110 && h < 170) return { l: 0.8, minC: 0.13 }; // greens
  if (h >= 65 && h < 110) return { l: 0.8, minC: 0.14 }; // yellows and golds (never khaki)
  if (h >= 40 && h < 65) return { l: 0.75, minC: 0.15 }; // oranges
  if (h >= 170 && h < 220) return { l: 0.78, minC: 0.12 }; // cyans
  if (h >= 220 && h < 300) return { l: 0.7, minC: 0.13 }; // blues, violets
  if (h >= 300 && h < 345) return { l: 0.7, minC: 0.16 }; // magentas, pinks
  return { l: 0.65, minC: 0.17 }; // reds
}

/**
 * When an ART hue of 90-110 means green, not yellow (measured on 112 titles, Dec 2026):
 * - muted at any hue there (chroma < 0.10) is olive: The Walking Dead 104/0.073, the Shire 94/0.069;
 * - at 100-110 anything short of vivid (chroma < 0.14) reads green: Alien's egg glow 106/0.123;
 * - below 100 and not muted is yellow: Psycho's printed title 97/0.108;
 * - vivid is yellow anywhere (Simpsons skin ~0.17), and a logo is never snapped (Seinfeld 97/0.174).
 */
function readsGreen(r: HueRank): boolean {
  if (r.hue < 90 || r.hue >= 110) return false;
  return r.chroma < 0.1 || (r.hue >= 100 && r.chroma < 0.14);
}

function accentFrom(r0: HueRank, boost: number, fromLogo: boolean) {
  // Olive and moss (hue 90-110, MUTED) re-lit at our yellow lightness read as
  // mustard; the art meant green. Snap them to a true moss green. A vivid hue
  // there is a real yellow (Seinfeld's logo, c 0.17): snapping it made neon green.
  // Never for a logo: a logo's colour is drawn on purpose, so it is kept as drawn.
  const olive = !fromLogo && readsGreen(r0);
  const r = olive ? { ...r0, hue: 122 } : r0;
  const { l, minC } = stepsFor(r.hue);
  const chroma = Math.min(0.24, Math.max(minC, r.chroma * boost));
  return {
    dark: fitToSrgb({ l, c: chroma, h: r.hue }),
    light: fitToSrgb({ l: 0.5, c: Math.min(0.2, chroma), h: r.hue }),
  };
}

/** Hero base: very dark, quietly colored. Warm hues get less chroma (they turn to mud). */
export function baseFrom(h: number, sourceChroma: number): Lch {
  const warm = h >= 20 && h < 90;
  const pink = h >= 300 || h < 20;
  const cap = warm ? 0.028 : pink ? 0.05 : 0.045;
  const c = Math.min(cap, Math.max(0.012, sourceChroma * 0.5));
  return fitToSrgb({ l: 0.155, c, h });
}

export interface PaletteInputs {
  /** Poster + backdrop together. */
  art: ArtAnalysis | null;
  logo: ArtAnalysis | null;
  /** The backdrop's fade edge (left strip + bottom strip). */
  edge: { h: number; c: number } | null;
}

export function buildPalette({ art, logo, edge }: PaletteInputs): TitlePalette | null {
  const base0 = art ?? logo;
  if (!base0) return null;

  const tint: Lch = fitToSrgb({
    l: Math.min(0.3, Math.max(0.2, base0.overall.l * 0.5)),
    c: Math.min(0.06, base0.overall.c * 0.8),
    h: base0.overall.h,
  });

  // 1. Logo spot color, unless metallic.
  const logoRank =
    logo && logo.strongShare >= LOGO_MIN_STRONG
      ? logo.hues.find((r) => r.strongArea > 0 && !isMetallic(r))
      : undefined;
  const logoMetallic = logo && !logoRank ? logo.hues.find((r) => r.chroma >= 0.08) : undefined;

  // 2. The art, by salience. Black and white unless something is colored;
  //    a single saturated island in mono art (the red coat) is the accent.
  const isMono = !art || art.colorShare < MONO_MAX_COLORED;
  const island = art?.hues.find((r) => r.chroma >= ISLAND_CHROMA && r.area >= ISLAND_MIN);
  // Colored but never vivid (dark, moody art): its overall hue still counts.
  const quiet: HueRank | undefined =
    art && !isMono && art.hues.length === 0
      ? { hue: art.overall.h, chroma: Math.max(0.06, art.overall.c), area: 1, strongArea: 0, score: 0 }
      : undefined;
  // A red that only just beats a non-red (within 5%) is usually lips, skin or
  // warm light, not the signature: take the runner-up.
  const [first, runner] = art?.hues ?? [];
  const top = first && runner && isRed(first.hue) && !isRed(runner.hue) && runner.score >= first.score * 0.95 ? runner : first;
  const artRank = art ? (isMono ? island : (top ?? quiet)) : undefined;

  const accentRank = logoRank ?? artRank ?? logoMetallic;
  const source: TitlePalette["source"] = logoRank ? "logo" : artRank ? (isMono ? "island" : "art") : "logo";

  const edgeHue = edge && edge.c >= 0.02 ? edge : null;

  if (!accentRank) {
    const h = edgeHue?.h ?? base0.overall.h;
    // Truly grey art has no hue (atan2 of rounding noise read as ~326, a pink
    // cast): keep the silver neutral unless the art or its edge has a real tint.
    const k = edgeHue || base0.overall.c >= 0.005 ? 1 : 0;
    return {
      accentDark: { l: 0.88, c: 0.02 * k, h },
      accentLight: { l: 0.42, c: 0.02 * k, h },
      secondary: { l: 0.75, c: 0.02 * k, h },
      tint: { l: 0.22, c: 0.008 * k, h },
      base: { l: 0.155, c: 0.004 * k, h },
      mono: true,
      source: "mono",
    };
  }

  // A logo is designed color: trust its chroma more than a photo's.
  const accent = accentFrom(accentRank, logoRank ? 1.1 : 1.3, accentRank === logoRank || accentRank === logoMetallic);

  // Second hue: the art's most salient hue at least 45 degrees from the accent.
  const second = (art?.hues ?? []).find((r) => hueDistance(r.hue, accentRank.hue) >= 45);
  const secondary = second
    ? fitToSrgb({
        l: stepsFor(second.hue).l + 0.04,
        c: Math.min(0.2, Math.max(0.09, second.chroma * 1.2)),
        h: second.hue,
      })
    : fitToSrgb({ l: Math.min(0.9, accent.dark.l + 0.1), c: accent.dark.c * 0.7, h: accentRank.hue });

  const base = edgeHue ? baseFrom(edgeHue.h, edgeHue.c) : baseFrom(accentRank.hue, 0.06);

  return {
    accentDark: accent.dark,
    accentLight: accent.light,
    secondary,
    tint,
    base,
    mono: isMono && source !== "island" ? true : false,
    source,
  };
}

const WHITE: Rgb = { r: 255, g: 255, b: 255 };
const INK: Rgb = { r: 20, g: 20, b: 22 };

/** Text color for a filled accent surface: whichever of white or ink reads better. */
export function foregroundFor(accent: Lch): Lch {
  const rgb = oklchToRgb(accent);
  return contrastRatio(rgb, WHITE) >= contrastRatio(rgb, INK)
    ? { l: 0.99, c: 0, h: 0 }
    : { l: 0.14, c: 0.015, h: accent.h };
}
