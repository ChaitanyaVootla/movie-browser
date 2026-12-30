/** Coal soot that comes out of the tweed when the cap is thrown or caught. */
import { between } from "../kit";

export interface Mote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  age: number;
  life: number;
}
const MAX = 90;

/** Knocks `n` motes loose around (x, y) of a cap `w` wide, thrown off at (vx, vy). */
export function knock(out: Mote[], rng: () => number, x: number, y: number, w: number, n: number, vx: number, vy: number): void {
  for (let i = 0; i < n && out.length < MAX; i++) {
    out.push({
      x: x + between(rng, -0.42, 0.42) * w,
      y: y + between(rng, -0.12, 0.2) * w,
      vx: vx * rng() + between(rng, -34, 34),
      vy: vy * rng() + between(rng, -30, 24),
      r: between(rng, 0.5, 1.25) * (w > 110 ? 1.15 : 0.8),
      age: 0,
      life: between(rng, 0.9, 2.6),
    });
  }
}

export function stepSoot(motes: Mote[], dt: number): boolean {
  for (let i = motes.length - 1; i >= 0; i--) {
    const m = motes[i];
    m.age += dt;
    if (m.age >= m.life) {
      motes.splice(i, 1);
      continue;
    }
    // The air stops them almost at once; then they sink.
    m.vx += (Math.sin(m.age * 3 + m.r * 9) * 7 - m.vx) * Math.min(1, dt * 3);
    m.vy += (17 * m.r + 8 - m.vy) * Math.min(1, dt * 3);
    m.x += m.vx * dt;
    m.y += m.vy * dt;
  }
  return motes.length > 0;
}

export function paintSoot(ctx: CanvasRenderingContext2D, motes: readonly Mote[]): void {
  ctx.fillStyle = "rgb(150,158,142)";
  for (const m of motes) {
    ctx.globalAlpha = 0.62 * Math.min(1, m.age * 9) * (1 - m.age / m.life);
    ctx.fillRect(m.x - m.r, m.y - m.r, m.r * 2, m.r * (1.2 + (m.r % 0.5)));
  }
  ctx.globalAlpha = 1;
}
