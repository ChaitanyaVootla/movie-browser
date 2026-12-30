/**
 * What the still is taken apart into, once: the two lions cut out, the plain and the rock without them (and without the
 * shadows painted for another sun), and a map of what is sky, rock and river. Works on plain RGBA bytes.
 */
import { createRng, readPixels, type Shape } from "../kit";
import { FATHER, HORIZON, PAINTED_SHADOWS, PIC_H, PIC_W, ROCK, SON, TUFTS } from "./outline";

export interface Plates {
  width: number;
  height: number;
  /** The lions, alpha = their outline. Around them the colour runs on, so no edge of the old sky shows. */
  lions: Uint8ClampedArray;
  /** The land behind them. */
  land: Uint8ClampedArray;
  /** r = sky, g = rock, b = river. */
  map: Uint8ClampedArray;
}

const context = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c.getContext("2d", { willReadFrequently: true });
};

function mask(w: number, h: number, shapes: readonly Shape[], grow = 0, sharp: readonly Shape[] = []): Uint8ClampedArray | null {
  const ctx = context(w, h);
  if (!ctx) return null;
  ctx.setTransform(w / PIC_W, 0, 0, h / PIC_H, 0, 0);
  // Round through the middles of the sides: the traced points alone would leave the outline jagged.
  const trace = (shape: Shape) => {
    ctx.beginPath();
    shape.forEach(([x, y], i) => {
      const [nx, ny] = shape[(i + 1) % shape.length];
      if (i === 0) {
        const [px, py] = shape[shape.length - 1];
        ctx.moveTo((px + x) / 2, (py + y) / 2);
      }
      ctx.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2);
    });
    ctx.closePath();
  };
  ctx.fillStyle = ctx.strokeStyle = "#fff";
  ctx.lineJoin = "round";
  ctx.lineWidth = grow * 2;
  for (const s of shapes) {
    trace(s);
    ctx.fill();
    if (grow > 0) ctx.stroke();
  }
  for (const s of sharp) {
    ctx.beginPath();
    s.forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.fill();
  }
  return ctx.getImageData(0, 0, w, h).data;
}

/** Everything under a line, with its corners well outside the picture. */
const under = (line: Shape): Shape => [[-300, line[0][1]], ...line, [PIC_W + 300, line[line.length - 1][1]], [PIC_W + 300, PIC_H + 300], [-300, PIC_H + 300]];

/** Fills every run of covered pixels in a row from what stands left and right of it: the plain and the rock lie in rows. */
export function fillRows(px: Uint8ClampedArray, cover: ArrayLike<number>, w: number, h: number, from: number, seed = 8587): void {
  const rng = createRng(seed);
  const GAP = 3;
  for (let y = from; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (cover[(y * w + x) * 4 + 3] < 8) continue;
      let end = x;
      while (end < w && cover[(y * w + end) * 4 + 3] >= 8) end++;
      const a = Math.max(0, x - GAP);
      const b = Math.min(w - 1, end + GAP - 1);
      const left = x - GAP >= 0;
      const right = end + GAP - 1 < w;
      for (let k = x; k < end; k++) {
        const t = !left ? 1 : !right ? 0 : (k - x + 1) / (end - x + 1);
        const s = t * t * (3 - 2 * t);
        const n = (rng() - 0.5) * 5;
        for (let c = 0; c < 3; c++) px[(y * w + k) * 4 + c] = px[(y * w + a) * 4 + c] * (1 - s) + px[(y * w + b) * 4 + c] * s + n;
      }
      x = end;
    }
  }
}

/** The river is the only bright yellow thing on the plain. */
export const riverAt = (r: number, g: number, b: number): number => Math.max(0, Math.min(255, ((g - 105) * 3.2 + (r - 165) * 1.1) * (g - b > 55 ? 1 : 0)));

/** Lets the page breathe between two pieces of work. */
export const breathe = (): Promise<void> => new Promise((done) => window.setTimeout(done, 0));

