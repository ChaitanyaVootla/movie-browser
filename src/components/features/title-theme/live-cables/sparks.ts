/** Bits of burning copper: thrown out, they fall, bounce on the letters and the wet ground, and die. */
import { between, type Rng } from "../kit";
import { stroke, type Strokes } from "./bolt";

export interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  /** Half its thickness (px); a drop of molten copper is a fat one. */
  r: number;
  hits: number;
}
export const MOST_SPARKS = 170;
const GRAVITY = 980;

export function spit(out: Spark[], rng: Rng, x: number, y: number, vx: number, vy: number, spread: number, many: number, small = 1): void {
  for (let i = 0; i < many && out.length < MOST_SPARKS; i++) {
    const a = rng() * Math.PI * 2;
    const v = spread * Math.sqrt(rng());
    const fat = rng() < 0.16;
    out.push({ x, y, vx: vx * between(rng, 0.3, 1.2) + Math.cos(a) * v, vy: vy * between(rng, 0.3, 1.2) + Math.sin(a) * v, age: 0, life: between(rng, 0.35, 1.15) * (fat ? 1.5 : 1), r: (fat ? between(rng, 1.1, 1.6) : between(rng, 0.5, 0.85)) * small, hits: 0 });
  }
}

/** `ground(x, y)`: the height of what lies under a point. */
export function stepSparks(list: Spark[], dt: number, ground: (x: number, y: number) => number, rng: Rng): void {
  const born: Spark[] = [];
  for (const s of list) {
    s.age += dt;
    s.vy += GRAVITY * dt;
    const drag = Math.exp(-dt * (s.r > 1 ? 0.35 : 1.1));
    s.vx *= drag;
    s.vy *= drag;
    const was = s.y;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    const floor = ground(s.x, was);
    if (s.vy > 0 && s.y > floor && was <= floor + 3) {
      s.y = floor - 0.5;
      s.hits++;
      const hard = s.vy;
      s.vy *= -between(rng, 0.24, 0.46);
      s.vx = s.vx * 0.62 + between(rng, -26, 26);
      s.age += 0.09;
      if (hard > 170 && s.r > 0.7 && s.hits < 3) for (let i = 0; i < 2; i++) born.push({ x: s.x, y: s.y, vx: s.vx + between(rng, -90, 90), vy: -between(rng, 40, 150), age: 0, life: between(rng, 0.16, 0.4), r: 0.5, hits: 2 });
    }
  }
  let k = 0;
  for (const s of list) if (s.age < s.life && s.hits < 6) list[k++] = s;
  list.length = k;
  for (const b of born) if (list.length < MOST_SPARKS) list.push(b);
}

export function writeSparks(out: Strokes, list: readonly Spark[], glow: number): void {
  for (const s of list) {
    const t = s.age / s.life;
    const heat = Math.max(0, 1 - t) ** 0.7;
    const trail = 0.02 * (s.r > 1 ? 0.7 : 1);
    stroke(out, s.x - s.vx * trail, s.y - s.vy * trail, s.x, s.y, s.r * (1 - 0.35 * t), (s.r > 1 ? 9 : 4) * glow, heat, Math.min(1, (1 - t) * 2.4));
  }
}
