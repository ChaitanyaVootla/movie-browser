/** A few flies: they sit, one goes up, circles in the light and settles; and the dust a slammed door shakes loose. Pure but for the painting. */
import { between } from "../kit";

export interface Fly {
  x: number;
  y: number;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  /** Seconds into the flight, -1 = sitting. */
  t: number;
  dur: number;
  loop: number;
  phase: number;
  /** Which way it sits. */
  turn: number;
}
/** A place to sit, px in the flies' canvas. */
export type Perch = (rng: () => number) => { x: number; y: number };

export function hatch(n: number, rng: () => number, perch: Perch): Fly[] {
  return Array.from({ length: n }, () => {
    const { x, y } = perch(rng);
    return { x, y, fromX: x, fromY: y, toX: x, toY: y, t: -1, dur: 1, loop: 0, phase: 0, turn: rng() * 6.28 };
  });
}
export function takeOff(f: Fly, rng: () => number, perch: Perch, size: number, hurry = 1): void {
  if (f.t >= 0) return;
  const to = perch(rng);
  Object.assign(f, { fromX: f.x, fromY: f.y, toX: to.x, toY: to.y, t: 0, dur: between(rng, 1.5, 2.9) / hurry, loop: size * between(rng, 0.18, 0.4), phase: rng() * 6.28 });
}
/** One step; false when all of them sit. */
export function stepFlies(flies: readonly Fly[], dt: number, w: number, h: number): boolean {
  let up = false;
  for (const f of flies) {
    if (f.t < 0) continue;
    f.t += dt;
    const k = Math.min(1, f.t / f.dur);
    const ease = k * k * (3 - 2 * k);
    const air = Math.sin(Math.PI * k);
    const px = f.x;
    const py = f.y;
    // Two circles of different speed: never the same loop twice.
    f.x = f.fromX + (f.toX - f.fromX) * ease + air * f.loop * (Math.sin(f.phase + f.t * 5.1) + 0.45 * Math.sin(f.t * 12.3));
    f.y = f.fromY + (f.toY - f.fromY) * ease + air * f.loop * (0.7 * Math.cos(f.phase + f.t * 5.1) - 0.5 + 0.4 * Math.cos(f.t * 10.7));
    f.x = Math.max(3, Math.min(w - 3, f.x));
    f.y = Math.max(3, Math.min(h - 3, f.y));
    if (Math.hypot(f.x - px, f.y - py) > 0.2) f.turn = Math.atan2(f.y - py, f.x - px);
    if (k >= 1) f.t = -1;
    else up = true;
  }
  return up;
}

export interface Dust {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  r: number;
}
export function shake(dust: Dust[], rng: () => number, x: number, y: number, w: number, n: number): void {
  for (let i = 0; i < n && dust.length < 70; i++) dust.push({ x: x + w * rng(), y: y + 3 * rng(), vx: between(rng, -7, 7), vy: between(rng, 4, 34), life: between(rng, 0.7, 1.7), r: between(rng, 0.4, 1.1) });
}
export function stepDust(dust: Dust[], dt: number): boolean {
  for (let i = dust.length - 1; i >= 0; i--) {
    const d = dust[i];
    d.vy += (52 - d.vy) * dt * 1.6;
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    d.life -= dt;
    if (d.life <= 0) dust.splice(i, 1);
  }
  return dust.length > 0;
}

export function paintAir(ctx: CanvasRenderingContext2D, flies: readonly Fly[], dust: readonly Dust[], size: number): void {
  for (const d of dust) {
    ctx.globalAlpha = Math.min(0.55, d.life * 0.7);
    ctx.fillStyle = "#b9b48c";
    ctx.fillRect(d.x, d.y, d.r * 1.3, d.r * 1.3);
  }
  for (const f of flies) {
    const flying = f.t >= 0;
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.rotate(f.turn);
    // Wings: a pale blur in the air, folded grey over the back at rest.
    ctx.globalAlpha = flying ? 0.5 : 0.6;
    ctx.fillStyle = flying ? "#cfcba6" : "#7f7d68";
    ctx.beginPath();
    ctx.ellipse(-size * 0.5, 0, size * (flying ? 0.7 : 1.15), size * (flying ? 1.7 : 0.72), 0, 0, 6.284);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#0c0d08";
    ctx.beginPath();
    ctx.ellipse(0, 0, size * 1.25, size * 0.62, 0, 0, 6.284);
    ctx.ellipse(size * 1.2, 0, size * 0.48, size * 0.5, 0, 0, 6.284);
    ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}
