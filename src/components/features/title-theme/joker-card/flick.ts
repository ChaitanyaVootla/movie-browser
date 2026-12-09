/**
 * A click on empty space flicks a card from the click point, the way a card is
 * thrown: spinning flat and fast in its own plane, its plane tipped toward us
 * so the spin reads, on a nearly straight line that lifts a touch, across the
 * hero and out. Pure.
 */

import { clamp, lerp, type Rng } from "./aero";
import type { Pose } from "./pose";

export interface Flick {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** In-plane spin and its rate (rad, rad/s). */
  spin: number;
  spinV: number;
  /** How far the spinning plane is tipped toward the viewer, and its wobble. */
  tilt: number;
  wobble: number;
  /** Face or back toward the viewer. */
  face: boolean;
  startedAt: number;
}

export function idleFlick(): Flick {
  return { active: false, x: 0, y: 0, vx: 0, vy: 0, spin: 0, spinV: 0, tilt: 1, wobble: 0, face: true, startedAt: 0 };
}

/** Throw a card from (x, y), across the hero toward the side with more room. */
export function throwFlick(f: Flick, x: number, y: number, width: number, rng: Rng, now: number): void {
  const dir = x < width * 0.5 ? 1 : -1;
  const speed = clamp(width * lerp(1.05, 1.35, rng()), 700, 2000);
  const climb = lerp(0.04, 0.16, rng());
  f.active = true;
  f.x = x;
  f.y = y;
  f.vx = dir * speed;
  f.vy = -speed * climb;
  f.spin = lerp(0, Math.PI * 2, rng());
  // A flick spins about 3 turns a second, the way the throw goes (backspin from the wrist).
  f.spinV = -dir * lerp(15, 21, rng());
  f.tilt = lerp(1.0, 1.2, rng());
  f.wobble = lerp(0, Math.PI * 2, rng());
  f.face = rng() < 0.6;
  f.startedAt = now;
}

export function stepFlick(f: Flick, dt: number, width: number, height: number, L: number): void {
  if (!f.active) return;
  // Air drag on a flat-spinning card is small; it settles a little and drops late.
  f.vx *= Math.exp(-dt * 0.55);
  f.vy = f.vy * Math.exp(-dt * 0.55) + 90 * dt;
  f.x += f.vx * dt;
  f.y += f.vy * dt;
  f.spinV *= Math.exp(-dt * 0.25);
  f.spin += f.spinV * dt;
  f.wobble += dt * 7;
  if (f.x < -L * 2 || f.x > width + L * 2 || f.y < -L * 2 || f.y > height + L * 2) f.active = false;
}

export function flickPose(f: Flick, cam: number): Pose {
  // Back toward the viewer: turned over (phi = PI), and the spin direction reads the same.
  return {
    x: f.x,
    y: f.y,
    scale: 1,
    cam,
    yaw: 0.12 * Math.sin(f.wobble * 0.7),
    phi: (f.face ? 0 : Math.PI) + f.tilt + 0.08 * Math.sin(f.wobble),
    twist: f.face ? f.spin : -f.spin,
  };
}
