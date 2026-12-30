/** What the pull does: one letter by itself, and the three goes of a click. Pure: a plan for every moment. */
import { clamp, smoothstep, type Rng } from "../kit";
import type { Pull } from "./letters";

export type ActKind = "alone" | "wave" | "gyre" | "sheet";
export interface Act {
  kind: ActKind;
  /** When it began (s) and with which letter. */
  at: number;
  i: number;
  /** Where it began on the flat (px). */
  x: number;
}

/** When the whole flat is off the ground, hangs, and is let go (s after the click). */
export const SHEET = { rise: 0.45, up: 1.35, drop: 2.55, down: 3.35 } as const;
const LENGTH: Record<ActKind, number> = { alone: 2.6, wave: 4.3, gyre: 4.2, sheet: 4.9 };
export const actOver = (a: Act, clock: number) => clock - a.at > LENGTH[a.kind];
export const actOf = (go: number): ActKind => (go % 3 === 1 ? "wave" : go % 3 === 2 ? "gyre" : "sheet");

const ease = (t: number) => t * t * t * (t * (6 * t - 15) + 10);
/** A number that belongs to one letter in one act. */
const own = (i: number, k: number) => {
  const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return v - Math.floor(v);
};

/** What act `a` asks of letter `i` of `n` now. `unit` = letter height / 84. */
export function pullOf(a: Act, clock: number, i: number, n: number, unit: number): Pull {
  const t = clock - a.at;
  const away = Math.abs(i - a.i);
  const k = Math.floor(a.at * 7);
  const [r1, r2, r3] = [own(i, k) - 0.5, own(i, k + 1) - 0.5, own(i, k + 2) - 0.5];
  const none = { lift: 0, yaw: 0, pitch: 0, roll: 0, turn: 0 };
  if (a.kind === "alone") {
    if (away > 0 || t > 2.05) return none;
    return { lift: 38 * unit, yaw: 0.62 * (r1 > 0 ? 1 : -1) + 0.3 * r1, pitch: 0.2 * r2, roll: 0.13 * r3, turn: 0 };
  }
  if (a.kind === "wave") {
    const on = away * 0.1;
    const off = 2.35 + 0.075 * ((i * 7 + k) % n) + (away === 0 ? 0.35 : 0);
    if (t < on || t > off) return none;
    return { lift: (away === 0 ? 74 : 40 + 24 * own(i, k + 5)) * unit, yaw: 0.6 * r1 + (r1 > 0 ? 0.2 : -0.2), pitch: 0.34 * r2, roll: 0.24 * r3, turn: 0 };
  }
  if (a.kind === "gyre") {
    const on = away * 0.05;
    if (t < on || t > 2.95) return none;
    const turn = Math.PI * 2 * ease(clamp((t - 0.55 - away * 0.09) / 1.45, 0, 1));
    return { lift: (50 + 10 * Math.sin(i * 1.1)) * unit, yaw: 0, pitch: 0.12 * r2, roll: 0.1 * r3, turn: a.i > n / 2 ? -turn : turn };
  }
  const on = 0.25 + away * 0.035;
  if (t < on || t > SHEET.down - 0.25 + 0.05 * ((i * 5 + k) % n) * 0.6) return none;
  return { lift: (26 + 16 * own(i, k + 5)) * unit, yaw: 0.5 * r1, pitch: 0.22 * r2, roll: 0.14 * r3, turn: 0 };
}

/** How dry the picture's flat is (its water is in the air). */
export function dryness(a: Act | null, clock: number): number {
  if (a?.kind !== "sheet") return 0;
  const t = clock - a.at;
  return smoothstep(SHEET.rise, SHEET.up, t) * (1 - smoothstep(SHEET.down - 0.35, SHEET.down + 0.5, t));
}

/** Height of the lifted sheet over the flat, in eye heights: at 1 it is seen edge-on, above that it is a ceiling. */
export function sheetHeight(t: number, late: number): number {
  const u = clamp((t - SHEET.rise - late) / (SHEET.up - SHEET.rise + 0.35), 0, 1);
  const up = 2.7 * (1 - (1 - u) ** 2.4);
  const fall = Math.max(0, t - SHEET.drop - late * 0.4);
  return up + 0.12 * Math.max(0, Math.min(t, SHEET.drop) - SHEET.up) - 7.5 * fall * fall;
}

/** Which letter goes next by itself: none of the last three. */
export function nextAlone(rng: Rng, n: number, recent: readonly number[]): number {
  const free = Array.from({ length: n }, (_, i) => i).filter((i) => !recent.includes(i));
  return free.length ? free[Math.min(free.length - 1, Math.floor(rng() * free.length))] : 0;
}
/** The rest until then (s): uneven, and longer when nobody has answered for a while. */
export const nextGap = (rng: Rng, every: number, ignored: number): number => every * (0.55 + 0.95 * rng()) * (ignored > 5 ? 2.1 : 1);
