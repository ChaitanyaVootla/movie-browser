/**
 * How a building comes down: the charges cut it floor by floor, then it drops almost whole and is
 * swallowed at its foot, one side a little ahead of the other. The vertex shader (shaders.ts) does
 * the same sums; this side feeds the dust and the timing. Pure.
 */
import type { Building } from "./buildings";

/** The far side of a tower lets go this much later (s): enough for the roof to tip a little. */
export const SIDE_LAG = 0.1;
/** Each cut floor gives way by this much (px) and lets everything above it down. */
export const CRUSH = 13;
/** Film speed: everything that falls is seen at 24 frames a second. */
export const FILM_FPS = 24;

export const topOf = (b: Building): number => Math.min(...b.faces.map((f) => Math.min(f.quad[0][1], f.quad[1][1])));

/** Its size in the picture against the left tower: a far building makes small dust. */
export function scaleOf(b: Building): number {
  const wide = b.faces[b.faces.length - 1].quad[1][0] - b.faces[0].quad[0][0];
  return Math.min(1, 0.1 + 0.9 * (Math.sqrt(wide * (b.ground - topOf(b))) / 440));
}

/** How far the building has dropped (px) and how fast it goes (px/s); the speed is 0 again once it is all down. */
export function falling(b: Building, t: number): { by: number; speed: number } {
  const s = Math.max(0, t - b.at);
  const by = 0.5 * b.pull * s * s;
  const span = b.ground - topOf(b);
  return by >= span ? { by: span, speed: 0 } : { by, speed: b.pull * s };
}

/** How far a floor at height `y` has come down (px): the drop, and the crushed floors below it. */
export function sunk(b: Building, y: number, t: number, fired: readonly number[]): number {
  let crush = 0;
  const floors = chargedFloors(b);
  for (let i = 0; i < floors.length; i++) {
    const s = Math.max(0, t - fired[i] - 0.12);
    if (y < floors[i]) crush += Math.min(70 * s * s, 1) * CRUSH * Math.min(1, b.mass);
  }
  return falling(b, t).by + crush;
}

/** When the roof reaches the ground (s after the first charge). */
export const fallTime = (b: Building): number => b.at + Math.sqrt((2 * (b.ground - topOf(b))) / b.pull) + SIDE_LAG;

export interface Charge {
  x: number;
  y: number;
  at: number;
}

const known = new Map<Building, readonly number[]>();
/** Floors the charges sit on, top to bottom: the cut ones and a few between. */
export function chargedFloors(b: Building): readonly number[] {
  let floors = known.get(b);
  if (!floors) {
    const top = topOf(b);
    const n = b.mass >= 1 ? 5 : 2;
    floors = Array.from({ length: n }, (_, i) => top + (b.ground - top) * (0.2 + (0.66 * i) / Math.max(1, n - 1)));
    known.set(b, floors);
  }
  return floors;
}

/**
 * The film's own pattern: three round flashes side by side, floor after floor. The first is the one
 * nearest to where the visitor touched; from there they run up and down the building.
 */
export function charges(b: Building, from: { x: number; y: number }): Charge[] {
  const floors = chargedFloors(b);
  const until = b.at - 0.06;
  const [q0, q1] = [b.faces[0].quad, b.faces[b.faces.length - 1].quad];
  const start = floors.reduce((best, y, i) => (Math.abs(y - from.y) < Math.abs(floors[best] - from.y) ? i : best), 0);
  const far = Math.max(1, start, floors.length - 1 - start);
  const [left, right] = [q0[3][0], q1[2][0]];
  const touched = Math.min(1, Math.max(0, (from.x - left) / (right - left)));
  return floors
    .flatMap((y, i) => [0.17, 0.5, 0.83].map((u) => ({ x: left + (right - left) * u, y, at: (Math.abs(i - start) / far) * until + Math.max(0, Math.abs(u - touched) - 0.17) * 0.11 })))
    .sort((m, n) => m.at - n.at);
}

/** When each charged floor goes off (s after the hit). */
export const firedAt = (b: Building, plan: readonly Charge[]): number[] => chargedFloors(b).map((y) => Math.min(...plan.filter((c) => c.y === y).map((c) => c.at)));
