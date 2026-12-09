/**
 * The hero logo as grain homes. The logo is the `<img>` the hero renders; we
 * load a CORS copy of the same file, paint it at its exact on-screen size on
 * the device-pixel grid (`rasterise` from the Dune guide's sand shapes), and
 * keep one grain per opaque cell. Each grain remembers how much of its cell the
 * logo covered, so anti-aliased edges stay soft and the settled sand reads as
 * crisply as the image itself.
 */

import { rasterise } from "@/components/features/universe/guide/sand-shapes";
import { BONE, SAND, mixRgb } from "./drift";
import { grainSet, type GrainSet } from "./grains";

/** Cells whose mean alpha is under this are empty. */
const COVERAGE_FLOOR = 18;

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface LogoGrains {
  count: number;
  /** Homes, in CSS pixels relative to the canvas. */
  x: Float32Array;
  y: Float32Array;
  /** How much of its cell the logo covered, 0 to 1. */
  coverage: Float32Array;
  /** Grain side in device pixels (one cell). */
  cell: number;
  /** The logo's own colour, weighted by alpha. */
  rgb: readonly [number, number, number];
  /** The box the logo was painted into (CSS px, canvas space). */
  box: Box;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.decoding = "async";
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

function readable(image: HTMLImageElement): boolean {
  const probe = document.createElement("canvas");
  probe.width = 1;
  probe.height = 1;
  const ctx = probe.getContext("2d");
  if (!ctx) return false;
  try {
    ctx.drawImage(image, 0, 0, 1, 1);
    ctx.getImageData(0, 0, 1, 1);
    return true;
  } catch (error: unknown) {
    // A tainted canvas: the cached copy came without CORS headers.
    return !(error instanceof DOMException);
  }
}

/**
 * A copy of the logo on screen whose pixels we may read. Both logo hosts
 * answer with `Access-Control-Allow-Origin: *`. A CORS request is cached apart
 * from the page's own, so it can bring back a newer version of a file the CDN
 * has since replaced (seen in testing: 1279x198 on screen, 1280x273 fetched).
 * When the copy's shape differs from the image shown, one more try is made with
 * a distinct URL; failing that, the other version is used, fitted inside the
 * image's own box (`logoGrains`), so it can never spill onto the text below.
 * Null: nothing readable, leave the image alone.
 */
export async function loadReadableLogo(shown: HTMLImageElement): Promise<HTMLImageElement | null> {
  const src = shown.currentSrc;
  const usable = (image: HTMLImageElement | null): image is HTMLImageElement =>
    !!image && image.naturalWidth > 0 && readable(image);
  const first = await loadImage(src);
  if (usable(first) && sameShape(first, shown)) return first;
  const second = await loadImage(`${src}${src.includes("?") ? "&" : "?"}sand=1`);
  if (usable(second) && sameShape(second, shown)) return second;
  return usable(first) ? first : usable(second) ? second : null;
}

function sameShape(a: HTMLImageElement, b: HTMLImageElement): boolean {
  const ra = a.naturalWidth / Math.max(1, a.naturalHeight);
  const rb = b.naturalWidth / Math.max(1, b.naturalHeight);
  return Math.abs(ra / rb - 1) < 0.01;
}

/**
 * Grains for the logo drawn `object-fit: contain; object-position: left` inside
 * `box` (the img element's box, CSS px relative to the canvas). The finest cell
 * that keeps the count under `cap` wins.
 */
export function logoGrains(
  image: HTMLImageElement,
  box: Box,
  dpr: number,
  cap: number
): LogoGrains | null {
  const nw = image.naturalWidth;
  const nh = image.naturalHeight;
  if (!nw || !nh || box.width < 4 || box.height < 4) return null;
  const scale = Math.min(box.width / nw, box.height / nh);
  const drawW = nw * scale;
  const drawH = nh * scale;
  // On the device grid, so a settled grain covers exactly one device cell.
  const devX = Math.round(box.left * dpr);
  const devY = Math.round((box.top + (box.height - drawH) / 2) * dpr);
  const devW = Math.max(1, Math.round(drawW * dpr));
  const devH = Math.max(1, Math.round(drawH * dpr));

  const mask = rasterise(
    (ctx) => {
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(image, 0, 0, devW, devH);
    },
    devW,
    devH,
    "sans-serif"
  );
  if (!mask) return null;
  const { data } = mask;

  let cell = 1;
  let cells: number[] = [];
  for (;;) {
    cells = [];
    for (let cy = 0; cy < devH; cy += cell) {
      for (let cx = 0; cx < devW; cx += cell) {
        let sum = 0;
        let n = 0;
        for (let y = cy; y < Math.min(devH, cy + cell); y += 1) {
          for (let x = cx; x < Math.min(devW, cx + cell); x += 1) {
            sum += data[(y * devW + x) * 4 + 3];
            n += 1;
          }
        }
        const mean = n > 0 ? sum / n : 0;
        if (mean > COVERAGE_FLOOR) cells.push(cx, cy, mean / 255);
      }
    }
    if (cells.length / 3 <= cap || cell >= 4) break;
    cell += 1;
  }

  const count = Math.min(cap, cells.length / 3);
  const x = new Float32Array(count);
  const y = new Float32Array(count);
  const coverage = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    x[i] = (devX + cells[i * 3]) / dpr;
    y[i] = (devY + cells[i * 3 + 1]) / dpr;
    coverage[i] = cells[i * 3 + 2];
  }

  // The logo's colour, weighted by how opaque each pixel is.
  let r = 0;
  let g = 0;
  let b = 0;
  let w = 0;
  for (let i = 0; i < data.length; i += 16) {
    const a = data[i + 3];
    if (a < 128) continue;
    r += data[i] * a;
    g += data[i + 1] * a;
    b += data[i + 2] * a;
    w += a;
  }
  const rgb: readonly [number, number, number] = w > 0 ? [r / w, g / w, b / w] : [241, 233, 218];

  return { count, x, y, coverage, cell, rgb, box };
}

