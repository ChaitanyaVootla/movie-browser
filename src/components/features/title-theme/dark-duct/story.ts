/** What the lights do, by the second (pure). Nothing jumps: every change takes at least a few tenths of a second. */
import { smoothstep } from "../kit";

const ramp = (t: number, a: number, b: number) => smoothstep(a, b, t);

/** The amber lamp fails and comes back slowly; `t` seconds since it began. */
export const LAMP_S = 7.5;
export function failing(t: number): number {
  if (t <= 0 || t >= LAMP_S) return 1;
  const down = 1 - 0.78 * ramp(t, 0, 0.35) + 0.4 * ramp(t, 0.55, 0.95) - 0.62 * ramp(t, 1.15, 1.6);
  return Math.max(0, Math.min(1, down + ramp(t, 4.2, LAMP_S)));
}

export interface Dark {
  /** Factors for the torch, the corridor's light and the lamp. */
  torch: number;
  cold: number;
  lamp: number;
  /** How much of it, how far it reaches, how much dried, how far its drops ran. */
  breath: [number, number, number, number];
  /** How much the letters sink into the dark. */
  sunk: number;
}

/** The third go: everything goes out, nothing happens, then somebody breathes on the glass before you, twice. */
export const DARK_S = 11;
export function darkness(t: number): Dark {
  if (t < 0 || t >= DARK_S) return { torch: 1, cold: 1, lamp: 1, breath: [0, 0, 0, 0], sunk: 0 };
  const out = ramp(t, 0, 0.55);
  const back = ramp(t, 7.6, 10.2);
  const first = ramp(t, 2.3, 3.25);
  const second = ramp(t, 4.7, 5.55);
  const between = ramp(t, 3.4, 4.7);
  const reach = 0.12 + 0.5 * first + 0.42 * second;
  const dried = 0.5 * between * (1 - second) + 0.95 * ramp(t, 6.3, 9.9) * second;
  return {
    torch: 1 - out + ramp(t, 8.2, 10.4),
    cold: 1 - 0.955 * ramp(t, 0.15, 0.95) + 0.955 * back,
    lamp: 1 - ramp(t, 0, 0.7) + ramp(t, 9.2, DARK_S),
    breath: [first * (1 - ramp(t, 9.6, 10.6)), reach, dried, ramp(t, 5.4, 8.6)],
    sunk: ramp(t, 0.1, 0.9) * (1 - ramp(t, 8.2, 10.2)),
  };
}

/** A jet's strength over its life. */
export function puff(t: number, lasts: number): number {
  return t < 0 || t > lasts ? 0 : ramp(t, 0, 0.09) * (1 - ramp(t, lasts * 0.55, lasts));
}
