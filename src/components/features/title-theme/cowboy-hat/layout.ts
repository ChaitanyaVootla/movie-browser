/**
 * Where the hat can hang, in layer space: three corners of the logo's letters
 * (left end, the highest point in the middle, right end), from the logo's real
 * pixels when they can be read. Pure; the DOM reading is the kit's `watchLogoLedge`.
 */

import type { LogoLedge } from "../kit/ledge";
import type { HatParams } from "./params";

export interface Perch {
  x: number;
  y: number;
  /** The angle the hat hangs at here, radians (negative = tipped to the left). */
  hang: number;
}

export interface HatScene {
  width: number;
  height: number;
  phone: boolean;
  /** The hat's width (brim tip to tip), px. */
  S: number;
  perches: Perch[];
  /** Nothing of the hat goes above this. */
  ceiling: number;
}

/** Pure: the hat's width for a hero of this size. */
export function hatSize(height: number, phone: boolean, size: number): number {
  return Math.round((phone ? Math.min(84, Math.max(68, height * 0.18)) : Math.min(132, Math.max(104, height * 0.23))) * size);
}

/** Pure: the highest letter top in columns a..b of `tops` (index and y), or null. */
export function highestIn(tops: Float32Array, a: number, b: number): { i: number; y: number } | null {
  let best = -1;
  for (let i = Math.max(0, a); i <= Math.min(tops.length - 1, b); i++) {
    if (Number.isFinite(tops[i]) && (best < 0 || tops[i] < tops[best])) best = i;
  }
  return best < 0 ? null : { i: best, y: tops[best] };
}

/** Pure: the scene from the logo reading. */
export function hatScene(ledge: LogoLedge, params: HatParams): HatScene {
  const { width, height, phone } = ledge;
  const ink = ledge.ink ?? { left: width * 0.05, top: height * 0.4, width: width * 0.2, height: height * 0.3 };
  const S = hatSize(height, phone, params.size);
  const tops = ledge.tops;
  const flat = ink.top + ink.height * params.drop;
  // Three zones: the left corner, the middle's highest point, the right corner.
  const zones: [number, number, number][] = [
    [0, 0.14, -0.4],
    [0.36, 0.64, 0.1],
    [0.86, 1, 0.4],
  ];
  const perches: Perch[] = zones.map(([a, b, hang]) => {
    const mid = ink.left + ink.width * ((a + b) / 2);
    if (!tops || tops.length < 8) return { x: mid, y: flat, hang };
    const scale = ink.width / tops.length;
    const hit = highestIn(tops, Math.round(a * (tops.length - 1)), Math.round(b * (tops.length - 1)));
    if (!hit) return { x: mid, y: flat, hang };
    // The end corners: the outermost column that is nearly as high as the zone's highest.
    let i = hit.i;
    if (hang < -0.2) for (let k = Math.round(a * (tops.length - 1)); k < hit.i; k++) if (tops[k] <= hit.y + 3) { i = k; break; }
    if (hang > 0.2) for (let k = Math.round(b * (tops.length - 1)); k > hit.i; k--) if (tops[k] <= hit.y + 3) { i = k; break; }
    const inset = hang < -0.2 ? 0.05 * S : hang > 0.2 ? -0.05 * S : 0;
    // In the middle it does not hook on: it sits on top of the letter, clear of it.
    const raise = Math.abs(hang) < 0.2 ? 0.2 * S : 0;
    return { x: ink.left + i * scale + inset, y: ink.top + tops[i] * scale - raise, hang };
  });
  // The toss may pass over the navbar for a moment (the layer catches no clicks); at rest it hangs below it.
  return { width, height, phone, S, perches, ceiling: phone ? 4 : 10 };
}
