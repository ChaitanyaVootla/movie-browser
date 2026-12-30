/** What the gust takes down the street: newspaper, leaves, a few small feathers; and the one great feather that stays behind. Pure. */
import { between, clamp } from "../kit";

export const SCRAP_FLOATS = 12;
export const SCRAPS = 40;
export interface Scrap {
  /** 0 = newspaper, 1 = leaf, 2 = small feather, 3 = the great one. */
  kind: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  /** Turned about the three axes, and how fast. */
  a: [number, number, number];
  w: [number, number, number];
  seed: number;
  age: number;
  life: number;
}
export interface Air {
  /** Where the gust comes from (layer px) and its strength, px/s at the source. */
  x: number;
  y: number;
  gust: number;
  /** Lowest line on which things come to lie. */
  floor: number;
  reach: number;
}

/** Lets `n` scraps go where the case is. */
export function letGo(list: Scrap[], n: number, air: Air, scale: number, rng: () => number, kinds: readonly number[]): void {
  for (let i = 0; i < n && list.length < SCRAPS; i++) {
    const kind = kinds[Math.floor(rng() * kinds.length)];
    const way = between(rng, 0.12, 0.88) * Math.PI;
    const fast = between(rng, 0.5, 1) * air.gust;
    const size = kind === 0 ? between(rng, 17, 34) : kind === 1 ? between(rng, 5, 10) : between(rng, 12, 22);
    list.push({
      kind, x: air.x + Math.cos(way) * between(rng, 10, 90) * scale, y: air.y - between(rng, 0, 30) * scale, vx: Math.cos(way) * fast * 1.25, vy: -Math.sin(way) * fast * 0.8,
      size: size * scale, a: [rng() * 6, rng() * 6, rng() * 6], w: [between(rng, -9, 9), between(rng, -7, 7), between(rng, -4, 4)], seed: rng(), age: 0, life: between(rng, 2.6, 5),
    });
  }
}
/** The great feather: it comes down slowly from high up, to and fro. */
export function dropFeather(list: Scrap[], x: number, y: number, scale: number): void {
  if (list.length >= SCRAPS) list.shift();
  list.push({ kind: 3, x, y, vx: 0, vy: 10, size: 74 * scale, a: [0, 0, 0], w: [0, 0, 0], seed: 0.4, age: 0, life: 11 });
}

export function stepScraps(list: Scrap[], air: Air, scale: number, dt: number): void {
  for (const s of list) {
    s.age += dt;
    if (s.kind === 3) {
      // A falling feather swings: fast through the middle, still at the ends, and rises a little there.
      const lying = s.y >= air.floor;
      if (!lying) {
        const p = s.age * 1.75;
        s.vx = Math.cos(p) * 74 * scale;
        s.vy = (30 + 36 * Math.abs(Math.cos(p)) ** 2) * scale;
        s.a[2] = Math.sin(p - 0.5) * 0.62;
        s.a[0] = 0.4 + 0.3 * Math.sin(p * 0.7);
        s.x += s.vx * dt;
        s.y = Math.min(air.floor, s.y + s.vy * dt);
      } else s.a = [s.a[0] + (1.05 - s.a[0]) * Math.min(1, dt * 4), 0, s.a[2] + (0.12 - s.a[2]) * Math.min(1, dt * 4)];
      continue;
    }
    const d = Math.hypot(s.x - air.x, (s.y - air.y) * 1.2) / air.reach;
    const push = air.gust / (1 + d * d * 2.5);
    // Paper has hardly any weight: the air takes it along at once, and it sinks slowly.
    const drag = s.kind === 0 ? 1.5 : s.kind === 1 ? 1.1 : 2;
    const wx = Math.sign(s.x - air.x || 1) * push * 0.8 + Math.sin(s.age * 2.3 + s.seed * 20) * 40 * scale;
    const wy = -push * 0.35 + (s.kind === 1 ? 95 : 62) * scale + Math.sin(s.age * 3.1 + s.seed * 9) * 46 * scale;
    const k = 1 - Math.exp(-dt * drag);
    s.vx += (wx - s.vx) * k;
    s.vy += (wy - s.vy) * k;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    const spin = clamp(Math.hypot(s.vx, s.vy) / (150 * scale), 0.1, 1.6);
    for (const i of [0, 1, 2] as const) s.a[i] += s.w[i] * spin * dt;
    if (s.y > air.floor && s.vy > 0) {
      s.y = air.floor;
      s.vy *= -0.15;
      s.vx *= Math.exp(-dt * 6);
      s.w[0] *= Math.exp(-dt * 5);
      s.w[1] *= Math.exp(-dt * 5);
    }
  }
  for (let i = list.length - 1; i >= 0; i--) if (list[i].age > list[i].life) list.splice(i, 1);
}

/** Rows for the shader: x, y, size, kind; three angles, seed; seen, age, 2 spare. */
export function layScraps(list: readonly Scrap[], out: Float32Array): number {
  list.forEach((s, i) => {
    const o = i * SCRAP_FLOATS;
    out.set([s.x, s.y, s.size, s.kind, ...s.a, s.seed, clamp(s.age * 7, 0, 1) * clamp((s.life - s.age) * 1.4, 0, 1), s.age, 0, 0], o);
  });
  return list.length;
}
