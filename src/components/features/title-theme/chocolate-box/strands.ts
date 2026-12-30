/** What hangs between two halves, and what falls off them: threads that stretch, sag and snap, and crumbs. Pure. */
import { clamp, type Rng } from "../kit";
import { type Filling, STICKY } from "./sorts";
import { onBody, type Pose, type V3 } from "./solid";

const TINTS: Partial<Record<Filling, V3>> = { caramel: [0.48, 0.13, 0.014], cherry: [0.42, 0.012, 0.03], raspberry: [0.6, 0.015, 0.07], orange: [0.92, 0.36, 0.02] };

export interface Strand {
  /** Which chocolate. */
  of: number;
  /** Where it holds on, on either half; null once that end is loose. */
  a: V3 | null;
  b: V3 | null;
  thick: number;
  far: number;
  tint: V3;
  seed: number;
  /** The most it has been pulled out to. */
  most: number;
  /** Its middle, or the loose end's tip, and how fast that moves. */
  m: [number, number, number];
  v: [number, number, number];
  /** Of a snapped one: how long it still is, and since when. */
  left: number;
  t: number;
}

export function spin(of: number, filling: Filling, deep: number, high: number, rng: Rng, halves: readonly [Pose, Pose]): Strand[] {
  const s = STICKY[filling];
  if (!s) return [];
  return Array.from({ length: s.many }, (_, i) => {
    const r = Math.sqrt((i + 0.4) / s.many) * 0.62;
    const w = i * 2.4 + rng() * 0.8;
    const at: V3 = [0, high * 0.48 + Math.sin(w) * r * high * 0.42, Math.cos(w) * r * deep];
    const near = (k: number): V3 => [0, at[1] + (rng() - 0.5) * k, at[2] + (rng() - 0.5) * k];
    const [a, b] = [near(0.05), near(0.12)];
    const m = onBody(halves[0], a);
    return { of, a, b, thick: s.thick * (0.5 + 0.9 * rng() * (i < 2 ? 1.25 : 0.8)), far: s.far * (0.42 + 0.75 * rng()) * (i === 0 ? 1.15 : 1), tint: TINTS[filling] ?? [1, 1, 1], seed: rng(), most: 0, m: [...m], v: [0, 0, 0], left: 0, t: 0 };
  });
}

const dist = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** One step; returns whether anything still moves. Snapped threads leave two loose ends behind. */
export function stepStrands(list: Strand[], halves: readonly Pose[], dt: number, rng: Rng): boolean {
  let busy = false;
  for (let i = list.length - 1; i >= 0; i--) {
    const s = list[i];
    s.t += dt;
    const [h0, h1] = [halves[s.of * 2], halves[s.of * 2 + 1]];
    if (s.a && s.b) {
      const [a, b] = [onBody(h0, s.a), onBody(h1, s.b)];
      const l = dist(a, b);
      s.most = Math.max(s.most, l);
      if (l > s.far) {
        const mid: V3 = [...s.m];
        const share = 0.35 + 0.3 * rng();
        const kick = (p: V3): [number, number, number] => [(p[0] - mid[0]) * 3, (p[1] - mid[1]) * 3, (p[2] - mid[2]) * 3];
        list.splice(i, 1, { ...s, b: null, m: [...mid], v: kick(a), left: l * share, t: 0 }, { ...s, a: null, m: [...mid], v: kick(b), left: l * (1 - share), t: 0, seed: rng() });
        busy = true;
        continue;
      }
      // Once drawn out it does not get shorter again: it hangs.
      const sag = 0.012 + 0.46 * Math.sqrt(Math.max(0, s.most * s.most - l * l)) + 0.05 * l;
      const k = 260;
      const c = 2 * 0.28 * Math.sqrt(k);
      const want: V3 = [(a[0] + b[0]) / 2, Math.max(0.09, (a[1] + b[1]) / 2 - sag), (a[2] + b[2]) / 2];
      for (const j of [0, 1, 2] as const) {
        s.v[j] = (s.v[j] + (want[j] - s.m[j]) * k * dt) / (1 + c * dt);
        s.m[j] += s.v[j] * dt;
      }
      if (dist(want, s.m) + 0.05 * Math.hypot(...s.v) > 0.004) busy = true;
      continue;
    }
    // A loose end: draws itself in, and swings.
    const at = s.a ? onBody(h0, s.a) : onBody(h1, s.b ?? [0, 0, 0]);
    s.left = 0.035 + (s.left - 0.035) * Math.exp(-dt * 5.5);
    s.v[1] -= 9 * dt;
    const d: V3 = [s.m[0] - at[0], s.m[1] - at[1], s.m[2] - at[2]];
    const l = Math.hypot(...d) || 1e-4;
    for (const j of [0, 1, 2] as const) {
      s.v[j] = (s.v[j] + (d[j] / l) * (s.left - l) * 420 * dt) * Math.exp(-7 * dt);
      // Once drawn in it stays with what it hangs on.
      if (s.t < 1.6) s.m[j] += s.v[j] * dt;
      else s.m[j] = at[j] + (d[j] / l) * s.left;
    }
    if (s.t < 1.6) busy = true;
  }
  return busy;
}

