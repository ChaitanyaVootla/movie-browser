/** What the storm rolls past: a tumbleweed, or a wheel off a wreck. Their wire (3D pieces of twig, tyre, spokes) and how they roll and bounce. Pure. */
import { between, clamp, stepSpring, type Spring } from "../kit";

/** Floats per piece of wire: ax, ay, az, bx | by, bz, half width, tone (0..1 straw, 2 rubber, 3 bare metal). In radii. */
export const WIRE = 8;

type V3 = [number, number, number];
const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const norm = (a: V3): V3 => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const some = (rng: () => number): V3 => norm([between(rng, -1, 1), between(rng, -1, 1), between(rng, -1, 1)]);

/**
 * Dry thistle: stiff stems leave the broken root in curves, run along the shell, and carry twigs and thorny spurs, denser
 * and denser outwards. No loops: a twig never turns back on itself.
 */
export function weedWire(rng: () => number): Float32Array {
  const out: number[] = [];
  const lay = (a: V3, b: V3, w: number, tone: number) => out.push(...a, ...b, w, clamp(tone, 0, 1));
  const root: V3 = [0.12, -0.3, 0.05];
  const lumps = Array.from({ length: 7 }, () => ({ at: some(rng), k: between(rng, -0.16, 0.12) }));
  /** The shell is a dented ball. */
  const shell = (d: V3) => lumps.reduce((r, l) => r + l.k * Math.max(0, d[0] * l.at[0] + d[1] * l.at[1] + d[2] * l.at[2]) ** 3, 0.9);
  const twig = (from: V3, dir: V3, len: number, steps: number, w: number, tone: number, depth: number) => {
    let [p, d] = [from, dir];
    const bow = some(rng);
    for (let i = 0; i < steps; i++) {
      d = norm(add(add(d, bow, 0.13), some(rng), 0.24));
      const r = norm(p);
      const out = d[0] * r[0] + d[1] * r[1] + d[2] * r[2];
      // At the shell it turns along it, but its tip may stick out.
      if (i < steps - 1 && out > 0 && Math.hypot(...p) > 0.88 * shell(r)) d = norm(add(d, r, -0.75 * out));
      const q = add(p, d, (len / steps) * between(rng, 0.75, 1.25));
      lay(p, q, w * (1 - (0.6 * i) / steps), tone + between(rng, -0.08, 0.08));
      // Thorny spurs, straight and short, leaning the way the twig grows.
      for (let k = 0; k < 2; k++) if (rng() < 0.7) lay(q, add(q, norm(add(add(d, some(rng), 0.9), norm(q), 0.4)), between(rng, 0.05, 0.13)), w * 0.5, tone + between(rng, 0, 0.3));
      if (depth > 0 && rng() < 0.6) twig(q, norm(add(d, some(rng), 0.8)), len * between(rng, 0.3, 0.5), 2, w * 0.6, tone + between(rng, -0.12, 0.28), depth - 1);
      p = q;
    }
  };
  for (let i = 0; i < 26; i++) {
    const to = some(rng);
    const side = norm(cross(to, some(rng)));
    let p = root;
    const tone = between(rng, 0.2, 0.7);
    for (let k = 1; k <= 5; k++) {
      const f = k / 5;
      const at = norm(add(to, side, (1 - f) * 0.7));
      const q = add([root[0] * (1 - f), root[1] * (1 - f), root[2] * (1 - f)], at, shell(at) * f * 0.94);
      lay(p, q, 0.021 * (1 - 0.55 * f), tone);
      if (k > 1) for (let j = 0; j < 3; j++) twig(q, norm(add(add(norm(cross(at, some(rng))), at, 0.3), norm(add(q, p, -1)), 0.5)), between(rng, 0.3, 0.55), 4, 0.0095, tone + between(rng, -0.1, 0.3), 1);
      p = q;
    }
  }
  return Float32Array.from(out);
}

/** A motorbike's front wheel: a knobbled tyre, rim, laced spokes (one lot missing), hub, brake disc. */
export function wheelWire(rng: () => number): Float32Array {
  const out: number[] = [];
  const lay = (a: V3, b: V3, w: number, tone: number) => out.push(...a, ...b, w, tone);
  const ring = (r: number, z: number, n: number, w: number, tone: number, wobble = 0) => {
    const at = (i: number): V3 => {
      const a = (i / n) * Math.PI * 2;
      const k = r + wobble * Math.sin(a * 2 + 1);
      return [k * Math.cos(a), k * Math.sin(a), z];
    };
    for (let i = 0; i < n; i++) lay(at(i), at(i + 1), w, tone);
  };
  ring(0.1, -0.08, 12, 0.05, 3);
  for (let i = 0; i < 30; i++) {
    if (i > 11 && i < 16) continue;
    const a = (i / 30) * Math.PI * 2;
    const b = a + (i % 2 ? 0.42 : -0.42);
    lay([0.12 * Math.cos(b), 0.12 * Math.sin(b), i % 4 < 2 ? 0.08 : -0.08], [0.78 * Math.cos(a), 0.78 * Math.sin(a), 0], 0.009, 3);
  }
  ring(0.79, 0, 44, 0.034, 3, 0.012);
  ring(0.3, 0.09, 24, 0.03, 3);
  ring(0.1, 0.09, 12, 0.045, 3);
  ring(0.91, 0, 44, 0.085, 2);
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const z = i % 2 ? 0.05 : -0.05;
    lay([0.965 * c, 0.965 * s, z], [1.02 * c, 1.02 * s, z * 1.3], 0.034 * between(rng, 0.8, 1.1), 2);
  }
  return Float32Array.from(out);
}

