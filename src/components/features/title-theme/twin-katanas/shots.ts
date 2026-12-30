/** The bullets: fired in a window, they hang in the air and creep on only while time flows. Pure. */
import type { Rng } from "../kit";
import type { Slot } from "./layout";
import { add, cross, mix3, qMul, qNose, qTurn, unit, type Quat, type V3 } from "./space";

export interface Shot {
  slot: number;
  seed: number;
  from: V3;
  hang: V3;
  to: V3;
  letter: number;
  /** Seconds since it was fired; below 0 it is not out yet. */
  age: number;
  /** 0 at the window, 1 where it hangs, 2 on its target. */
  u: number;
  /** How fast it crosses the air when it is fired straight at the glass (s); 0 = it hangs. */
  straight: number;
  /** How far a full second of flowing time takes it, so that the move can be seen on a short way too. */
  creep: number;
  spin: number;
  rush: number;
}

export const FLIGHT = 1.15;
/** It has crept so far that it cannot be held any more. */
const LOOSE = 1.42;
/** The air is squeezed along the view, or every bullet would be a round dot flying at the lens. */
const SQUEEZE = 0.34;

const heading = (a: V3, b: V3): V3 => unit([b[0] - a[0], b[1] - a[1], (b[2] - a[2]) * SQUEEZE]);

export function fire(rng: Rng, slot: number, s: Slot, to: V3, delay: number): Shot {
  return { slot, seed: rng(), from: s.from, hang: s.hang, to, letter: s.letter, age: -delay, u: 0, straight: 0, creep: Math.max(0.034, 9 / Math.hypot(to[0] - s.hang[0], to[1] - s.hang[1])), spin: rng() * 6.28, rush: 0 };
}

export function whereIs(s: Shot): V3 {
  return s.u <= 1 ? mix3(s.from, s.hang, s.u) : mix3(s.hang, s.to, s.u - 1);
}

export function pointing(s: Shot): Quat {
  const a = heading(s.from, s.hang);
  const b = heading(s.hang, s.to);
  const k = Math.min(1, Math.max(0, (s.u - 1.02) / 0.5));
  const d = unit(mix3(a, b, k * k * (3 - 2 * k)));
  // A hair of wobble, as in a high-speed film.
  const side = unit(cross(d, [0, 1, 0.1]));
  const nose = unit(add(d, side, 0.045 * Math.sin(s.spin * 0.7 + s.seed * 9)));
  return qMul(qNose(nose), qTurn([1, 0, 0], s.spin));
}

/** One step: `dt` = the scene's time, `flow` 0..1 = how much of it reaches the hanging ones. True = it arrived. */
export function stepShot(s: Shot, dt: number, flow: number): boolean {
  s.age += dt;
  if (s.age < 0) return false;
  if (s.straight > 0) {
    s.u = Math.min(1, s.age / s.straight);
    s.spin += dt * 40;
    return s.u >= 1;
  }
  if (s.age < FLIGHT) {
    const k = 1 - s.age / FLIGHT;
    s.u = 1 - k * k * k * k;
    s.spin += dt * (1 + 24 * k * k);
    return false;
  }
  if (s.u < LOOSE) {
    s.u = Math.max(s.u, 1) + dt * flow * s.creep;
    s.spin += dt * flow * 1.7;
    return false;
  }
  s.rush = Math.min(1, s.rush + dt * 2.2);
  s.u += dt * (0.1 + 4.4 * s.rush * s.rush);
  s.spin += dt * (2 + 30 * s.rush);
  return s.u >= 2;
}

/** It hangs and can wait for ever. */
export const hanging = (s: Shot): boolean => s.straight === 0 && s.age >= FLIGHT && s.u < LOOSE;