/** Sixteen floats each: from, middle, to (each with its thickness), colour. */
export function writeStrands(list: readonly Strand[], halves: readonly Pose[], into: Float32Array, most: number): number {
  let n = 0;
  for (const s of list) {
    if (n >= most) break;
    const [h0, h1] = [halves[s.of * 2], halves[s.of * 2 + 1]];
    if (s.a && s.b) {
      const [a, b] = [onBody(h0, s.a), onBody(h1, s.b)];
      const l = dist(a, b);
      if (l < 0.03) continue;
      const out = clamp(Math.max(l, s.most * 0.8) / s.far, 0, 1);
      const root = s.thick * (1.25 - 0.25 * out);
      const middle = Math.max(0.0055, s.thick * 0.9 * (1 - out) ** 1.35);
      into.set([...a, root, ...s.m, middle, ...b, root * 1.1, ...s.tint, s.seed], n++ * 16);
    } else {
      const at = s.a ? onBody(h0, s.a) : onBody(h1, s.b ?? [0, 0, 0]);
      const mid: V3 = [(at[0] + s.m[0]) / 2, (at[1] + s.m[1]) / 2 - s.left * 0.06, (at[2] + s.m[2]) / 2];
      into.set([...at, s.thick * 1.15, ...mid, s.thick * 0.5, ...s.m, s.thick * 0.34, ...s.tint, s.seed], n++ * 16);
    }
  }
  return n;
}

export interface Crumb {
  at: [number, number, number];
  v: [number, number, number];
  turn: number;
  way: V3;
  size: number;
  tint: V3;
  t: number;
  seed: number;
}

export function crumble(at: V3, tint: V3, many: number, rng: Rng): Crumb[] {
  return Array.from({ length: many }, () => {
    const a = rng() * Math.PI * 2;
    const f = 0.5 + 1.7 * rng();
    return {
      at: [at[0] + (rng() - 0.5) * 0.12, at[1] + (rng() - 0.5) * 0.4, at[2] + (rng() - 0.5) * 0.4],
      v: [Math.cos(a) * f, 0.4 + 2.2 * rng(), Math.sin(a) * f],
      turn: rng() * 6, way: [rng() - 0.5, rng() - 0.5, rng() - 0.5], size: 0.012 + 0.034 * rng() ** 2, tint, t: 0, seed: rng(),
    };
  });
}

/** What they fall on at a place. */
export type Ground = (x: number, z: number) => number;
/** How long a crumb lies there before it is gone, seconds. */
const LASTS = 1.9;

export function stepCrumbs(list: Crumb[], dt: number, ground: Ground): void {
  for (let i = list.length - 1; i >= 0; i--) {
    const c = list[i];
    c.t += dt;
    if (c.t > LASTS) {
      list.splice(i, 1);
      continue;
    }
    c.v[1] -= 13 * dt;
    for (const j of [0, 1, 2] as const) c.at[j] += c.v[j] * dt;
    const floor = ground(c.at[0], c.at[2]) + c.size * 0.4;
    if (c.at[1] < floor && c.v[1] < 0) {
      c.at[1] = floor;
      c.v = [c.v[0] * 0.45, c.v[1] < -0.8 ? -c.v[1] * 0.28 : 0, c.v[2] * 0.45];
    }
    c.turn += dt * 3 * Math.hypot(...c.v);
  }
}

export function writeCrumbs(list: readonly Crumb[], into: Float32Array, most: number): number {
  const n = Math.min(most, list.length);
  for (let i = 0; i < n; i++) {
    const c = list[i];
    const k = clamp((LASTS - c.t) / 0.45, 0, 1);
    const s = Math.sin(c.turn);
    into.set([...c.at, c.size * k, c.way[0] * s * 2, c.way[1] * s * 2, c.way[2] * s * 2, Math.cos(c.turn) + 0.001, ...c.tint, c.seed], i * 12);
  }
  return n;
}
