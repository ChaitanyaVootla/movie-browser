/**
 * The logo as letters the snap can take apart. The readable copy of the hero's
 * logo is painted at its exact on-screen size on the device-pixel grid, split
 * into whole letters (`letters.ts`) and cut into cells (`cells.ts`). Each
 * letter gets two bitmaps of its own pixels: the pristine one, and the working
 * one that cells are cleared from as they turn to ash and copied back into as
 * they come home. Drawn together, untouched, they are the logo, pixel for
 * pixel: at rest the prop looks exactly like the plain image.
 */

import { buildCells, chooseCellSize, type Cells } from "./cells";
import { segmentLetters, upsampleLetters, type LetterBox, type LetterMap } from "./letters";

export const TONES = 4;

export interface Letter {
  box: LetterBox;
  pristine: HTMLCanvasElement;
  work: HTMLCanvasElement;
  workCtx: CanvasRenderingContext2D;
  /** A warm halo + tint of the letter (Endgame), made on first use. */
  glow: HTMLCanvasElement | null;
}

export interface LogoModel {
  /** Bitmap size, device px. */
  width: number;
  height: number;
  letters: Letter[];
  cells: Cells;
  /** Each cell's tone (0..TONES-1), by luminance. */
  toneOf: Uint8Array;
  /** The tones' mean colours. */
  tones: [number, number, number][];
  method: LetterMap["method"];
}

function canvas2d(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] | null {
  const c = document.createElement("canvas");
  c.width = Math.max(1, w);
  c.height = Math.max(1, h);
  const ctx = c.getContext("2d");
  return ctx ? [c, ctx] : null;
}

/** Wider than this, the letters are found on a half-size copy (a quarter of the work). */
const SPLIT_AT_WIDTH = 560;

function letterMap(image: CanvasImageSource, data: Uint8ClampedArray, width: number, height: number): LetterMap {
  if (width <= SPLIT_AT_WIDTH) return segmentLetters(data, width, height);
  const sw = Math.ceil(width / 2);
  const sh = Math.ceil(height / 2);
  const c = document.createElement("canvas");
  c.width = sw;
  c.height = sh;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) return segmentLetters(data, width, height);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image, 0, 0, sw, sh);
  const small = segmentLetters(ctx.getImageData(0, 0, sw, sh).data, sw, sh);
  return small.letters.length ? upsampleLetters(small, sw, sh, data, width, height) : segmentLetters(data, width, height);
}

/**
 * Build the model for `image` drawn at `width` x `height` device px. `cellCap`
 * bounds the flake count. Null when there is nothing to work with.
 */
export function buildLogoModel(
  image: CanvasImageSource,
  width: number,
  height: number,
  cellCap: number,
  minCell: number
): LogoModel | null {
  if (width < 8 || height < 8) return null;
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image, 0, 0, width, height);
  let pixels: ImageData;
  try {
    pixels = ctx.getImageData(0, 0, width, height);
  } catch (error: unknown) {
    // Tainted: the copy came without CORS headers after all.
    void error;
    return null;
  }
  const { data } = pixels;
  const map = letterMap(image, data, width, height);
  if (map.letters.length < 2) return null;
  const size = chooseCellSize(map.labels, data, width, height, cellCap, minCell);
  const cells = buildCells(data, width, height, map.labels, map.letters.length, size);
  if (cells.count === 0) return null;

  const letters: Letter[] = [];
  for (let k = 0; k < map.letters.length; k += 1) {
    const box = map.letters[k];
    const w = box.x1 - box.x0;
    const h = box.y1 - box.y0;
    const pristine = canvas2d(w, h);
    const work = canvas2d(w, h);
    if (!pristine || !work) return null;
    const own = pristine[1].createImageData(Math.max(1, w), Math.max(1, h));
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const p = (box.y0 + y) * width + box.x0 + x;
        if (map.labels[p] !== k) continue;
        const o = (y * w + x) * 4;
        own.data[o] = data[p * 4];
        own.data[o + 1] = data[p * 4 + 1];
        own.data[o + 2] = data[p * 4 + 2];
        own.data[o + 3] = data[p * 4 + 3];
      }
    }
    pristine[1].putImageData(own, 0, 0);
    work[1].drawImage(pristine[0], 0, 0);
    letters.push({ box, pristine: pristine[0], work: work[0], workCtx: work[1], glow: null });
  }

  // Tones: the cells split into four luminance bands of equal size.
  const lum = new Float32Array(cells.count);
  for (let i = 0; i < cells.count; i += 1)
    lum[i] = 0.2126 * cells.r[i] + 0.7152 * cells.g[i] + 0.0722 * cells.b[i];
  const sorted = Float32Array.from(lum).sort();
  const cuts = [1, 2, 3].map((q) => sorted[Math.floor((sorted.length * q) / TONES)] ?? 0);
  const toneOf = new Uint8Array(cells.count);
  const sums = Array.from({ length: TONES }, () => [0, 0, 0, 0]);
  for (let i = 0; i < cells.count; i += 1) {
    let t = 0;
    while (t < TONES - 1 && lum[i] > cuts[t]) t += 1;
    toneOf[i] = t;
    const s = sums[t];
    s[0] += cells.r[i];
    s[1] += cells.g[i];
    s[2] += cells.b[i];
    s[3] += 1;
  }
  const tones = sums.map(
    (s): [number, number, number] =>
      s[3] > 0 ? [s[0] / s[3], s[1] / s[3], s[2] / s[3]] : [200, 190, 170]
  );
  return { width, height, letters, cells, toneOf, tones, method: map.method };
}

