/** The bat's fire over time: runs in along the edges, fills, burns, starves to embers, and is dark again. Pure. */
import { clamp, smoothstep } from "../kit";
import { RUN } from "./field";

export type Kind = "plain" | "snow" | "gone";

export interface Show {
  /** How many times it was lit. */
  go: number;
  /** When the bat caught, on the prop's clock; null = dark. */
  at: number | null;
}

export const newShow = (): Show => ({ go: 0, at: null });
/** First the bat; then the snow; then he is gone; and round again. */
export const kindOf = (go: number): Kind => (go < 1 ? "plain" : (["plain", "snow", "gone"] as const)[(go - 1) % 3]);

/** Seconds at full strength, and how long it takes to starve. */
const HOLD = { plain: 10, snow: 7.5, gone: 9 } as const;
const STARVE = 5;
const DARK = 4.5;
export const PEAK = 1.5;

export function light(show: Show, t: number): boolean {
  if (show.at !== null) return false;
  show.go++;
  show.at = t;
  return true;
}

export interface BatNow {
  /** How far (picture px) the fire has run along the edges, and how far the inside has caught. */
  edge: number;
  fill: number;
  /** 1 = burns full, 0 = out. */
  burn: number;
  /** Glow left in the edges; about 0.35 at rest. */
  ember: number;
  /** The moment the whole shape goes up. */
  flash: number;
  /** 0..1 of the snow in the air. */
  snow: number;
  /** He is not there. */
  gone: number;
}

export const EMBER_REST = 0.35;
const REST: BatNow = { edge: 0, fill: 0, burn: 0, ember: EMBER_REST, flash: 0, snow: 0, gone: 0 };

export function batAt(show: Show, now: number): BatNow {
  if (show.at === null) return REST;
  const t = now - show.at;
  const kind = kindOf(show.go);
  const hold = HOLD[kind];
  const out = hold + STARVE;
  const burn = 1 - smoothstep(hold, out, t);
  const x = clamp((t - 0.42) / 1.25, 0, 1.3);
  return {
    edge: RUN * 1.12 * clamp(t / 1.3, 0, 1) ** 1.25,
    fill: RUN * 1.3 * x ** 1.7,
    burn,
    ember: EMBER_REST + 1.15 * smoothstep(hold, out - 1, t) * (1 - smoothstep(out - 0.5, out + DARK, t)),
    flash: smoothstep(PEAK - 0.55, PEAK, t) * Math.exp(-Math.max(0, t - PEAK) * 2.1),
    snow: kind === "snow" ? smoothstep(2.2, 4.5, t) * (1 - smoothstep(out + 1, out + DARK, t)) : 0,
    // He goes in the white of the blaze and is back when it is dark.
    gone: kind === "gone" ? smoothstep(PEAK - 0.25, PEAK + 0.1, t) * (1 - smoothstep(out + 0.6, out + 2.4, t)) : 0,
  };
}

/** Over: the edges are back at their glow. Resets the show; true once. */
export function settle(show: Show, now: number): boolean {
  if (show.at === null || now - show.at < HOLD[kindOf(show.go)] + STARVE + DARK) return false;
  show.at = null;
  return true;
}
/** Dark enough for a new flare. */
export const wantsFlare = (show: Show, now: number): boolean => show.at === null || now - show.at > HOLD[kindOf(show.go)] + STARVE + 1.2;
