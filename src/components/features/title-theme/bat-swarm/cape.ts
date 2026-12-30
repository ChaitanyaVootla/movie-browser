/** His cape cut into bat-shaped pieces, each with its moment to leave, and the same cape whole. */
import { clamp, createRng, lerp, smoothstep, type Rng } from "../kit";
import { outline } from "./mesh";
import { context, coverage, HOLE_H, HOLE_W, tracePolygon } from "./photo";
import { CAPE } from "./picture";
import type { V2 } from "./skeleton";

export const CUT_W = HOLE_W;
export const CUT_H = HOLE_H;

/** A piece of the cape: middle (picture shares), half its wingspan (share of the picture's width), turn, and when it leaves (0..1). */
export interface Piece {
  u: number;
  v: number;
  span: number;
  turn: number;
  leaves: number;
}

/** When a place of the cape leaves: low down and towards the title first, the shoulders never. */
const leavesAt = (u: number, v: number, chance: number): number => {
  const high = 1 - (v - 0.42) / 0.58;
  return clamp(0.02 + high * 0.86 + ((u - 0.42) / 0.48) * 0.12 + (chance - 0.4) * 0.2, 0.01, 1);
};
/** Pieces later than this stay on him: the ragged edge under his shoulders. */
export const LAST_TO_LEAVE = 0.88;

/** The bats the cape is cut into, in the order they leave. */
export function cutPieces(count: number, rng: Rng, inside: (u: number, v: number) => boolean): Piece[] {
  const out: Piece[] = [];
  for (let tries = 0; out.length < count && tries < count * 60; tries++) {
    const [u, v] = [lerp(0.42, 0.9, rng()), lerp(0.44, 0.99, rng())];
    const leaves = leavesAt(u, v, rng());
    if (leaves > LAST_TO_LEAVE || !inside(u, v)) continue;
    out.push({ u, v, span: lerp(0.02, 0.052, rng() ** 1.7), turn: (rng() - 0.5) * 2.4, leaves });
  }
  return out.sort((a, b) => a.leaves - b.leaves);
}

export interface Cut {
  /** RGBA, CUT_W x CUT_H: red shape, green moment, blue folds of the whole cape, alpha the painted bat (id * HOLE_STEP). */
  pixels: Uint8Array;
  pieces: Piece[];
}
/** Alpha per painted bat's number, so 8 bits hold them apart. */
export const HOLE_STEP = 32;
/** Cuts it, giving way every few ms of work. */
export function* cutCape(count: number, holes: Uint8Array | null, seed = 1939): Generator<undefined, Cut | null> {
  const [w, h] = [CUT_W, CUT_H];
  // A little wider than the painted one, so nothing of that shows round it.
  const shape = coverage(CAPE, w, h, 3);
  const stampCtx = context(64, 64);
  if (!shape || !stampCtx) return null;
  tracePolygon(stampCtx, outline().map(([x, y]): V2 => [0.5 + x * 0.48, 0.5 - y * 0.48]), 64, 64);
  stampCtx.fill();
  const stamp = stampCtx.getImageData(0, 0, 64, 64).data;
  const rng = createRng(seed);
  const inside = (u: number, v: number) => shape[Math.min(h - 1, Math.floor(v * h)) * w + Math.min(w - 1, Math.floor(u * w))] > 0.5;
  const pieces = cutPieces(count, rng, inside);
  const pixels = new Uint8Array(w * h * 4);
  yield;
  for (let y = Math.floor(0.38 * h); y < h; y++) {
    if (y % 48 === 0) yield;
    for (let x = Math.floor(0.4 * w); x < w * 0.92; x++) {
      const i = y * w + x;
      if (shape[i] < 0.02) continue;
      const [u, v] = [x / w, y / h];
      pixels[i * 4] = Math.round(shape[i] * 255);
      pixels[i * 4 + 1] = Math.round(leavesAt(u, v, 0.5) * 255);
      pixels[i * 4 + 2] = Math.round(folds(u, v) * 255);
    }
  }
  // Bat shapes all over, so every edge that opens is a wing; the ones that really fly go on last, latest on top.
  const filler = Array.from({ length: 700 }, (): Piece => {
    const [u, v] = [lerp(0.4, 0.92, rng()), lerp(0.38, 1.02, rng())];
    return { u, v, span: lerp(0.026, 0.056, rng()), turn: rng() * 6.3, leaves: leavesAt(u, v, rng()) };
  });
  for (const [at, p] of [...filler, ...pieces].entries()) {
    if (at % 180 === 0) yield;
    const r = p.span * w;
    const cx = p.u * w;
    const cy = p.v * h;
    const cos = (Math.cos(p.turn) * 31) / r;
    const sin = (Math.sin(p.turn) * 31) / r;
    const leaves = Math.round(p.leaves * 255);
    const y1 = Math.min(h, cy + r);
    const x1 = Math.min(w, cx + r);
    for (let y = Math.max(0, Math.floor(cy - r)); y < y1; y++)
      for (let x = Math.max(0, Math.floor(cx - r)); x < x1; x++) {
        const sx = Math.round((x - cx) * cos + (y - cy) * sin + 32);
        const sy = Math.round((y - cy) * cos - (x - cx) * sin + 32);
        if (sx < 0 || sy < 0 || sx > 63 || sy > 63 || stamp[(sy * 64 + sx) * 4 + 3] < 128) continue;
        const i = (y * w + x) * 4;
        if (pixels[i]) pixels[i + 1] = leaves;
      }
  }
  if (holes) for (let i = 0; i < holes.length; i++) pixels[i * 4 + 3] = holes[i] * HOLE_STEP;
  return { pixels, pieces };
}

/** Light on the folds of the whole cape: they fall from the shoulders and open out below. */
export function folds(u: number, v: number): number {
  const a = Math.atan2(u - 0.68, v - 0.12);
  const wave = Math.sin(a * 34 + Math.sin(v * 9) * 0.6) * 0.5 + 0.5;
  const fine = Math.sin(a * 71 + v * 5) * 0.5 + 0.5;
  return clamp(wave ** 5 * 0.55 + fine ** 6 * 0.2, 0, 1) * smoothstep(0.45, 0.7, v) * lerp(0.35, 1, smoothstep(0.5, 0.86, u));
}