export type Body = "weed" | "wheel";
/** How each takes the wind (1/s), falls (px/s2 for a body 26 px in radius), and gives back a fall. */
const NATURE = {
  weed: { catch: 1.15, share: 0.82, fall: 760, bounce: 0.56, pop: 1.5 },
  wheel: { catch: 0.35, share: 0.66, fall: 1500, bounce: 0.38, pop: 0.7 },
} as const;

export interface Roll {
  body: Body;
  /** Hero px; depth 0 = where the sand begins, 1 = the lower edge of the picture, more = nearer than that. */
  x: number;
  depth: number;
  /** Height of its underside over the sand, px at full size. */
  h: number;
  vx: number;
  vh: number;
  /** Radius at depth 1, px. */
  r: number;
  drift: number;
  roll: number;
  spin: number;
  yaw: Spring;
  pitch: Spring;
  squash: Spring;
  lump: number;
}
export function setRolling(body: Body, x: number, r: number, depth: number, drift: number, rng: () => number): Roll {
  return {
    body, x, depth, r, drift,
    h: body === "weed" ? r * between(rng, 0.6, 2) : 0,
    vx: -between(rng, 300, 380), vh: 0, roll: rng() * 6, spin: 0,
    yaw: { x: between(rng, -0.5, 0.5), v: 0 }, pitch: { x: between(rng, -0.3, 0.3), v: 0 }, squash: { x: 0, v: 0 }, lump: rng() * 6,
  };
}
/** Its size on screen for its depth. */
export const nearness = (depth: number): number => 0.42 + 0.58 * depth;

/** One step. Returns how hard it hit the sand (0 = it did not). */
export function stepRoll(b: Roll, gust: number, dt: number, rng: () => number): number {
  const n = NATURE[b.body];
  const s = nearness(b.depth);
  const g = (n.fall * b.r) / 26;
  let hit = 0;
  let left = Math.min(dt, 0.06);
  while (left > 0) {
    const step = Math.min(left, 1 / 120);
    left -= step;
    const wind = -(200 + 520 * gust) * n.share;
    b.vx += (wind - b.vx) * n.catch * (b.h > 1 ? 1 : 0.6) * step;
    b.vh -= g * step;
    b.h += b.vh * step;
    if (b.h <= 0) {
      b.h = 0;
      if (b.vh < -b.r * 2.2) {
        hit = Math.max(hit, clamp(-b.vh / (b.r * 14), 0.2, 1));
        b.squash.v += clamp(-b.vh / b.r, 0, 9) * (b.body === "weed" ? 0.55 : 0.05);
        b.vh *= -n.bounce * between(rng, 0.75, 1.15);
        b.vx *= 0.9;
        b.yaw.v += between(rng, -2.4, 2.4) * (b.body === "weed" ? 1 : 0.35);
        b.pitch.v += between(rng, -1.6, 1.6) * (b.body === "weed" ? 1 : 0.3);
      } else {
        // Rolling: it is not round, and the ground is not flat.
        b.vh = 0;
        if (rng() < n.pop * (0.25 + gust) * step * 2) b.vh = b.r * between(rng, 4.2, 9.5) * (b.body === "weed" ? 1 : 0.62);
      }
      b.spin += (-b.vx / b.r - b.spin) * Math.min(1, step * 26);
    }
    b.roll += b.spin * step;
    b.x += b.vx * s * step;
    b.depth += b.drift * (0.55 + 0.9 * b.depth) * step;
  }
  const limit = b.body === "weed" ? 1.2 : 0.55;
  stepSpring(b.yaw, 0.35 * Math.sin(b.roll * 0.11 + b.lump), dt, 0.45, 0.3);
  stepSpring(b.pitch, 0, dt, 0.6, 0.3);
  b.yaw.x = clamp(b.yaw.x, -limit, limit);
  b.pitch.x = clamp(b.pitch.x, -limit, limit);
  stepSpring(b.squash, 0, dt, 5.5, 0.4);
  b.squash.x = clamp(b.squash.x, -0.12, 0.26);
  return hit;
}
/** Middle of the body over the sand, px at full size: it rides on its lumps. */
export const ride = (b: Roll): number => b.h + b.r * (1 - 0.5 * Math.max(0, b.squash.x) - (b.body === "weed" ? 0.07 * (0.5 + 0.5 * Math.sin(b.roll * 2 + b.lump)) : 0));
