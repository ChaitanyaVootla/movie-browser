/** Sparks of the flare, embers, burning drops, snow: small things that fly. Pure. */
import { between, type Rng } from "../kit";
import { DOT, MAX_DOTS } from "./overlay-stage";

export type SparkKind = "spit" | "ember" | "drop" | "flake";
export interface Spark {
  kind: SparkKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  r: number;
  seed: number;
  /** A drop ends here. */
  floor: number;
}

export function spark(rng: Rng, kind: SparkKind, x: number, y: number, vx: number, vy: number, more: Partial<Spark> = {}): Spark {
  const life = kind === "spit" ? between(rng, 0.12, 0.5) : kind === "ember" ? between(rng, 0.9, 3) : kind === "drop" ? 2 : 40;
  const r = kind === "spit" ? between(rng, 0.5, 0.95) : kind === "ember" ? between(rng, 0.6, 1.5) : kind === "drop" ? between(rng, 1.1, 1.9) : 1.1 + 3.4 * rng() ** 3;
  return { kind, x, y, vx, vy, age: 0, life, r, seed: rng() * 9, floor: Infinity, ...more };
}

/** Moves them all; drops that reach their floor go to `landed` and end. */
export function stepSparks(list: Spark[], dt: number, landed: (s: Spark) => void): void {
  let keep = 0;
  for (const s of list) {
    s.age += dt;
    if (s.kind === "spit") {
      s.vy += 520 * dt;
      s.vx *= 1 - 1.6 * dt;
    } else if (s.kind === "ember") {
      // They ride the hot air: up, sideways in curls, slower as they cool.
      const k = 1 - Math.exp(-2.2 * dt);
      s.vx += (30 * Math.sin(s.age * 2.7 + s.seed) + 26 * Math.sin(s.age * 6.1 + s.seed * 3) + 12 - s.vx) * k;
      s.vy += (-74 * (1 - s.age / s.life) - 6 + 22 * Math.sin(s.age * 4.3 + s.seed * 2) - s.vy) * k;
    } else if (s.kind === "drop") {
      s.vy += 760 * dt;
    } else {
      s.vx += (14 * Math.sin(s.age * 0.9 + s.seed) + 9 - s.vx) * Math.min(1, dt * 2);
    }
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (s.y >= s.floor) {
      landed(s);
      continue;
    }
    if (s.age < s.life) list[keep++] = s;
  }
  list.length = keep;
}

/** Writes them for the GPU. `lamp` = how bright the bat's light falls at a point, 0..1; `snow` fades the flakes. */
export function writeSparks(list: readonly Spark[], out: Float32Array, lamp: (x: number, y: number) => number, snow: number): number {
  let n = 0;
  for (const s of list) {
    if (n >= MAX_DOTS) break;
    const k = s.age / s.life;
    const at = n * DOT;
    const trail = s.kind === "spit" ? 0.02 : s.kind === "drop" ? 0.02 : s.kind === "ember" ? 0.03 : 0.012;
    let tint: readonly [number, number, number];
    if (s.kind === "spit") tint = [1.5 - 0.6 * k, 0.85 * (1 - k) ** 1.5, 0.75 * (1 - k) ** 1.5];
    else if (s.kind === "ember") {
      const g = Math.min(1, s.age * 9) * (1 - k) * (0.65 + 0.35 * Math.sin(s.age * 17 + s.seed * 7));
      tint = [1.5 * g, 0.62 * g * (1 - 0.55 * k), 0.14 * g];
    } else if (s.kind === "drop") tint = [1.4, 0.85, 0.35];
    else {
      const l = lamp(s.x, s.y);
      const g = snow * Math.min(1, s.age * 1.5) * (s.r > 2.9 ? 0.55 : 1);
      tint = [g * (0.3 + 1.7 * l), g * (0.34 + 1.05 * l), g * (0.42 + 0.5 * l)];
    }
    out.set([s.x, s.y, s.vx * trail, s.vy * trail, tint[0], tint[1], tint[2], s.r], at);
    n++;
  }
  return n;
}
