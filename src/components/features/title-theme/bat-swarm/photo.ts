/**
 * What the photo needs to come apart: its sky without him, the same photo without the bats that fly off, and his outline,
 * all worked out from a small readable copy. A generator, so the runner can do it in slices between frames.
 */
import { clamp, lerp, smoothstep } from "../kit";
import { BODY, BODY_ENDS, CAPE, insideShape, PAINTED } from "./picture";
import type { V2 } from "./skeleton";

export const PLATE_W = 480;
export const PLATE_H = 270;

export function context(w: number, h: number): CanvasRenderingContext2D | null {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c.getContext("2d", { willReadFrequently: true });
}
export function tracePolygon(ctx: CanvasRenderingContext2D, points: readonly V2[], w: number, h: number): void {
  ctx.beginPath();
  points.forEach(([u, v], i) => (i ? ctx.lineTo(u * w, v * h) : ctx.moveTo(u * w, v * h)));
  ctx.closePath();
}
/** Coverage 0..1 of a polygon, grown (or shrunk) by `grow` px. */
export function coverage(points: readonly V2[], w: number, h: number, grow: number): Float32Array | null {
  const ctx = context(w, h);
  if (!ctx) return null;
  tracePolygon(ctx, points, w, h);
  ctx.fillStyle = ctx.strokeStyle = "#fff";
  ctx.fill();
  if (grow) {
    ctx.globalCompositeOperation = grow > 0 ? "source-over" : "destination-out";
    ctx.lineWidth = Math.abs(grow) * 2;
    ctx.lineJoin = "round";
    ctx.stroke();
  }
  const px = ctx.getImageData(0, 0, w, h).data;
  const out = new Float32Array(w * h);
  for (let i = 0; i < out.length; i++) out[i] = px[i * 4 + 3] / 255;
  return out;
}

/** Fills the places without weight from what is round them, coarse to fine (pull, then push). `rgb` is w x h x 3, `weight` 0..1 per pixel. */
export function fillIn(rgb: Float32Array, weight: Float32Array, w: number, h: number): Float32Array {
  if (w < 2 || h < 2) return rgb;
  const hw = (w + 1) >> 1;
  const hh = (h + 1) >> 1;
  const small = new Float32Array(hw * hh * 3);
  const sw = new Float32Array(hw * hh);
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i++) {
      const k = weight[i];
      if (k === 0) continue;
      const j = (y >> 1) * hw + (x >> 1);
      sw[j] += k;
      small[j * 3] += rgb[i * 3] * k;
      small[j * 3 + 1] += rgb[i * 3 + 1] * k;
      small[j * 3 + 2] += rgb[i * 3 + 2] * k;
    }
  for (let j = 0; j < sw.length; j++) {
    const k = sw[j];
    if (k === 0) continue;
    small[j * 3] /= k;
    small[j * 3 + 1] /= k;
    small[j * 3 + 2] /= k;
    if (k > 1) sw[j] = 1;
  }
  const coarse = fillIn(small, sw, hw, hh);
  const out = new Float32Array(rgb.length);
  for (let y = 0, i = 0; y < h; y++) {
    const fy = Math.min(hh - 1, Math.max(0, (y - 0.5) / 2));
    const y0 = Math.floor(fy);
    const ty = fy - y0;
    const r0 = y0 * hw;
    const r1 = Math.min(hh - 1, y0 + 1) * hw;
    for (let x = 0; x < w; x++, i++) {
      const k = weight[i];
      if (k === 1) {
        out[i * 3] = rgb[i * 3];
        out[i * 3 + 1] = rgb[i * 3 + 1];
        out[i * 3 + 2] = rgb[i * 3 + 2];
        continue;
      }
      const fx = Math.min(hw - 1, Math.max(0, (x - 0.5) / 2));
      const x0 = Math.floor(fx);
      const x1 = Math.min(hw - 1, x0 + 1);
      const tx = fx - x0;
      for (let c = 0; c < 3; c++) {
        const a = coarse[(r0 + x0) * 3 + c] * (1 - tx) + coarse[(r0 + x1) * 3 + c] * tx;
        const b = coarse[(r1 + x0) * 3 + c] * (1 - tx) + coarse[(r1 + x1) * 3 + c] * tx;
        out[i * 3 + c] = rgb[i * 3 + c] * k + (a * (1 - ty) + b * ty) * (1 - k);
      }
    }
  }
  return out;
}

