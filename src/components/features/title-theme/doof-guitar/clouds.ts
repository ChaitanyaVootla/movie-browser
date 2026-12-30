/** Low clouds of dust over the sand: two or three in a gust, and what a rolling thing kicks up where it touches the ground. Pure. */
import { between } from "../kit";
import type { Band } from "./sand";

export interface Cloud {
  /** Its middle, layer px. */
  x: number;
  /** Where it stands: 0 = the sand line, 1 = the lower edge of the still. */
  depth: number;
  /** Half its width and its height, px at size 1. */
  half: number;
  high: number;
  age: number;
  life: number;
  /** Share of the wind it travels with. */
  pace: number;
  seed: number;
  /** How thick, 0..1. */
  thick: number;
}
export interface Clouds {
  list: Cloud[];
  /** Seconds until the next ones of this gust. */
  due: number[];
  armed: boolean;
}
export const MOST_CLOUDS = 8;
/** Room for all of them, and for the light that falls on them. */
export const CLOUD_FLOATS = MOST_CLOUDS * 8 + 8;
export const createClouds = (): Clouds => ({ list: [], due: [], armed: true });

const add = (c: Clouds, one: Cloud): void => {
  if (c.list.length >= MOST_CLOUDS) c.list.splice(c.list.reduce((old, o, i, l) => (o.age / o.life > l[old].age / l[old].life ? i : old), 0), 1);
  // Far ones first: that is the order they are drawn in.
  const at = c.list.findIndex((o) => o.depth > one.depth);
  c.list.splice(at < 0 ? c.list.length : at, 0, one);
};

export interface Ground {
  /** Layer px between which the sand is seen. */
  from: number;
  to: number;
  size: number;
  /** A narrow sand (a phone): smaller clouds that stand farther back, above the page's fade. */
  narrow: boolean;
}

export function stepClouds(c: Clouds, gust: number, wind: number, g: Ground, dt: number, rng: () => number): void {
  if (gust < 0.3) c.armed = true;
  if (c.armed && gust > 0.42) {
    c.armed = false;
    const second = between(rng, 0.75, 1.15);
    c.due = [0, second, ...(rng() < 0.65 ? [second + between(rng, 0.8, 1.3)] : [])];
  }
  for (let i = 0; i < c.due.length; i++) c.due[i] -= dt;
  while (c.due.length > 0 && c.due[0] <= 0) {
    c.due.shift();
    if (gust < 0.3) continue;
    const half = between(rng, 95, 165);
    add(c, {
      x: g.to + between(rng, -0.12, 0.5) * half * g.size,
      depth: g.narrow ? between(rng, -0.14, -0.05) : between(rng, 0.1, 0.34),
      half,
      high: between(rng, 64, 90) * (g.narrow ? 1.08 : 1),
      age: 0,
      life: between(rng, 2.7, 3.8),
      pace: between(rng, 0.4, 0.5),
      seed: rng(),
      thick: between(rng, 0.82, 1),
    });
  }
  let kept = 0;
  for (const one of c.list) {
    one.age += dt;
    one.x -= one.pace * wind * dt;
    if (one.age < one.life && one.x + one.half * g.size > g.from) c.list[kept++] = one;
  }
  c.list.length = kept;
}

/** Whether one of them is thick enough for the eye to follow. */
export const hasBody = (c: Clouds): boolean => c.list.some((one) => one.age < one.life * 0.65);

/** Dust thrown up at x where something of radius r (px) comes down with `hit` 0..1. */
export function kick(c: Clouds, x: number, depth: number, r: number, size: number, hit: number, rng: () => number): void {
  add(c, { x: x + 0.9 * r, depth, half: ((1.35 + 0.5 * hit) * r) / size, high: ((1.15 + 0.45 * hit) * r) / size, age: 0.06, life: between(rng, 1.3, 1.7) + 0.5 * hit, pace: 0.24, seed: rng(), thick: 0.84 + 0.16 * hit });
}

/** For the shader: x, foot, half width, height | age (s), how far it has thinned out 0..1, seed, strength. Returns how many. */
export function writeClouds(c: Clouds, { ground, deep, size, left }: Pick<Band, "ground" | "deep" | "size" | "left">, out: Float32Array): number {
  for (let i = 0; i < c.list.length; i++) {
    const one = c.list[i];
    const u = one.age / one.life;
    const up = 1 - Math.exp(-one.age * 5);
    const o = i * 8;
    out[o] = one.x - left;
    out[o + 1] = ground + one.depth * deep;
    out[o + 2] = one.half * size * (0.6 + 0.4 * up + 0.3 * u);
    out[o + 3] = one.high * size * (0.35 + 0.65 * up);
    out[o + 4] = one.age;
    out[o + 5] = Math.max(0, (u - 0.42) / 0.58);
    out[o + 6] = one.seed;
    out[o + 7] = one.thick * Math.min(1, one.age * 6);
  }
  return c.list.length;
}
