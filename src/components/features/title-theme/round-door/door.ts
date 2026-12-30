/** The heavy round door on its one hinge: weight, creak, the hand on the knob, the bump at both ends. Pure. */
import { clamp } from "../kit";

/** Fully open, radians: the green face still shows in perspective. */
export const WIDE = 1.26;
/** Below this it falls shut, above it falls open. */
export const BALANCE = 0.52;

export interface Door {
  /** The angle, 0 = shut, and its speed. */
  a: number;
  w: number;
  mode: "free" | "held";
  /** Where the hand wants it. */
  want: number;
  /** Something pushes it towards this angle by itself; null = only its weight. */
  aim: number | null;
  /** Shakes in its frame (a knock, a rattle), 0..1. */
  shake: number;
  /** Seconds it has stood open untouched. */
  stood: number;
  /** How often it was opened wide. */
  goes: number;
  wide: boolean;
  /** Something lies in the doorway: it cannot be shut farther than this. */
  block: number;
}

/** What happened in a step: how hard it met the frame or the stop. */
export interface Bump {
  at: "frame" | "stop";
  hard: number;
}

export const newDoor = (): Door => ({ a: 0, w: 0, mode: "free", want: 0, aim: null, shake: 0, stood: 0, goes: 0, wide: false, block: 0 });

export const isShut = (d: Door): boolean => d.a < 0.004 && Math.abs(d.w) < 0.02;
export const atRest = (d: Door): boolean => d.mode === "free" && d.aim === null && d.shake < 0.01 && Math.abs(d.w) < 0.004 && (d.a < 0.004 || d.a > WIDE - 0.01);

export function press(d: Door): void {
  d.mode = "held";
  d.want = d.a;
  d.aim = null;
  d.stood = 0;
}
export function pull(d: Door, angle: number): void {
  d.want = clamp(angle, 0, WIDE + 0.04);
}
export function letGo(d: Door): void {
  if (d.mode !== "held") return;
  d.mode = "free";
  d.stood = 0;
}
/** A tap: it opens by itself, or is pushed to. */
export function tap(d: Door): void {
  d.mode = "free";
  d.stood = 0;
  d.aim = d.a > BALANCE || (d.aim ?? 0) > BALANCE ? 0 : WIDE;
}
/** Somebody inside opens it a crack and lets it fall. */
export function peek(d: Door, angle: number): void {
  if (d.mode === "free") d.aim = angle;
}

/** Seconds it stands open before it is shut from inside. */
export function step(d: Door, dt: number, patience: number): Bump | null {
  let bump: Bump | null = null;
  let left = Math.min(Math.max(dt, 0), 0.14);
  while (left > 1e-6) {
    const h = Math.min(left, 1 / 120);
    left -= h;
    // Oak and iron: slow to start, slow to stop.
    let push = 3.1 * clamp((d.a - BALANCE) / 0.2, -1, 1);
    if (d.mode === "held") push += 58 * (d.want - d.a) - 11 * d.w;
    else if (d.aim !== null) {
      const to = d.aim - d.a;
      // The hand inside is soft: it only takes the weight and a little more.
      push = d.aim >= WIDE || d.aim <= 0 ? clamp(to * 6, -1, 1) * (3.4 + 2.2 * Math.min(1, Math.abs(d.a - d.aim))) : 14 * to - 3.4 * d.w;
      const there = d.aim > 0 && d.aim < WIDE ? Math.abs(to) < 0.03 : d.aim >= WIDE ? d.a > BALANCE + 0.3 : d.a < BALANCE - 0.2;
      if (there) d.aim = null;
    }
    // The old hinge sticks and slips; most of all where the weight is balanced.
    const stick = (0.42 + 0.5 * Math.exp(-(((d.a - BALANCE) / 0.12) ** 2))) * (0.75 + 0.25 * Math.sin(d.a * 95));
    d.w += (push - 1.15 * d.w - stick * clamp(d.w / 0.05, -1, 1)) * h;
    d.a += d.w * h;
    if (d.block > 0 && d.a < d.block) {
      if (d.w < -0.2) d.shake = Math.max(d.shake, 0.3);
      if (d.w < 0) d.w *= -0.3;
      // Whoever lies there pushes back, softly: the heap may land while the door is still on its way.
      d.a += (d.block - d.a) * Math.min(1, h * 9);
    }
    if (d.a <= 0) {
      if (d.w < -0.08) bump = { at: "frame", hard: Math.min(1, -d.w / 1.9) };
      d.a = 0;
      d.w = d.w < -0.25 ? -d.w * 0.2 : 0;
    } else if (d.a >= WIDE && d.mode === "free") {
      if (d.w > 0.12) bump = { at: "stop", hard: Math.min(1, d.w / 1.9) };
      d.a = WIDE;
      d.w = d.w > 0.2 ? -d.w * 0.22 : 0;
    }
  }
  if (bump) d.shake = Math.max(d.shake, bump.hard * (bump.at === "frame" ? 1 : 0.4));
  d.shake *= Math.exp(-dt * 5.5);
  if (!d.wide && d.a > WIDE * 0.8) {
    d.wide = true;
    d.goes++;
  } else if (d.wide && d.a < 0.1) d.wide = false;
  if (d.mode === "free" && d.aim === null && d.a > BALANCE) {
    d.stood += dt;
    if (d.stood > patience) {
      d.stood = 0;
      d.aim = 0;
    }
  }
  return bump;
}

/** The light that falls out: right and left limit of its fan (radians, left is +), its strength, the haze it stands in. */
export function light(a: number): [number, number, number, number] {
  const t = clamp(a / 1.05, 0, 1);
  const s = 1 - (1 - t) ** 1.7;
  const z = 1 - (1 - clamp(a / 0.8, 0, 1)) ** 2.2;
  return [1.3 - 2.55 * s, 1.44, z, z * (0.75 + 0.5 * Math.sin(Math.min(1, t) * Math.PI))];
}

/** The angle that puts the knob under the hand: `dx`, `dy` = the way since it was taken, in door radii. The knob goes in and towards the hinge. */
export function angleFor(start: number, dx: number, dy: number): number {
  const way = Math.max(Math.abs(dx), Math.abs(dy) * 0.8);
  // From an open door the hand pushes it to; from a shut one any way opens it.
  const sign = start < BALANCE ? 1 : dx > 0.25 ? 1 : -1;
  return start + sign * way * 1.55;
}
