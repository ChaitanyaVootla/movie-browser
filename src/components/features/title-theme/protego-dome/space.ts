/**
 * The dome in numbers. Screen units are its half width, origin the middle of its base, y up. Dome space is the
 * unit half-sphere (x right, y up, z to the viewer). The shader does the same sums as `onDome`.
 */
import type { Rect } from "../kit";

/** How far we look down on it, radians. */
export const TILT = 0.13;
export type Vec3 = [number, number, number];

export interface Dome {
  /** Middle of the base, layer px. */
  x: number;
  y: number;
  /** Half width, px. */
  r: number;
  /** Height over half width. */
  tall: number;
}

/** The dome that covers the letters: it stands round them, the near edge of its foot just under the last line, its top well over them. */
export function domeOver(ink: Rect, size: number, phone: boolean, width: number): Dome {
  const x = ink.left + ink.width / 2;
  const r = Math.min(ink.width / 2 + (phone ? 23 : 33) * size, x - 5, width - 5 - x);
  const y = ink.top + ink.height + (phone ? 8 : 20) - r * Math.sin(TILT);
  const height = y - ink.top + (phone ? 32 : 66) * size;
  return { x, y, r, tall: height / (r * Math.cos(TILT)) };
}

/** The near side of the dome under a point in screen units, in dome space; null off the dome. */
export function onDome(x: number, y: number, tall: number): Vec3 | null {
  const [c, s] = [Math.cos(TILT), Math.sin(TILT)];
  const o = [x, (y * c) / tall, -y * s];
  const d = [0, s / tall, c];
  const a = d[1] * d[1] + d[2] * d[2];
  const b = o[1] * d[1] + o[2] * d[2];
  const disc = b * b - a * (o[0] * o[0] + o[1] * o[1] + o[2] * o[2] - 1);
  if (disc < 0) return null;
  const t = (-b + Math.sqrt(disc)) / a;
  const p: Vec3 = [o[0], o[1] + d[1] * t, o[2] + d[2] * t];
  return p[1] < 0 ? null : p;
}
