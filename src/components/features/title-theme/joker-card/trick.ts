/**
 * The Joker's trick, just before a landed card burns (about 1.4 s): the card
 * lifts off the floor, stands up and twirls twice (its face catching the light),
 * pulls back a hair as if pinched between an unseen finger and thumb, and is
 * flicked: it slices across the dark floor, spinning flat, and sticks into the
 * floor at an angle with a puff of dust, quivering. Then it burns where it
 * stuck. Pure: everything is a function of the time since the trick started.
 */

import { clamp, lerp } from "./aero";
import type { Pose } from "./pose";

/** Phase ends, ms from the start: twirl, wind-up, flight (impact), quiver. */
export const TWIRL_MS = 480;
export const WINDUP_MS = 600;
export const IMPACT_MS = 900;
export const TRICK_MS = 1400;

export interface Trick {
  at: number;
  /** Where it lay: centre and turn. */
  x0: number;
  y0: number;
  phi0: number;
  yaw0: number;
  twist0: number;
  /** Where it hovers while it twirls. */
  hy: number;
  /** Where it sticks: centre and turn (the stuck pose). */
  tx: number;
  ty: number;
  phiT: number;
  twistT: number;
  /** The way it is thrown. */
  dir: -1 | 1;
}

const easeOut = (t: number) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
const easeInOut = (t: number) => {
  const u = clamp(t, 0, 1);
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
};

/** The stuck pose (after the quiver). */
export function stuckPose(tr: Trick, cam: number): Pose {
  return { x: tr.tx, y: tr.ty, scale: 1, cam, yaw: 0, phi: tr.phiT, twist: tr.twistT };
}

export function trickPose(tr: Trick, now: number, cam: number, L: number): Pose {
  const t = now - tr.at;
  const upright = -cam;
  if (t < TWIRL_MS) {
    // Lifts, stands up face on, twirls twice about its long axis (ends face on).
    const u = t / TWIRL_MS;
    return {
      x: tr.x0,
      y: lerp(tr.y0, tr.hy, easeOut(u * 1.5)),
      scale: 1,
      cam,
      yaw: lerp(tr.yaw0, Math.PI * 4, easeInOut(u)),
      phi: lerp(tr.phi0, upright, easeOut(u * 1.3)),
      twist: lerp(tr.twist0, 0, easeOut(u * 1.3)),
    };
  }
  if (t < WINDUP_MS) {
    // A tiny pull back, tipping away from the throw: the wind-up.
    const w = Math.sin(((t - TWIRL_MS) / (WINDUP_MS - TWIRL_MS)) * (Math.PI / 2));
    return { x: tr.x0 - tr.dir * 0.18 * L * w, y: tr.hy, scale: 1, cam, yaw: 0, phi: upright, twist: -tr.dir * 0.22 * w };
  }
  if (t < IMPACT_MS) {
    // The flick: fast and nearly straight, a slight arc, one flat spin, tipped toward us mid-flight.
    const v = (t - WINDUP_MS) / (IMPACT_MS - WINDUP_MS);
    const xs = tr.x0 - tr.dir * 0.18 * L;
    const tw0 = -tr.dir * 0.22;
    const tw1 = tr.twistT + tr.dir * Math.PI * 2;
    return {
      x: lerp(xs, tr.tx, v),
      y: lerp(tr.hy, tr.ty, v * v) - 0.3 * L * Math.sin(Math.PI * v),
      scale: 1,
      cam,
      yaw: 0,
      phi: lerp(upright, tr.phiT, v) + 0.85 * Math.sin(Math.PI * v),
      twist: lerp(tw0, tw1, v),
    };
  }
  // Stuck, quivering, settling.
  const q = (t - IMPACT_MS) / 1000;
  const p = stuckPose(tr, cam);
  p.twist += tr.dir * 0.13 * Math.exp(-q * 9) * Math.sin(q * 52);
  return p;
}

/** 0..1: the flash of light on the face as it stops twirling and faces us. */
export function trickFlash(tr: Trick, now: number): number {
  const t = now - tr.at;
  const d = (t - (TWIRL_MS - 40)) / 110;
  return Math.exp(-d * d);
}
