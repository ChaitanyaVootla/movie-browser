/** What lies above the letters (the rules, the small words) rests on them like planks: a rising letter carries it up. Pure. */
import { clamp } from "../kit";

export interface Rod {
  left: number;
  right: number;
  /** Lift at its two ends (px, up is positive) and how fast they move. */
  a: number;
  b: number;
  va: number;
  vb: number;
}
/** Something pushing from below at `x`: the rod must be at least `need` up there. */
export interface Prop {
  x: number;
  need: number;
}

export const newRod = (left: number, right: number): Rod => ({ left, right, a: 0, b: 0, va: 0, vb: 0 });
export const liftAt = (r: Rod, x: number) => r.a + (r.b - r.a) * clamp((x - r.left) / Math.max(1, r.right - r.left), 0, 1);

/** Falls under its weight, is pushed up where it is carried, lands softly. Returns the speed of a hard landing, else 0. */
export function stepRod(r: Rod, props: readonly Prop[], unit: number, dt: number): number {
  const before = [r.a, r.b];
  for (const [end, v] of [["a", "va"], ["b", "vb"]] as const) {
    r[v] -= 1700 * unit * dt;
    r[end] += r[v] * dt;
  }
  const span = Math.max(1, r.right - r.left);
  for (let round = 0; round < 6; round++) {
    for (const p of props) {
      const t = clamp((p.x - r.left) / span, 0, 1);
      const short = p.need - (r.a + (r.b - r.a) * t);
      if (short <= 0) continue;
      const k = short / (t * t + (1 - t) * (1 - t));
      r.a += k * (1 - t);
      r.b += k * t;
    }
  }
  // A plank does not stand on end.
  const steep = 0.075 * span;
  if (Math.abs(r.a - r.b) > steep) {
    if (r.a > r.b) r.b = r.a - steep;
    else r.a = r.b - steep;
  }
  let hit = 0;
  if (r.a <= 0) {
    hit = Math.max(hit, -r.va);
    r.a = 0;
  }
  if (r.b <= 0) {
    hit = Math.max(hit, -r.vb);
    r.b = 0;
  }
  if (dt > 0) {
    r.va = clamp((r.a - before[0]) / dt, -900, 260) * (r.a > 0 ? 0.985 : 0);
    r.vb = clamp((r.b - before[1]) / dt, -900, 260) * (r.b > 0 ? 0.985 : 0);
  }
  return hit > 60 ? hit : 0;
}

export const rodAtRest = (r: Rod): boolean => r.a === 0 && r.b === 0;
