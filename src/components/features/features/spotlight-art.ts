/**
 * The image wall behind a Spotlight panel's knockout word, pre-composed.
 *
 * The year numerals and the prep wordmark are cut out of a wall of TMDB images
 * (eight stills, twelve faces). Drawn live that was 8 or 12 `<img>` requests per
 * panel (about 125 KB and 140 KB, and twice that where image.tmdb.org is blocked
 * and every tile retries through /tmdb-img). The snapshot script now composes each
 * wall into ONE same-origin WebP at 1x and 2x (`scripts/lib/spotlight-art-compose.ts`)
 * with the CSS filters and the green wash baked in, and the panel shows that one
 * image behind the same SVG plate.
 *
 * This module is the one description of a wall that both sides read: the word and
 * its plate (so the image has the art's exact shape), how the tiles are laid out,
 * and the pixel filters (the exact CSS filter functions, in 8-bit sRGB). It has no
 * I/O and no dependencies beyond the type metrics, so it is tested directly.
 */
import type { FeaturePage } from "@/lib/features/registry";
import { getUniverse } from "@/lib/universes";
import { CONDENSED_900, layoutWord, type WordLayout } from "./spotlight-type";

/** Bump when the composition changes in a way the inputs do not show (filters, layout). */
export const ART_VERSION = 1;

/** The art is at most 9rem tall (`--art-h` in the CSS module): 144 CSS px, 288 at 2x. */
export const ART_HEIGHT_1X = 144;

export type WallKind = "year" | "prep";

export interface KnockoutSpec {
  kind: WallKind;
  word: WordLayout;
  /** Plate height and baseline in user units (1000 per em): the page's own leading. */
  height: number;
  baseline: number;
}

/** The year numerals: leading 0.92em with the baseline 0.8455em down, as on the page. */
export function yearKnockout(year: number): KnockoutSpec {
  return {
    kind: "year",
    word: layoutWord(String(year), CONDENSED_900, -0.02),
    height: 920,
    baseline: 845,
  };
}

/** The prep wordmark: leading 0.84em plus 0.05em under the baseline, as on the page. */
export function prepKnockout(wordmark: string): KnockoutSpec {
  return {
    kind: "prep",
    word: layoutWord(wordmark.toUpperCase(), CONDENSED_900, -0.01),
    height: 890,
    baseline: 806,
  };
}

/** The knockout a feature's panel draws, or null for the drawn panels (Dune, Middle-earth). */
export function knockoutFor(feature: FeaturePage): KnockoutSpec | null {
  if (feature.source.type === "year") return yearKnockout(feature.source.year);
  const universe = getUniverse(feature.source.slug);
  return universe?.template === "prep" ? prepKnockout(universe.wordmark) : null;
}

/** How many images each wall uses, in order. */
export const WALL_IMAGE_COUNT: Record<WallKind, number> = { year: 8, prep: 12 };

/** Pixel size of a composed wall for an art height in CSS px (the art's own shape). */
export function wallSize(spec: KnockoutSpec, artHeight: number): { width: number; height: number } {
  return {
    width: Math.max(1, Math.round((artHeight * spec.word.width) / spec.height)),
    height: artHeight,
  };
}

