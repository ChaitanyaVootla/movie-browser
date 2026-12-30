/** The vial and what is in it: liquid that lags, glass that rattles, and the timing of the heat vision. Pure. */
import { clamp, smoothstep, stepSpring, type Spring } from "../kit";

export interface Vial {
  /** Slope of the liquid's surface, positive = higher on the right. */
  lean: Spring;
  /** Slope towards the viewer. */
  nod: Spring;
  /** Height of the waves on it. */
  chop: number;
  /** Turns the clouds in it; only ever grows. */
  flow: number;
  /** 0 = at rest, 1 = wide awake. */
  glow: number;
  /** Tilt about whichever edge of the foot it stands on, radians, positive = to the left. */
  tilt: number;
  tiltV: number;
  /** Bubbles on their way up, 0..1; 0 = none. */
  rise: number;
  /** What the pointer asks for. */
  pull: number;
  wake: number;
}
export const createVial = (): Vial => ({ lean: { x: 0, v: 0 }, nod: { x: 0, v: 0 }, chop: 0, flow: 0, glow: 0, tilt: 0, tiltV: 0, rise: 0, pull: 0, wake: 0 });
export const MAX_LEAN = 0.62;

/** Something hits the table: it rocks, and the liquid is thrown the other way. */
export function knock(v: Vial, force: number): void {
  v.tiltV += force * 1.5;
  v.lean.v += force * 5.5;
  v.nod.v += Math.abs(force) * 1.6;
  v.chop = clamp(v.chop + Math.abs(force) * 0.013, 0, 0.016);
}
export const stir = (v: Vial): void => void (v.rise = v.rise > 0 ? v.rise : 0.001);

export function stepVial(v: Vial, dt: number): boolean {
  // Rocking on a flat foot: it falls back from either edge and lands with a click.
  if (v.tilt !== 0 || v.tiltV !== 0) {
    const side = Math.sign(v.tilt || v.tiltV);
    v.tiltV -= side * 5.2 * dt;
    v.tilt = clamp(v.tilt + v.tiltV * dt, -0.16, 0.16);
    if (Math.sign(v.tilt) !== side) {
      v.tiltV *= 0.62;
      v.lean.v += v.tiltV * 0.9;
      if (Math.abs(v.tiltV) < 0.09) v.tilt = v.tiltV = 0;
    }
  }
  // It slops at its own pace, some way behind whatever moves it. In the vial's own frame a tilt is a slope.
  stepSpring(v.lean, v.pull * 0.34 - Math.tan(v.tilt), dt, 1.7, 0.13);
  stepSpring(v.nod, 0, dt, 2.1, 0.14);
  v.lean.x = clamp(v.lean.x, -MAX_LEAN, MAX_LEAN);
  v.nod.x = clamp(v.nod.x, -0.1, 0.1);
  v.chop *= Math.exp(-dt * 1.5);
  if (v.chop < 0.0004) v.chop = 0;
  v.glow += (v.wake - v.glow) * (1 - Math.exp(-dt * (v.wake > v.glow ? 7 : 1.7)));
  if (Math.abs(v.wake - v.glow) < 0.012) v.glow = v.wake;
  if (v.rise > 0) v.rise = v.rise >= 1 ? 0 : v.rise + dt / 2.4;
  const energy = Math.abs(v.lean.v) * 0.5 + v.chop * 60 + v.glow * 0.25 + (v.rise > 0 ? 0.12 : 0);
  v.flow += dt * Math.min(2, energy);
  const slopping = Math.abs(v.lean.x - v.pull * 0.34) > 0.004 || Math.abs(v.lean.v) > 0.03 || Math.abs(v.nod.x) > 0.003 || Math.abs(v.nod.v) > 0.03;
  if (!slopping) Object.assign(v, { lean: { x: v.pull * 0.34, v: 0 }, nod: { x: 0, v: 0 } });
  return slopping || v.tilt !== 0 || v.tiltV !== 0 || v.chop > 0 || v.rise > 0 || v.glow !== v.wake;
}

/** Heat vision, seconds from the click: the eyes light, the beams come down far off, rake in, stop just short. */
export const EYES = 0.16;
export const RAKE = 0.78;
export const HOLD = 0.2;
export const SHOT = EYES + RAKE + HOLD + 0.16;
export interface Beam {
  /** 0..1 along the scorch, from its far end to the one beside the vial. */
  along: number;
  /** Strength of the beams. */
  on: number;
  /** Strength of the light in his eyes: first in, last out. */
  eyes: number;
}
export function beamAt(t: number): Beam {
  const k = clamp((t - EYES) / RAKE, 0, 1);
  return {
    along: k * k * (1.6 - 0.6 * k),
    on: smoothstep(EYES - 0.04, EYES + 0.02, t) * (1 - smoothstep(EYES + RAKE + HOLD, EYES + RAKE + HOLD + 0.09, t)),
    eyes: smoothstep(0, EYES, t) * (1 - smoothstep(SHOT - 0.14, SHOT + 0.35, t)),
  };
}
