/** The three goes: what a click sets off, as times (s after the click). A surge; the arc walks over the title; the title is charged until the fuse goes. */
import { clamp, smoothstep } from "../kit";

export const SURGE = { fire: 0.42, burn: 0.62, end: 1.9 } as const;
export const WALK = { start: 0.22, step: 0.085, burn: 0.62, end: 2.4 } as const;
export const CHARGE = { start: 0.12, step: 0.095, hold: 0.26 } as const;
/** After the fuse: from when it is dark, until when, and when the light is all back, in one slow rise. */
export const DARK = { flash: 0.17, black: 0.55, end: 1.7 } as const;

export const fuseAt = (letters: number): number => CHARGE.start + letters * CHARGE.step + CHARGE.hold;

/** How far the lights are out, `u` seconds after the fuse went (0 = not at all). */
export function gloomAt(u: number): number {
  if (u < DARK.flash || u > DARK.end) return 0;
  if (u < DARK.black) return 0.93 * smoothstep(DARK.flash, DARK.flash + 0.09, u);
  return 0.93 * (1 - (u - DARK.black) / (DARK.end - DARK.black)) ** 1.7;
}

/** The charge in letter `k` of `n`, `u` seconds after the click: it only rises until the fuse goes. */
export function chargeAt(u: number, k: number, n: number): number {
  const from = CHARGE.start + k * CHARGE.step;
  const bang = fuseAt(n);
  if (u < from || u > bang + 0.22) return 0;
  const filled = 0.66 * smoothstep(from, from + 0.26, u);
  const swell = 0.5 * clamp((u - bang) / (1.3 * CHARGE.hold) + 1, 0, 1) ** 2 * smoothstep(from, from + 0.26, u);
  return (filled + swell) * (1 - smoothstep(bang + 0.08, bang + 0.22, u));
}

/** Pause until the next thing they do by themselves (s): uneven, now and then two close together. */
export function pause(mean: number, luck: number, again: number): number {
  if (again < 0.22) return 0.45 + 0.5 * luck;
  return mean * (0.55 + 1.15 * luck * luck + 0.25 * luck);
}