export interface TileRect {
  /** Index into the wall's image list. */
  index: number;
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Splits `total` px into `parts` whole-pixel spans that add up exactly. */
function spans(total: number, parts: number): { start: number; size: number }[] {
  return Array.from({ length: parts }, (_, part) => {
    const start = Math.round((total * part) / parts);
    const end = Math.round((total * (part + 1)) / parts);
    return { start, size: Math.max(1, end - start) };
  });
}

/**
 * Where each image goes, as the CSS used to lay them out. Year: a 4 x 2 contact
 * sheet filled column by column (two stills per digit). Prep: one row of equal
 * columns, one per face. A missing still leaves its cell to the wall colour.
 */
export function wallTiles(
  kind: WallKind,
  imageCount: number,
  width: number,
  height: number
): TileRect[] {
  if (kind === "year") {
    const columns = spans(width, 4);
    const rows = spans(height, 2);
    const tiles: TileRect[] = [];
    for (let index = 0; index < Math.min(imageCount, 8); index += 1) {
      const column = columns[Math.floor(index / 2)];
      const row = rows[index % 2];
      if (!column || !row) continue;
      tiles.push({
        index,
        left: column.start,
        top: row.start,
        width: column.size,
        height: row.size,
      });
    }
    return tiles;
  }
  const count = Math.min(imageCount, WALL_IMAGE_COUNT.prep);
  if (count === 0) return [];
  return spans(width, count).map((column, index) => ({
    index,
    left: column.start,
    top: 0,
    width: column.size,
    height,
  }));
}

/** The colour behind the images (shows where a cell has no image). RGB 0-255. */
export const WALL_BACKGROUND: Record<WallKind, readonly [number, number, number]> = {
  year: [0xff, 0xcf, 0x4a],
  prep: [0x39, 0xb5, 0x6a],
};

/* ───────────── The CSS filter functions, exactly (Filter Effects 1) ───────────── */

const clamp01 = (value: number): number => (value < 0 ? 0 : value > 1 ? 1 : value);

type Rgb = [number, number, number];

function brightness([r, g, b]: Rgb, amount: number): Rgb {
  return [clamp01(r * amount), clamp01(g * amount), clamp01(b * amount)];
}

function contrast([r, g, b]: Rgb, amount: number): Rgb {
  const offset = 0.5 - 0.5 * amount;
  return [clamp01(r * amount + offset), clamp01(g * amount + offset), clamp01(b * amount + offset)];
}

function saturate([r, g, b]: Rgb, s: number): Rgb {
  return [
    clamp01((0.213 + 0.787 * s) * r + (0.715 - 0.715 * s) * g + (0.072 - 0.072 * s) * b),
    clamp01((0.213 - 0.213 * s) * r + (0.715 + 0.285 * s) * g + (0.072 - 0.072 * s) * b),
    clamp01((0.213 - 0.213 * s) * r + (0.715 - 0.715 * s) * g + (0.072 + 0.928 * s) * b),
  ];
}

function grayscale([r, g, b]: Rgb): Rgb {
  const y = clamp01(0.2126 * r + 0.7152 * g + 0.0722 * b);
  return [y, y, y];
}

/** `.yearStill`: brightness(1.28) contrast(0.92) saturate(1.1). */
export function yearStillFilter(pixel: Rgb): Rgb {
  return saturate(contrast(brightness(pixel, 1.28), 0.92), 1.1);
}

/** `.prepFace`: grayscale(1) contrast(1.02) brightness(1.6). */
export function prepFaceFilter(pixel: Rgb): Rgb {
  return brightness(contrast(grayscale(pixel), 1.02), 1.6);
}

/** Applies a per-pixel filter in place to packed 8-bit RGB (3 channels). */
export function filterRgb(data: Uint8Array, filter: (pixel: Rgb) => Rgb): void {
  for (let offset = 0; offset + 2 < data.length; offset += 3) {
    const [r, g, b] = filter([
      (data[offset] ?? 0) / 255,
      (data[offset + 1] ?? 0) / 255,
      (data[offset + 2] ?? 0) / 255,
    ]);
    data[offset] = Math.round(r * 255);
    data[offset + 1] = Math.round(g * 255);
    data[offset + 2] = Math.round(b * 255);
  }
}

/** The prep wall's green wash: a 180deg gradient multiplied over the faces. */
const PREP_WASH: readonly { at: number; rgb: Rgb }[] = [
  { at: 0, rgb: [0xa4, 0xf2, 0xc3] },
  { at: 0.45, rgb: [0x39, 0xb5, 0x6a] },
  { at: 1, rgb: [0x14, 0x61, 0x3a] },
];

/** The wash colour at a vertical position 0-1 (sRGB interpolation, as CSS does). */
export function prepWashAt(position: number): Rgb {
  const t = clamp01(position);
  for (let stop = 1; stop < PREP_WASH.length; stop += 1) {
    const from = PREP_WASH[stop - 1];
    const to = PREP_WASH[stop];
    if (!from || !to || t > to.at) continue;
    const local = (t - from.at) / (to.at - from.at);
    return [0, 1, 2].map(
      (channel) =>
        (from.rgb[channel] ?? 0) + ((to.rgb[channel] ?? 0) - (from.rgb[channel] ?? 0)) * local
    ) as Rgb;
  }
  return PREP_WASH[PREP_WASH.length - 1]?.rgb ?? [0, 0, 0];
}

/**
 * Multiplies the wash over a whole wall in place (packed RGB, `width` x `height`).
 * Each row takes the gradient at its pixel centre, as the browser samples it.
 */
export function multiplyPrepWash(data: Uint8Array, width: number, height: number): void {
  for (let row = 0; row < height; row += 1) {
    const wash = prepWashAt((row + 0.5) / height);
    for (let column = 0; column < width; column += 1) {
      const offset = (row * width + column) * 3;
      for (let channel = 0; channel < 3; channel += 1) {
        data[offset + channel] = Math.round(
          ((data[offset + channel] ?? 0) * (wash[channel] ?? 0)) / 255
        );
      }
    }
  }
}

/* ───────────── Which file belongs to which inputs ───────────── */

/** FNV-1a, 32 bit, as 8 hex digits. Small and stable; not for security. */
function fnv1a(text: string): string {
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

/**
 * A key for one composed wall: it changes when the images, the word or the
 * composition change, so the file name is versioned by its content's inputs and a
 * stale image is caught by the test that compares it with the snapshot.
 */
export function artKey(spec: KnockoutSpec, images: readonly string[]): string {
  const used = images.slice(0, WALL_IMAGE_COUNT[spec.kind]);
  return fnv1a(
    [ART_VERSION, spec.kind, spec.word.chars.join(""), spec.word.width, spec.height, ...used].join(
      "|"
    )
  );
}

/** "year:2026" -> "year-2026", "universe:avengers-doomsday" -> "universe-avengers-doomsday". */
export function artSlug(featureId: string): string {
  return featureId.replace(/[^a-z0-9]+/gi, "-").toLowerCase();
}

/** Public URL path of a composed wall (under public/, cached a day by the /images rule). */
export function artPath(featureId: string, key: string, scale: 1 | 2): string {
  return `/images/spotlight/${artSlug(featureId)}.${key}@${scale}x.webp`;
}