/** The brightest thing near each cell, fading with distance. */
function brightNear(l: Float32Array, w: number, h: number, fade: number): Float32Array {
  const near = Float32Array.from(l);
  const run = (from: number, step: number, count: number) => {
    let v = 0;
    for (let k = 0, i = from; k < count; k++, i += step) {
      v = Math.max(near[i], v * fade);
      near[i] = v;
    }
  };
  for (let y = 0; y < h; y++) {
    run(y * w, 1, w);
    run(y * w + w - 1, -1, w);
  }
  for (let x = 0; x < w; x++) {
    run(x, w, h);
    run((h - 1) * w + x, -w, h);
  }
  return near;
}

export interface Prepared {
  /** The sky without him. */
  sky: HTMLCanvasElement;
  /** The photo as it is, without the painted bats that can fly off. */
  behind: HTMLCanvasElement;
  /** White where he is solid. */
  body: HTMLCanvasElement;
  /** Which painted bat each cell belongs to (1.., 0 = none), HOLE_W x HOLE_H. */
  holes: Uint8Array;
}
export const HOLE_W = 768;
export const HOLE_H = 432;

function toCanvas(rgb: Float32Array, w: number, h: number): HTMLCanvasElement | null {
  const ctx = context(w, h);
  if (!ctx) return null;
  const image = ctx.createImageData(w, h);
  for (let i = 0, j = 0; i < image.data.length; i += 4, j += 3) {
    image.data[i] = rgb[j];
    image.data[i + 1] = rgb[j + 1];
    image.data[i + 2] = rgb[j + 2];
    image.data[i + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  return ctx.canvas;
}
function pixels(photo: CanvasImageSource, w: number, h: number): { rgb: Float32Array; l: Float32Array } | null {
  const ctx = context(w, h);
  if (!ctx) return null;
  ctx.drawImage(photo, 0, 0, w, h);
  try {
    const d = ctx.getImageData(0, 0, w, h).data;
    const rgb = new Float32Array(w * h * 3);
    const l = new Float32Array(w * h);
    for (let i = 0; i < l.length; i++) {
      const [r, g, b] = [d[i * 4], d[i * 4 + 1], d[i * 4 + 2]];
      rgb[i * 3] = r;
      rgb[i * 3 + 1] = g;
      rgb[i * 3 + 2] = b;
      l[i] = (0.3 * r + 0.59 * g + 0.11 * b) / 255;
    }
    return { rgb, l };
  } catch (error: unknown) {
    void error; // Tainted: no CORS on this copy.
    return null;
  }
}

/** Works it all out, giving way after each part; null when the photo cannot be read. */
export function* preparePhoto(photo: CanvasImageSource): Generator<undefined, Prepared | null> {
  const [w, h] = [PLATE_W, PLATE_H];
  const n = w * h;
  const read = pixels(photo, w, h);
  yield;
  const grown = coverage(BODY, w, h, 3);
  const wide = coverage(BODY, w, h, 9);
  const core = coverage(BODY, w, h, -4);
  const cape = coverage(CAPE, w, h, 9);
  if (!read || !grown || !wide || !core || !cape) return null;
  const { rgb, l } = read;
  yield;

  const bodyCtx = context(w, h);
  if (!bodyCtx) return null;
  const mask = bodyCtx.createImageData(w, h);
  const near = brightNear(l, w, h, 0.93);
  // Clean sky: not him, not his cape, and not much darker than what is round it (a bat).
  const weight = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    weight[i] = wide[i] > 0.02 || cape[i] > 0.02 ? 0 : smoothstep(0.62, 0.86, l[i] / Math.max(0.05, near[i]));
    const solid = Math.max(core[i], grown[i] * smoothstep(0.3, 0.12, l[i])) * smoothstep(BODY_ENDS[1], BODY_ENDS[0], Math.floor(i / w) / h);
    mask.data[i * 4] = mask.data[i * 4 + 1] = mask.data[i * 4 + 2] = 255;
    mask.data[i * 4 + 3] = Math.round(solid * 255);
  }
  bodyCtx.putImageData(mask, 0, 0);
  yield;
  const sky = fillIn(rgb, weight, w, h);
  yield;

  // Behind the cape the sky goes on: the clean clouds left of him, mirrored at his edge, then shifted in tone (smoothly,
  // from all round) until they meet the real sky at its rim.
  const x0 = Math.floor(0.4 * w);
  const y0 = Math.floor(0.36 * h);
  const clouds = Float32Array.from(sky);
  const shift = new Float32Array(n * 3);
  const known = new Float32Array(n);
  for (let y = y0; y < h; y++)
    for (let x = x0; x < w; x++) {
      const i = y * w + x;
      const from = y * w + Math.round(clamp(0.375 - (x / w - 0.4) * 0.66, 0.01, 0.4) * w);
      known[i] = weight[i];
      for (let c = 0; c < 3; c++) {
        clouds[i * 3 + c] = sky[from * 3 + c];
        shift[i * 3 + c] = rgb[i * 3 + c] - sky[from * 3 + c];
      }
    }
  const tone = fillIn(shift, known, w, h);
  for (let y = y0; y < h; y++) {
    const k = smoothstep(0.36, 0.48, y / h);
    for (let c = (y * w + x0) * 3; c < (y + 1) * w * 3; c++) sky[c] = lerp(sky[c], clamp(clouds[c] + tone[c], 0, 255), k);
  }
  yield;

  const holes = findHoles(photo);
  if (!holes) return null;
  yield;
  const hole = new Uint8Array(n);
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i++) {
      hole[i] = holes[Math.floor(((y + 0.5) / h) * HOLE_H) * HOLE_W + Math.floor(((x + 0.5) / w) * HOLE_W)];
      // Only what is light round it goes in; the next bat's wing would leave a smudge.
      weight[i] = hole[i] ? 0 : 0.002 + smoothstep(0.5, 0.75, l[i] / Math.max(0.03, near[i]));
    }
  const filled = fillIn(rgb, weight, w, h);
  for (let i = 0; i < n * 3; i++) if (!hole[Math.floor(i / 3)]) filled[i] = rgb[i];
  const behind = toCanvas(filled, w, h);
  const skyCanvas = toCanvas(sky, w, h);
  return behind && skyCanvas && { sky: skyCanvas, behind, body: bodyCtx.canvas, holes };
}

/** The outlines of the painted bats that can fly off: inside the line drawn round each, what is much darker than the brightest thing near it. */
function findHoles(photo: CanvasImageSource): Uint8Array | null {
  const [w, h] = [HOLE_W, HOLE_H];
  const read = pixels(photo, w, h);
  if (!read) return null;
  const { l } = read;
  const near = brightNear(l, w, h, 0.965);
  const holes = new Uint8Array(w * h);
  PAINTED.forEach((b, id) => {
    const us = b.round.map((p) => p[0] * w);
    const vs = b.round.map((p) => p[1] * h);
    for (let y = Math.floor(Math.min(...vs)); y < Math.min(h - 2, Math.max(...vs)); y++)
      for (let x = Math.floor(Math.min(...us)); x < Math.max(...us); x++) {
        const i = y * w + x;
        if (l[i] > near[i] * 0.55 || !insideShape(b.round, (x + 0.5) / w, (y + 0.5) / h)) continue;
        // Two cells wider, for the soft edge of the print.
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (dx * dx + dy * dy < 6 && holes[i + dy * w + dx] === 0) holes[i + dy * w + dx] = id + 1;
      }
  });
  return holes;
}
