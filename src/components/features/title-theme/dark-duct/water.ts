/** Drops (pure): they swell where water gathers, let go, fall and break. */
import { between, type Point, type Rng } from "../kit";

export interface Drop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  /** The size at which it lets go; 0 = already on its way. */
  goal: number;
  /** Where it breaks. */
  floor: number;
  /** Seconds left; splashes are short. */
  life: number;
  /** What it hangs from: moves with it. */
  from: (() => Point) | null;
  crumb: boolean;
}

export const MOST_DROPS = 80;
const GRAVITY = 1500;

export function gather(drops: Drop[], rng: Rng, from: () => Point, floor: number, size: number, quick = false): void {
  if (drops.length >= MOST_DROPS || drops.some((d) => d.goal && d.from === from)) return;
  const p = from();
  drops.push({ x: p.x, y: p.y, vx: 0, vy: 0, r: quick ? size * 0.7 : 0.4, goal: size * between(rng, 0.85, 1.15), floor, life: 12, from, crumb: false });
}

export function fling(drops: Drop[], rng: Rng, x: number, y: number, vx: number, vy: number, n: number, size: number, floor: number): void {
  for (let i = 0; i < n && drops.length < MOST_DROPS; i++)
    drops.push({ x: x + between(rng, -5, 5), y: y + between(rng, -5, 5), vx: vx * between(rng, 0.3, 1.1) + between(rng, -70, 70), vy: vy * between(rng, 0.3, 1.1) - between(rng, 0, 130), r: size * between(rng, 0.35, 0.95), goal: 0, floor, life: 1.6, from: null, crumb: false });
}

/** One step. Returns whether a drop is on its way. */
export function stepDrops(drops: Drop[], dt: number, rng: Rng, height: number): boolean {
  const born: Drop[] = [];
  for (const d of drops) {
    d.life -= dt;
    if (d.goal && d.from) {
      const p = d.from();
      [d.x, d.y] = [p.x, p.y + d.r * 0.55];
      d.r += dt * (0.5 + d.r * 0.55);
      if (d.r >= d.goal) {
        d.goal = 0;
        d.from = null;
        d.life = 3;
      }
      continue;
    }
    d.vy += GRAVITY * dt;
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    if (d.y > d.floor || d.y > height + 20) {
      d.life = 0;
      if (!d.crumb && d.r > 1 && d.floor < height)
        for (let i = 0; i < 6; i++) {
          const a = between(rng, -2.75, -0.4);
          const v = between(rng, 60, 210);
          born.push({ x: d.x, y: d.floor - 1, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: d.r * between(rng, 0.22, 0.45), goal: 0, floor: d.floor + between(rng, 0, 7), life: 0.5, from: null, crumb: true });
        }
    }
  }
  for (let i = drops.length - 1; i >= 0; i--) if (drops[i].life <= 0) drops.splice(i, 1);
  for (const b of born) if (drops.length < MOST_DROPS) drops.push(b);
  return drops.length > 0;
}
