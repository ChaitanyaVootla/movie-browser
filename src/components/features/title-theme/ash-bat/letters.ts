/** The logo taken apart: its white letters touch only through their black outlines, so each outline goes with the letter it is nearest to. */
import { PAINTED_ONCE } from "../kit";

export interface Letter {
  /** Its box, in shares of the logo. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** The same box in the sheet, in shares of the sheet. */
  u: number;
  v: number;
  uw: number;
  vh: number;
  /** 0 = the upper line, 1 = the lower one. */
  row: number;
  /** An O: a ball. */
  round: boolean;
}
export interface LetterSheet {
  canvas: HTMLCanvasElement;
  letters: Letter[];
}
export interface Region {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  /** Lit pixels. */
  size: number;
  round: boolean;
}

/** Numbers the bright islands of a logo and gives every other inked pixel to the nearest one. `rgba` is w x h. Pure. */
export function split(rgba: ArrayLike<number>, w: number, h: number): { who: Uint8Array; regions: Region[] } {
  const who = new Uint8Array(w * h);
  const light = (i: number) => rgba[i * 4 + 3] > 110 && rgba[i * 4] > 128;
  const regions: Region[] = [];
  const stack: number[] = [];
  const least = w * h * 0.0012;
  for (let start = 0; start < w * h && regions.length < 250; start++) {
    if (who[start] || !light(start)) continue;
    const id = regions.length + 1;
    const r: Region = { x0: w, y0: h, x1: 0, y1: 0, size: 0, round: false };
    const mine: number[] = [];
    who[start] = id;
    stack.push(start);
    while (stack.length) {
      const p = stack.pop() ?? 0;
      mine.push(p);
      const x = p % w;
      const y = (p / w) | 0;
      r.x0 = Math.min(r.x0, x);
      r.x1 = Math.max(r.x1, x + 1);
      r.y0 = Math.min(r.y0, y);
      r.y1 = Math.max(r.y1, y + 1);
      const next = [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, y > 0 ? p - w : -1, y < h - 1 ? p + w : -1];
      for (const q of next) {
        if (q < 0 || who[q] || !light(q)) continue;
        who[q] = id;
        stack.push(q);
      }
    }
    r.size = mine.length;
    // A speck is no letter: it goes with its neighbour.
    if (r.size < least) for (const p of mine) who[p] = 255;
    else regions.push({ ...r, round: isRing(light, w, r) });
  }
  for (let i = 0; i < who.length; i++) if (who[i] === 255) who[i] = 0;
  let edge: number[] = [];
  for (let i = 0; i < who.length; i++) if (who[i]) edge.push(i);
  while (edge.length) {
    const next: number[] = [];
    for (const p of edge) {
      const x = p % w;
      const y = (p / w) | 0;
      const r = regions[who[p] - 1];
      for (const q of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, y > 0 ? p - w : -1, y < h - 1 ? p + w : -1]) {
        if (q < 0 || who[q] || rgba[q * 4 + 3] < 8) continue;
        who[q] = who[p];
        r.x0 = Math.min(r.x0, q % w);
        r.x1 = Math.max(r.x1, (q % w) + 1);
        r.y0 = Math.min(r.y0, (q / w) | 0);
        r.y1 = Math.max(r.y1, ((q / w) | 0) + 1);
        next.push(q);
      }
    }
    edge = next;
  }
  return { who, regions };
}

const PAD = 3;
/** Shelves: where each box goes in a sheet `width` wide. Pure. */
export function shelve(boxes: readonly { w: number; h: number }[], width: number): { at: { x: number; y: number }[]; height: number } {
  let [x, y, high] = [PAD, PAD, 0];
  const at = boxes.map((b) => {
    if (x + b.w + PAD > width) [x, y, high] = [PAD, y + high + PAD, 0];
    const spot = { x, y };
    x += b.w + PAD;
    high = Math.max(high, b.h);
    return spot;
  });
  return { at, height: y + high + PAD };
}

const surface = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d", PAINTED_ONCE);
  return ctx && { c, ctx };
};

/** Cuts the logo up at `w` px wide, a part at a time (see beast-case/piecemeal). Null when it is no such logo. */
export function* cutLetters(image: HTMLImageElement, wide: number): Generator<void, LetterSheet | null, void> {
  const w = Math.round(Math.min(1600, Math.max(480, wide)));
  const h = Math.max(8, Math.round((w * image.naturalHeight) / image.naturalWidth));
  const full = surface(w, h);
  if (!full) return null;
  full.ctx.imageSmoothingQuality = "high";
  full.ctx.drawImage(image, 0, 0, w, h);
  yield;
  let data: Uint8ClampedArray;
  try {
    data = full.ctx.getImageData(0, 0, w, h).data;
  } catch (error: unknown) {
    void error;
    return null;
  }
  yield;
  const { who, regions } = split(data, w, h);
  yield;
  if (regions.length < 4 || regions.length > 60) return null;
  const { at, height } = shelve(regions.map((r) => ({ w: r.x1 - r.x0, h: r.y1 - r.y0 })), w);
  const sheet = surface(w, height);
  if (!sheet) return null;
  const letters: Letter[] = [];
  for (const [i, r] of regions.entries()) {
    const [rw, rh] = [r.x1 - r.x0, r.y1 - r.y0];
    const cut = sheet.ctx.createImageData(rw, rh);
    for (let y = 0; y < rh; y++) {
      for (let x = 0; x < rw; x++) {
        const from = (r.y0 + y) * w + r.x0 + x;
        if (who[from] !== i + 1) continue;
        const to = (y * rw + x) * 4;
        for (let k = 0; k < 4; k++) cut.data[to + k] = data[from * 4 + k];
      }
    }
    sheet.ctx.putImageData(cut, at[i].x, at[i].y);
    letters.push({
      x: r.x0 / w, y: r.y0 / h, w: rw / w, h: rh / h, u: at[i].x / w, v: at[i].y / height, uw: rw / w, vh: rh / height,
      row: (r.y0 + r.y1) / 2 < h / 2 ? 0 : 1, round: r.round,
    });
    yield;
  }
  return { canvas: sheet.c, letters };
}

/** A hole in the middle, ink all round it, nothing in the four corners. */
function isRing(light: (i: number) => boolean, w: number, r: Region): boolean {
  const [rw, rh] = [r.x1 - r.x0, r.y1 - r.y0];
  const lit = (u: number, v: number) => light(Math.floor(r.y0 + rh * v) * w + Math.floor(r.x0 + rw * u));
  const round = [[0.06, 0.08], [0.94, 0.08], [0.06, 0.92], [0.94, 0.92]].every(([u, v]) => !lit(u, v));
  return round && Math.abs(rw / rh - 1.15) < 0.17 && !lit(0.5, 0.5) && lit(0.5, 0.1) && lit(0.5, 0.9) && lit(0.15, 0.5) && lit(0.85, 0.5);
}