export async function cutPlates(still: HTMLImageElement, w: number, h: number): Promise<Plates | null> {
  const land = readPixels(still, w, h);
  const lions = land?.slice();
  if (!land || !lions) return null;
  await breathe();
  const cut = mask(w, h, [FATHER, SON], 0, TUFTS);
  const wide = mask(w, h, [FATHER, SON, ...PAINTED_SHADOWS], 7);
  await breathe();
  const plain = mask(w, h, [under(HORIZON)]);
  const rock = mask(w, h, [under(ROCK)]);
  if (!cut || !wide || !plain || !rock) return null;
  await breathe();
  bleedOut(lions, cut, w, h);
  for (let i = 3; i < lions.length; i += 4) lions[i] = cut[i];
  await breathe();
  fillRows(land, wide, w, h, Math.floor((HORIZON[0][1] / PIC_H) * h) - 4);
  await breathe();
  const map = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < map.length; i += 4) {
    map[i] = 255 - plain[i + 3];
    map[i + 1] = rock[i + 3];
    map[i + 2] = plain[i + 3] > 250 && rock[i + 3] === 0 ? riverAt(land[i], land[i + 1], land[i + 2]) : 0;
    map[i + 3] = 255;
  }
  return { width: w, height: h, lions, land, map };
}

/** Runs the lions' own edge colour a few pixels outwards, so blending never picks up the old bright sky. */
function bleedOut(px: Uint8ClampedArray, cut: Uint8ClampedArray, w: number, h: number): void {
  // Only around them: the rest of the picture has nothing to give.
  const [x0, x1, y0, y1] = [Math.floor(w * 0.29), Math.ceil(w * 0.63), Math.floor(h * 0.2), Math.min(h - 1, Math.ceil(h * 0.97))];
  const inside = (at: number) => cut[at * 4 + 3] > 252;
  let front = new Uint8Array(w * h);
  // The antialiased rim itself holds some sky: start one pixel further in.
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const at = y * w + x;
    if (inside(at) && inside(at - 1) && inside(at + 1) && inside(at - w) && inside(at + w)) front[at] = 1;
  }
  const around = [-1, 1, -w, w];
  for (let pass = 0; pass < 5; pass++) {
    const next = front.slice();
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const at = y * w + x;
      if (front[at]) continue;
      let n = 0;
      let r = 0;
      let g = 0;
      let b = 0;
      for (const d of around) {
        const j = at + d;
        if (!front[j]) continue;
        n++;
        r += px[j * 4];
        g += px[j * 4 + 1];
        b += px[j * 4 + 2];
      }
      if (!n) continue;
      px[at * 4] = r / n;
      px[at * 4 + 1] = g / n;
      px[at * 4 + 2] = b / n;
      next[at] = 1;
    }
    front = next;
  }
}

/** Four channels of soft noise that repeats, for haze, streaks and the wobble of hot air. */
export function noiseBytes(size: number, seed: number): Uint8ClampedArray {
  const rng = createRng(seed);
  const out = new Uint8ClampedArray(size * size * 4).fill(255);
  for (let c = 0; c < 4; c++) {
    const sum = new Float32Array(size * size);
    let weight = 0;
    for (let o = 0, cells = 4, amp = 1; o < 4; o++, cells *= 2, amp *= 0.55) {
      const grid = Float32Array.from({ length: cells * cells }, () => rng());
      weight += amp;
      for (let y = 0; y < size; y++) {
        const gy = (y / size) * cells;
        const y0 = Math.floor(gy);
        const fy = gy - y0;
        const sy = fy * fy * (3 - 2 * fy);
        for (let x = 0; x < size; x++) {
          const gx = (x / size) * cells;
          const x0 = Math.floor(gx);
          const fx = gx - x0;
          const sx = fx * fx * (3 - 2 * fx);
          const at = (i: number, j: number) => grid[((j % cells) * cells + (i % cells)) | 0];
          sum[y * size + x] += amp * ((at(x0, y0) * (1 - sx) + at(x0 + 1, y0) * sx) * (1 - sy) + (at(x0, y0 + 1) * (1 - sx) + at(x0 + 1, y0 + 1) * sx) * sy);
        }
      }
    }
    for (let i = 0; i < sum.length; i++) out[i * 4 + c] = Math.max(0, Math.min(1, (sum[i] / weight - 0.5) * 1.55 + 0.5)) * 255;
  }
  return out;
}
