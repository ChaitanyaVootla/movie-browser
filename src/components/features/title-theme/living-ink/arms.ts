/** Ink that reaches: a tapered arm from the wet part of a letter, led by its tip on a spring, the rest following in a slow wave. */
import type { Pen } from "./pen";
import { clamp01, type Vec } from "./space";

export interface Arm {
  base: Vec;
  tip: Vec;
  vx: number;
  vy: number;
  /** Where the tip wants to be. */
  goal: Vec;
  /** 0 = drawn in, 1 = out. */
  out: number;
  wantOut: number;
  phase: number;
  thick: number;
  bend: number;
}

export const createArm = (phase: number, thick: number): Arm => ({ base: { x: 0, y: 0 }, tip: { x: 0, y: 0 }, vx: 0, vy: 0, goal: { x: 0, y: 0 }, out: 0, wantOut: 0, phase, thick, bend: 0 });

/** Points the arm at `p`, no further than `reach` from its root and `gap` short of it. */
export function aim(a: Arm, p: Vec, reach: number, gap = 5): void {
  const [dx, dy] = [p.x - a.base.x, p.y - a.base.y];
  const l = Math.hypot(dx, dy) || 1;
  const k = Math.max(0, Math.min(l - gap, reach)) / l;
  a.goal.x = a.base.x + dx * k;
  a.goal.y = a.base.y + dy * k;
}

/** One step; `fright` pulls it in at once. True while it is out or moving. */
export function stepArm(a: Arm, dt: number, fright: boolean): boolean {
  if (a.wantOut <= 0 && a.out <= 0) return false;
  const rate = a.wantOut > a.out ? 2.6 : fright ? 9 : 2.2;
  a.out = a.wantOut > a.out ? Math.min(a.wantOut, a.out + dt * rate) : Math.max(a.wantOut, a.out - dt * rate);
  const k = a.out * a.out * (3 - 2 * a.out);
  const [gx, gy] = [a.base.x + (a.goal.x - a.base.x) * k, a.base.y + (a.goal.y - a.base.y) * k];
  const w = fright ? 24 : 11;
  a.vx += ((gx - a.tip.x) * w * w - a.vx * 2 * 0.62 * w) * dt;
  a.vy += ((gy - a.tip.y) * w * w - a.vy * 2 * 0.62 * w) * dt;
  a.tip.x += a.vx * dt;
  a.tip.y += a.vy * dt;
  // The middle lags behind the tip.
  const [dx, dy] = [a.tip.x - a.base.x, a.tip.y - a.base.y];
  const l = Math.hypot(dx, dy) || 1;
  const side = (a.vx * -dy + a.vy * dx) / l;
  a.bend += (Math.max(-26, Math.min(26, -side * 0.09)) - a.bend) * Math.min(1, dt * 9);
  if (a.wantOut <= 0 && l < 4) a.out = 0;
  return a.out > 0;
}

const N = 15;

export function drawArm(a: Arm, time: number, pen: Pen): void {
  if (a.out <= 0) return;
  const [dx, dy] = [a.tip.x - a.base.x, a.tip.y - a.base.y];
  const l = Math.hypot(dx, dy);
  if (l < 3) return;
  const [nx, ny] = [-dy / l, dx / l];
  // It rises before it bends over, as if it had to lift itself.
  const lift = -Math.sign(ny || 1) * l * 0.13 * Math.min(1, Math.abs(ny) * 1.6);
  const wave = Math.min(11, l * 0.1);
  let [px, py, pr] = [a.base.x, a.base.y, 0];
  for (let i = 0; i <= N; i++) {
    const s = i / N;
    const hump = 4 * s * (1 - s);
    const off = (a.bend + lift) * hump + wave * Math.sin(s * 6.2 - time * 4.4 + a.phase) * s * (1.05 - s * 0.55);
    const x = a.base.x + dx * s + nx * off;
    const y = a.base.y + dy * s + ny * off;
    // A wide foot where it leaves the ink, a fine neck, a bead at the end.
    const r = a.thick * (4.6 * Math.exp((-s * l) / 15) + 3.3 * (1 - s) ** 1.15 + 1.5 + 1.1 * s ** 6) * clamp01(l / 16);
    if (i > 0) pen.seg(px, py, pr, x, y, r);
    [px, py, pr] = [x, y, r];
  }
  pen.bead(px, py, a.thick * 3.7 * clamp01(l / 26) * (1 + 0.12 * Math.sin(time * 5 + a.phase)), a.vx, a.vy, 1 + Math.min(0.6, Math.hypot(a.vx, a.vy) / 700));
}
