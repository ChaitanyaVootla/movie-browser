/**
 * The resting places. Every leaf lies in one of them, so the pile always keeps its shape and never lies on the letters,
 * the text or a face, whatever was thrown about before. Pure.
 */
import { between, clamp, createRng, ledgeLevel } from "../kit";
import { free, lineAt, type Region, type Scene } from "./layout";
import { around, times, type Quat } from "./turn";

export type Kind = "heap" | "drift" | "perch" | "hat";
export interface Slot {
  kind: Kind;
  x: number;
  y: number;
  /** 0 far … 1 right in front: the size of the leaf, and what is drawn over what. */
  d: number;
  key: number;
  /** 0 at the bottom of the pile, 2 on top. */
  layer: number;
  q: Quat;
  /** The places whose leaves lie on this one. */
  over: number[];
  /** The places right below it that hold it up. */
  under: number[];
  /** 0..1: how much of the low sun reaches the back of a leaf here. */
  sun: number;
}

/** Half of a leaf's square, in px, at depth `d`. */
export const halfAt = (s: number, d: number): number => s * (27 + 36 * clamp(d, 0, 1.2));

/** Lying at `tilt` (0 = upright, facing us; 90 = flat on the ground), leaning to `lean`, turned by `turn`. */
function lying(tilt: number, lean: number, turn: number, upside: boolean): Quat {
  const q = times(times(around(0, 1, 0, lean), around(1, 0, 0, tilt)), around(0, 0, 1, turn));
  return upside ? times(q, around(0, 1, 0, Math.PI)) : q;
}

function fill(l: Scene, regions: readonly Region[], kind: "heap" | "drift", layers: number, rng: () => number, out: Slot[]): void {
  const heap = kind === "heap";
  const top = Math.min(...regions.flatMap((r) => r.top.map((p) => p[1])));
  const [left, right] = [Math.min(...regions.map((r) => r.top[0][0])), Math.max(...regions.map((r) => r.top[r.top.length - 1][0]))];
  const end = Math.max(...regions.flatMap((r) => r.bottom.map((p) => p[1])));
  const drifts = rng() * 6;
  for (let layer = 0; layer < layers; layer++) {
    let y = top + layer * 5 * l.s;
    let row = 0;
    while (y < end) {
      const d = heap ? 0.22 + (0.78 * (y - top)) / Math.max(1, end - top) : 0.02;
      const half = halfAt(l.s, d);
      const step = half * (heap ? 0.92 : 0.95);
      for (let x = left + ((row + layer * 0.5) % 1) * step + rng() * step * 0.4; x < right; x += step) {
        const [px, py] = [x + between(rng, -0.3, 0.3) * half, y + between(rng, -0.25, 0.25) * half];
        const lid = Math.min(...regions.map((r) => (lineAt(r.bottom, px) > py ? lineAt(r.top, px) : Infinity)));
        if (py < lid || !free(l, px, py, half * (heap ? 0.8 : 0.42))) continue;
        // Along the letters the wind has left more in some places than in others, and most near the heap.
        const share = (px - left) / Math.max(1, right - left);
        if (!heap && rng() > (0.3 + 0.7 * share) * (0.62 + 0.6 * Math.sin(share * 21 + drifts) * Math.sin(share * 9 + drifts * 2)) + 0.28 * (1 - layer)) continue;
        const slope = heap ? clamp((lineAt(regions[0].top, px + 20) - lineAt(regions[0].top, px - 20)) / 40 || 0, -1, 1) : 0;
        const tilt = heap ? between(rng, 0.25, 1.12) : between(rng, 0.7, 1.25);
        out.push({
          kind, x: px, y: py, d, key: d + layer * 0.055 + rng() * 0.03, layer,
          q: lying(tilt, slope * 0.6 + between(rng, -0.55, 0.55), rng() * Math.PI * 2, rng() < 0.24),
          over: [], under: [], sun: heap ? clamp(1.15 - (py - lid) / (2.6 * half), 0.12, 1) : 0.55,
        });
      }
      y += half * (heap ? 0.6 : 0.42);
      row += 0.5;
    }
  }
}

/** A leaf that lies on the letters between x0 and x1. */
function onLetters(l: Scene, tops: Float32Array | null, x: number, half: number, drop: number): number {
  const level = ledgeLevel(tops, l.ink, x - half * 0.5, x + half * 0.5, 0.2);
  return (level ?? l.ink.top + 0.3 * l.ink.height) - half * drop;
}

export function slotsOf(l: Scene, tops: Float32Array | null, seed: number): Slot[] {
  const rng = createRng(seed);
  const out: Slot[] = [];
  fill(l, l.heap, "heap", 3, rng, out);
  fill(l, [l.drift], "drift", 2, rng, out);
  const { ink, s } = l;
  const half = halfAt(s, 0.05);
  // One sits on the last letter, one has caught on the tallest letter in the middle.
  let tall = 0.5;
  for (let at = 0.4, best = Infinity; at < 0.64; at += 0.01) {
    const y = onLetters(l, tops, ink.left + at * ink.width, half * 0.3, 0);
    if (y < best - 1) [best, tall] = [y, at];
  }
  for (const [at, drop, tilt] of [[0.972, 0.42, 0.55], [tall, 0.4, 0.45]] as const) {
    const x = ink.left + at * ink.width;
    out.push({ kind: "perch", x, y: onLetters(l, tops, x, half, drop), d: 0.05, key: 0.5, layer: 2, q: lying(tilt, between(rng, -0.5, 0.5), between(rng, -0.7, 0.7), false), over: [], under: [], sun: 1 });
  }
  // The hat: a loose double row along the tops of the letters.
  for (let row = 0; row < 2; row++) {
    const step = half * (row ? 1.15 : 0.85);
    for (let x = ink.left + between(rng, 0, step); x < ink.left + ink.width; x += step * between(rng, 0.8, 1.2)) {
      const y = onLetters(l, tops, x, half, 0.42 + row * 0.4 + between(rng, -0.08, 0.08));
      out.push({ kind: "hat", x, y, d: 0.04 + row * 0.02, key: 0.45 - row * 0.05 + rng() * 0.03, layer: 0, q: lying(between(rng, 0.75, 1.15), between(rng, -0.5, 0.5), rng() * Math.PI * 2, rng() < 0.25), over: [], under: [], sun: 0.8 });
    }
  }
  out.sort((a, b) => a.key - b.key);
  for (let i = 0; i < out.length; i++) {
    const a = out[i];
    for (let j = i + 1; j < out.length; j++) {
      const b = out[j];
      const r = halfAt(s, (a.d + b.d) / 2);
      if (((a.x - b.x) / (0.78 * r)) ** 2 + ((a.y - b.y) / (0.56 * r)) ** 2 < 1) a.over.push(j);
    }
  }
  for (const a of out) {
    if (a.kind !== "heap") continue;
    const r = halfAt(s, a.d);
    out.forEach((b, j) => {
      if (b.kind === "heap" && b.y - a.y > 0.45 * r && b.y - a.y < 1.5 * r && Math.abs(b.x - a.x) < 0.9 * r) a.under.push(j);
    });
  }
  return out;
}
