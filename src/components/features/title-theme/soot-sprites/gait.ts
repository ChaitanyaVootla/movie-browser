/**
 * How a soot sprite walks: small hops, one per step, each foot planted where it
 * lands until the next step (so nothing ever slides). A bout of steps eases in
 * on its first step and out on its last; in between the body moves at an even
 * pace. Pure.
 *
 * Step model: during step i the planted foot stands at P_i = x0 + dir·(i + ½)·L
 * while the body travels from P_i − ½L to P_i + ½L and the other foot swings
 * from P_i − L to P_i + L in an arc.
 */

export type GaitKind = "stroll" | "laden" | "scuttle" | "bound";

export interface GaitStyle {
  /** Seconds per step. */
  dur: number;
  /** Step length, in body sizes. */
  len: number;
  /** Hop height, in body sizes. */
  hop: number;
  /** How far the legs lift the body while walking, in body sizes. */
  raise: number;
}

/** Small, quick, weightless steps; a carrier is slow and low under its coal. */
export const GAITS: Record<GaitKind, GaitStyle> = {
  stroll: { dur: 0.16, len: 0.22, hop: 0.085, raise: 0.15 },
  laden: { dur: 0.3, len: 0.13, hop: 0.025, raise: 0.1 },
  scuttle: { dur: 0.115, len: 0.26, hop: 0.045, raise: 0.12 },
  bound: { dur: 0.18, len: 0.62, hop: 0.24, raise: 0.16 },
};

export interface Gait {
  kind: GaitKind;
  x0: number;
  dir: 1 | -1;
  /** Steps in the bout. */
  n: number;
  /** Step length, px (the bout's distance split evenly). */
  len: number;
  dur: number;
  hop: number;
  /** Current step, and progress through it (0..1). */
  i: number;
  u: number;
}

export function makeGait(kind: GaitKind, x0: number, x1: number, size: number, speed = 1): Gait {
  const style = GAITS[kind];
  const dist = Math.abs(x1 - x0);
  const ideal = style.len * size;
  const n = Math.max(1, Math.round(dist / ideal));
  return {
    kind,
    x0,
    dir: x1 >= x0 ? 1 : -1,
    n,
    len: dist / n,
    dur: style.dur / speed,
    hop: style.hop * size,
    i: 0,
    u: 0,
  };
}

/** Ease for the first step: from rest to the even pace (slope 0 → 1). */
function easeIn(u: number): number {
  return u * u * (2 - u);
}
/** Ease for the last step: from the even pace to rest (slope 1 → 0). */
function easeOut(u: number): number {
  return 1 - easeIn(1 - u);
}
function smooth(u: number): number {
  return u * u * (3 - 2 * u);
}

/** Progress through step i of n, eased at the ends of the bout. */
export function stepEase(i: number, n: number, u: number): number {
  if (n === 1) return smooth(u);
  if (i === 0) return easeIn(u);
  if (i === n - 1) return easeOut(u);
  return u;
}

export function bodyX(g: Gait): number {
  return g.x0 + g.dir * g.len * (Math.min(g.i, g.n) + (g.i >= g.n ? 0 : stepEase(g.i, g.n, g.u)));
}

/** The body's lift off the ground from this step's hop, px. */
export function hopY(g: Gait): number {
  if (g.i >= g.n) return 0;
  return g.hop * Math.sin(Math.PI * g.u);
}

/** The two feet: [planted, swinging], x and lift (px above the ground). */
export function feet(g: Gait): { plant: number; swing: number; swingLift: number } {
  const i = Math.min(g.i, g.n - 1);
  const u = g.i >= g.n ? 1 : g.u;
  const plant = g.x0 + g.dir * (i + 0.5) * g.len;
  // The swinging foot keeps pace with the body's (eased) travel, so it lands as the body arrives.
  const e = stepEase(i, g.n, u);
  const swing = plant + g.dir * g.len * (2 * e - 1);
  return { plant, swing, swingLift: g.hop * 0.9 * Math.sin(Math.PI * u) + g.len * 0.08 * Math.sin(Math.PI * u) };
}

export function gaitDone(g: Gait): boolean {
  return g.i >= g.n;
}

/**
 * Advance by dt seconds. Returns the number of steps that ended (each is a
 * landing: the caller gives the body a small squash).
 */
export function advanceGait(g: Gait, dt: number): number {
  if (g.i >= g.n) return 0;
  let landed = 0;
  g.u += dt / g.dur;
  while (g.u >= 1 && g.i < g.n) {
    g.u -= 1;
    g.i += 1;
    landed += 1;
  }
  if (g.i >= g.n) g.u = 0;
  return landed;
}

/** Make the current step the last one (an eased stop where it ends). */
export function stopAfterThisStep(g: Gait): void {
  if (g.i < g.n - 1) g.n = g.i + 1;
}

/** Where the body will be at the end of step k. */
export function xAfterStep(g: Gait, k: number): number {
  return g.x0 + g.dir * g.len * Math.min(k + 1, g.n);
}