/** Clear one cell from its letter's working bitmap. */
export function clearCell(model: LogoModel, i: number) {
  const { cells } = model;
  const letter = model.letters[cells.letter[i]];
  letter.workCtx.clearRect(cells.x[i] - letter.box.x0, cells.y[i] - letter.box.y0, cells.size, cells.size);
}

/**
 * The ash front reaching a cell, a moment before it flakes off: the cell greys,
 * and often a corner of it crumbles first, so the front is ragged rather than a
 * march of squares. Stays inside the cell, so a restore is exact.
 */
export function charCell(model: LogoModel, i: number, fill: string, crumble: number, corner: number) {
  const { cells } = model;
  const letter = model.letters[cells.letter[i]];
  const ctx = letter.workCtx;
  const x = cells.x[i] - letter.box.x0;
  const y = cells.y[i] - letter.box.y0;
  const s = cells.size;
  ctx.globalCompositeOperation = "source-atop";
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, s, s);
  if (crumble > 0) {
    // A triangle off one corner, legs `crumble` of the side.
    const cx = corner & 1 ? x + s : x;
    const cy = corner & 2 ? y + s : y;
    const dx = corner & 1 ? -s * crumble : s * crumble;
    const dy = corner & 2 ? -s * crumble : s * crumble;
    ctx.globalCompositeOperation = "destination-out";
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + dx, cy);
    ctx.lineTo(cx, cy + dy);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalCompositeOperation = "source-over";
}

/** Copy one cell back from the pristine bitmap. */
export function restoreCell(model: LogoModel, i: number) {
  const { cells } = model;
  const letter = model.letters[cells.letter[i]];
  const x = cells.x[i] - letter.box.x0;
  const y = cells.y[i] - letter.box.y0;
  const s = cells.size;
  const w = Math.min(s, letter.work.width - x);
  const h = Math.min(s, letter.work.height - y);
  if (w <= 0 || h <= 0) return;
  letter.workCtx.clearRect(x, y, w, h);
  letter.workCtx.drawImage(letter.pristine, x, y, w, h, x, y, w, h);
}

/** The whole letter back, from the pristine bitmap. */
export function restoreLetter(letter: Letter) {
  letter.workCtx.clearRect(0, 0, letter.work.width, letter.work.height);
  letter.workCtx.drawImage(letter.pristine, 0, 0);
}

/** Erase the whole letter (Endgame: it starts missing). */
export function emptyLetter(letter: Letter) {
  letter.workCtx.clearRect(0, 0, letter.work.width, letter.work.height);
}

/** Pad, in device px, around a letter's glow sprite. */
export const GLOW_PAD = 18;

/** A warm halo around the letter plus the letter tinted warm, for an additive flash. */
export function letterGlow(letter: Letter, rgb: readonly [number, number, number], blur: number): HTMLCanvasElement | null {
  if (letter.glow) return letter.glow;
  const w = letter.pristine.width + GLOW_PAD * 2;
  const h = letter.pristine.height + GLOW_PAD * 2;
  const made = canvas2d(w, h);
  const tint = canvas2d(letter.pristine.width, letter.pristine.height);
  if (!made || !tint) return null;
  const color = `rgb(${Math.round(rgb[0])}, ${Math.round(rgb[1])}, ${Math.round(rgb[2])})`;
  // The tint: the letter's own shape, filled warm.
  tint[1].drawImage(letter.pristine, 0, 0);
  tint[1].globalCompositeOperation = "source-in";
  tint[1].fillStyle = color;
  tint[1].fillRect(0, 0, tint[0].width, tint[0].height);
  // The halo: only the shadow of the letter, cast from far off-canvas.
  const [, g] = made;
  const away = w + 1000;
  g.shadowColor = color;
  g.shadowBlur = blur;
  g.shadowOffsetX = away;
  g.drawImage(tint[0], GLOW_PAD - away, GLOW_PAD);
  g.shadowColor = "transparent";
  g.shadowBlur = 0;
  g.shadowOffsetX = 0;
  g.globalAlpha = 0.6;
  g.drawImage(tint[0], GLOW_PAD, GLOW_PAD);
  g.globalAlpha = 1;
  letter.glow = made[0];
  return made[0];
}
