/** The locket over time. Pure. */
import { clamp, smoothstep } from "../kit";

/** One heartbeat, two knocks, 0..1; `t` seconds since it began. */
export const BEAT = 0.62;
export function beat(t: number): number {
  const knock = (at: number, size: number) => {
    const s = t - at;
    return s < 0 ? 0 : size * Math.min(1, s / 0.035) * Math.exp(-Math.max(0, s - 0.035) * 13);
  };
  return t < 0 || t > BEAT ? 0 : clamp(knock(0, 0.75) + knock(0.23, 1), 0, 1);
}

/** Seconds from the click until it hangs shut again. */
export const FIT = 4.4;
export interface Fit {
  /** Lid angle, radians. */
  open: number;
  /** How far the smoke is out, and how hard it is being dragged back. */
  out: number;
  pull: number;
  /** How far it has turned to show its open edge. */
  turn: number;
  /** It shakes: 0..1. */
  shake: number;
}
export const SHUT: Fit = { open: 0, out: 0, pull: 0, turn: 0, shake: 0 };
export function fit(t: number): Fit {
  if (t < 0 || t >= FIT) return SHUT;
  const strain = 0.035 * smoothstep(0.05, 0.3, t) * (0.6 + 0.4 * Math.sin(t * 44));
  const burst = smoothstep(0.42, 0.62, t);
  const shut = smoothstep(3.12, 3.24, t);
  const open = (strain * (1 - burst) + burst * (0.4 + 0.035 * Math.sin(t * 19) * Math.exp(-(t - 0.5) * 1.6))) * (1 - shut);
  const pull = smoothstep(1.95, 2.9, t);
  return {
    open,
    out: t < 0.46 ? 0 : (1 - Math.exp(-(t - 0.46) * 1.9)) * (1 - smoothstep(2.05, 3.2, t)),
    pull: t > 3.24 ? 0 : pull,
    turn: smoothstep(0.1, 0.7, t) * (1 - smoothstep(3.2, 4.1, t)),
    shake: Math.max(smoothstep(0, 0.3, t) * (1 - smoothstep(0.45, 0.9, t)), 0.5 * smoothstep(2.2, 2.9, t) * (1 - smoothstep(3.1, 3.3, t))),
  };
}

export interface Fear {
  /** Which way it leans, +1 = to the left (away from something on its right). Kept while the pointer passes over it. */
  side: number;
  /** 0..1 */
  near: number;
}
/** How it takes a pointer at (dx, dy) from its middle, in case heights: it leans away, whichever side that is. */
export function fear(was: Fear, dx: number, dy: number): Fear {
  const near = clamp((1.75 - Math.hypot(dx, dy * 0.8)) / 1.15, 0, 1);
  const side = Math.abs(dx) > 0.16 ? Math.sign(dx) : was.side;
  return { side, near };
}
