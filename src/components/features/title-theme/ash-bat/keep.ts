/** Keeps a moving bat off the two people of the picture. Pure. */
import { clamp, lerp, smoothstep, type Circle, type Rect, type Shape } from "../kit";
import { FEW_SPOTS, outline, type Camera } from "./layout";
import { pose, type Six } from "./motion";

type View = readonly [number, number, number, number];
export interface Keep {
  /** Beside the title: how far right it is free, per px of height. */
  edge: Float32Array | null;
  /** Their faces hang over the title: the bat has to pass under them. */
  under: readonly Circle[] | null;
  /** Lying there the bat is this much too near already: allowed, but only there. */
  slack: number;
  rest: Six;
}

/** The part of the title that has a face above it, 0..1. */
export function faced(ink: Rect, faces: readonly Circle[]): number {
  let n = 0;
  for (let i = 0; i < 50; i++) if (faces.some((f) => Math.abs(ink.left + (ink.width * (i + 0.5)) / 50 - f.x) < f.r && f.y < ink.top)) n++;
  return n / 50;
}

/** Per row the first x that belongs to someone, a little early and without steps. */
export function edgeOf(men: readonly Shape[], size: { width: number; height: number }, view: View, height: number, none: number): Float32Array {
  const rows = Math.max(1, Math.ceil(height));
  const raw = new Float32Array(rows).fill(none);
  for (const m of men) {
    m.forEach((a, i) => {
      const b = m[(i + 1) % m.length];
      const at = (p: readonly [number, number]) => [view[0] + (p[0] / size.width) * view[2], view[1] + (p[1] / size.height) * view[3]] as const;
      const [p, q] = [at(a), at(b)].sort((s, t) => s[1] - t[1]);
      for (let y = Math.max(0, Math.ceil(p[1])); y <= Math.min(rows - 1, q[1]); y++) raw[y] = Math.min(raw[y], lerp(p[0], q[0], (y - p[1]) / Math.max(0.001, q[1] - p[1])));
    });
  }
  const [near, soft] = [12, 14];
  const least = raw.map((_, y) => Math.min(...raw.subarray(Math.max(0, y - near), y + near + 1)));
  return least.map((_, y) => {
    const part = least.subarray(Math.max(0, y - soft), y + soft + 1);
    return part.reduce((a, b) => a + b, 0) / part.length;
  });
}

/** How much too far it is, and how large things are there. */
function over(k: Keep, c: Camera, s: Six, length: number): { by: number; scale: number } {
  let [by, scale] = [-Infinity, 1];
  const spots = outline(c, pose(s), length, FEW_SPOTS);
  // The scale of a spot from its thickness is not exact at the ends: from its depth instead.
  const depth = (i: number) => c.f / Math.max(1, c.f - (s[2] + (Math.cos(s[4]) * Math.sin(s[3]) * length * FEW_SPOTS[i])));
  spots.forEach((o, i) => {
    let d = -Infinity;
    if (k.edge) {
      const e = k.edge;
      const free = (y: number) => e[Math.round(clamp(y, 0, e.length - 1))];
      d = o.x + o.r * 0.7 - Math.min(free(o.y - o.r), free(o.y), free(o.y + o.r));
    }
    for (const f of k.under ?? []) {
      const [dx, r] = [Math.abs(o.x - f.x), f.r + o.r];
      if (dx < r) d = Math.max(d, f.y + Math.sqrt(r * r - dx * dx) - o.y);
    }
    if (d > by) [by, scale] = [d, depth(i)];
  });
  return { by, scale };
}

const SOFT = 12;
export function keepFor(c: Camera, rest: Six, length: number, k: Pick<Keep, "edge" | "under">): Keep {
  const all = { ...k, rest, slack: 0 };
  return { ...all, slack: Math.max(0, over(all, c, rest, length).by + SOFT) };
}
/** 1 = it lies as it lies at rest, 0 = clearly turned away from that. */
const lying = (k: Keep, s: Six): number => smoothstep(0.2, 0, Math.abs(s[3] - k.rest[3]) + Math.abs(s[4] - k.rest[4]));

/** The same pose, moved left or down as far as it takes. `much` 0..1 = how strictly. */
export function keepOff(k: Keep, c: Camera, s: Six, length: number, much = 1): Six {
  let out = s;
  for (let i = 0; i < 2 && much > 0; i++) {
    const { by, scale } = over(k, c, out, length);
    const d = by + SOFT - k.slack * lying(k, s);
    if (d <= 0) break;
    // Begins softly, so that nobody sees it begin.
    const move = ((d * d) / (d + SOFT)) * (much / scale);
    out = k.edge ? [out[0] - move, out[1], out[2], out[3], out[4], out[5]] : [out[0], out[1] + move, out[2], out[3], out[4], out[5]];
  }
  return out;
}
/** At the start of a stroke the bat may be where a hand has pulled it. */
export const strictAt = (k: Keep, from: Six, t: number): number => Math.max(lying(k, from), smoothstep(0, 0.24, t));