/** Coverage steps; a settled grain is drawn at its cell's coverage. */
const ALPHA_STEPS = [0.2, 0.42, 0.66, 0.86, 1] as const;

/** The logo's grains as a set the runner can step and draw, toned as sand. */
export function logoSandSet(grains: LogoGrains): GrainSet {
  // A light logo becomes bone-white sand flecked with gold; a coloured one
  // keeps its colour. Close to the logo's own colour, so the hand-over from
  // the image to the sand is not seen.
  const [r, g, b] = grains.rgb;
  const light = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 > 0.62;
  const main = light ? mixRgb(grains.rgb, BONE, 0.3) : mixRgb(grains.rgb, BONE, 0.12);
  const fleck = light ? mixRgb(SAND, BONE, 0.3) : mixRgb(grains.rgb, SAND, 0.35);
  const fills = [
    ...ALPHA_STEPS.map((a) => `rgba(${main}, ${a})`),
    ...ALPHA_STEPS.map((a) => `rgba(${fleck}, ${a})`),
  ];
  const seeds = new Float32Array(grains.count);
  const groupOf = new Uint8Array(grains.count);
  for (let i = 0; i < grains.count; i += 1) {
    const s = Math.random();
    seeds[i] = s;
    const alpha = grains.coverage[i] * (0.9 + 0.1 * s);
    let step = 0;
    while (
      step < ALPHA_STEPS.length - 1 &&
      alpha > (ALPHA_STEPS[step] + ALPHA_STEPS[step + 1]) / 2
    ) {
      step += 1;
    }
    groupOf[i] = (s < 0.74 ? 0 : ALPHA_STEPS.length) + step;
  }
  return grainSet(grains.x, grains.y, seeds, groupOf, fills);
}
