/** The canopy's outline in plain numbers, for everything that sits on it (splashes, drips, the dry room). Object units, y up. */
import { arcOf } from "./motion";

export const RIB = 1.28;
export const CROWN = 0.66;
/** Lowest point of the crook: what it stands on. */
export const FOOT = -1.11;
export const TOP = 0.86;

/** A point on a rib: `s` 0 crown .. 1 hem, how far out and how high. */
export function ribPoint(s: number, shut: number): { r: number; y: number } {
  const [a0, a1] = arcOf(shut);
  const R = RIB / (a1 - a0);
  const a = a0 + (a1 - a0) * s;
  return { r: R * (Math.sin(a) - Math.sin(a0)), y: CROWN - R * (Math.cos(a0) - Math.cos(a)) };
}
/** Object point -> px from the foot, for a lean (radians, right positive). */
export function fromFoot(x: number, y: number, lean: number, unit: number): { x: number; y: number } {
  const up = y - FOOT;
  return { x: (x * Math.cos(lean) + up * Math.sin(lean)) * unit, y: (x * Math.sin(lean) - up * Math.cos(lean)) * unit };
}
