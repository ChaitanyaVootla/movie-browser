/** What lives on the plain: birds that go up when the sun breaks free, and a herd that walks past it. Pure. */
import { createRng, smoothstep } from "../kit";
import type { SunriseScene } from "./layout";

/** Numbers per bird for the shader: x, y, span, flap (radians), heading (radians), lit 0..1, fold 0..1, alpha. */
export const BIRD = 8;
export const BIRDS = 54;
const FLIGHT_S = 7.5;

interface Bird {
  x: number;
  y: number;
  wait: number;
  vx: number;
  climb: number;
  rise: number;
  span: number;
  near: number;
  beat: number;
  phase: number;
  sway: number;
}

export interface Flock {
  birds: Bird[];
  /** Seconds since it went up. */
  t: number;
  dir: number;
}

/** `few`: only one tree's worth, startled. `dir` = -1 over the title, 1 away to the right. */
export function newFlock(s: SunriseScene, seed: number, dir: number, few = false): Flock {
  const rng = createRng(seed);
  const H = s.pic.height;
  const birds: Bird[] = [];
  // Uneven clumps, as they sat in their trees.
  const trees = few ? [{ x: s.sunX + H * 0.36, y: s.horizon + H * 0.05, n: 7, late: 0 }] : Array.from({ length: 9 }, (_, i) => ({ x: s.sunX - dir * H * (0.1 + 0.1 * i + rng() * 0.12) + H * (rng() - 0.5) * 0.25, y: s.horizon + H * (0.012 + 0.12 * rng() ** 2), n: 0, late: 0.08 * i + rng() * 0.25 }));
  const total = few ? 7 : BIRDS;
  for (let i = 0; i < total; i++) {
    const tree = few ? trees[0] : trees[Math.floor(rng() ** 1.4 * trees.length)];
    const near = !few && rng() > 0.86 ? 1 + rng() : rng() * 0.35;
    birds.push({
      x: tree.x + (rng() - 0.5) * H * 0.09,
      y: tree.y + (rng() - 0.5) * H * 0.012,
      wait: tree.late + rng() ** 2 * 0.7,
      vx: dir * H * (0.16 + 0.2 * rng() + near * 0.1),
      climb: H * (0.16 + 0.26 * rng()),
      rise: H * (0.012 + 0.035 * rng()),
      span: H * (0.021 + 0.013 * rng()),
      near,
      beat: 3.1 + rng() * 1.9,
      phase: rng() * 6.28,
      sway: rng() * 6.28,
    });
  }
  return { birds, t: 0, dir };
}

export const flying = (f: Flock | null): boolean => !!f && f.t < FLIGHT_S;

/** Writes the flock at its time; returns how many are in the air. */
export function writeBirds(f: Flock, out: Float32Array): number {
  let n = 0;
  // The last ones get small in the distance: a see-through bird is a ghost.
  const away = 1 - 0.97 * smoothstep(FLIGHT_S - 2.6, FLIGHT_S, f.t);
  for (const b of f.birds) {
    const t = f.t - b.wait;
    if (t <= 0 || n >= BIRDS) continue;
    const up = 1 - Math.exp(-t / 1.15);
    const go = 1 - Math.exp(-t / 0.7);
    const x = b.x + b.vx * (t - 0.7 * go) + Math.sin(t * 1.1 + b.sway) * b.climb * 0.06;
    const y = b.y - b.climb * up - b.rise * t + Math.sin(t * 1.7 + b.sway) * b.climb * 0.035;
    const vy = -(b.climb / 1.15) * (1 - up) - b.rise + Math.cos(t * 1.7 + b.sway) * b.climb * 0.06;
    // Hard work at first, later they rest on the air now and then.
    const work = Math.max(1 - smoothstep(0.8, 2, t), smoothstep(-0.25, 0.35, Math.sin(t * 1.3 + b.sway * 2)));
    const beat = Math.sin(t * b.beat * 6.283 * (1 + 0.35 * (1 - up)) + b.phase);
    out.set([x, y, b.span * (0.75 + 0.25 * up) * (1 + b.near * 0.22 * t) * away, 0.16 + (beat * 0.78 + 0.1) * work, Math.atan2(vy * 0.75, b.vx), Math.max(0, 1 - t / 0.5) * 0.7, 0.5 - 0.5 * beat * work, smoothstep(0, 0.12, t)], n * BIRD);
    n++;
  }
  return n;
}

/** Numbers per animal: x of its middle, height, walk (strides), kind, how much of it stands over the horizon. */
export const BEAST = 5;
export const BEASTS = 6;
interface Beast {
  /** How far behind the first, in radii. */
  behind: number;
  size: number;
  kind: number;
  phase: number;
}
const GIRAFFES: readonly Beast[] = [
  { behind: 0, size: 0.62, kind: 0, phase: 0 },
  { behind: 0.5, size: 0.7, kind: 0, phase: 0.37 },
  { behind: 0.86, size: 0.42, kind: 0, phase: 0.7 },
  { behind: 1.3, size: 0.66, kind: 0, phase: 0.15 },
];
const ELEPHANTS: readonly Beast[] = [
  { behind: 0, size: 0.74, kind: 1, phase: 0.1 },
  { behind: 0.6, size: 0.38, kind: 1, phase: 0.55 },
  { behind: 1.12, size: 0.8, kind: 1, phase: 0.8 },
  { behind: 1.7, size: 0.66, kind: 1, phase: 0.33 },
];
/** Radii per second. */
const PACE = 0.13;
/** Strides per radius, over the animal's own size: the hooves must not slide. */
const STRIDES = 2.6;

/** The herd after walking `way` seconds: it comes out from behind the father. `seen` = 0..1, over the crest of the plain. */
export function writeHerd(s: SunriseScene, way: number, elephants: boolean, seen: number, out: Float32Array): number {
  const herd = elephants ? ELEPHANTS : GIRAFFES;
  if (seen < 0.01) return 0;
  herd.forEach((b, i) => {
    const gone = way * PACE;
    const x = s.sunX + (gone - b.behind - 0.8) * s.radius;
    out.set([x, b.size * s.radius, (gone * STRIDES) / b.size + b.phase, b.kind, smoothstep(0, 1, seen)], i * BEAST);
  });
  return herd.length;
}
