/** When the wind comes by itself, and what the goes do. Pure. */
import { smoothstep } from "../kit";

/** The first wave is the big one and shows what the hill can do; then they come smaller and seldom. */
export function nextWind(turn: number, played: boolean): { hard: number; speed: number; wait: number } {
  if (turn === 0) return { hard: 1.2, speed: 5.2, wait: 9 };
  return { hard: turn % 3 === 0 ? 0.75 : 0.5, speed: turn % 2 ? 4.3 : 5, wait: played || turn > 3 ? 26 : 13 };
}
export const thirdGo = (goes: number): boolean => goes > 0 && goes % 3 === 0;

/** Seconds from the first bud to the last closed flower. */
export const BLOOM_TIME = 15;
/** How far the bloom has come out of the door, 0..1. */
export const bloomAt = (t: number): number => (t < 0 ? 0 : smoothstep(0, 1, t / 3.2) * (1 - smoothstep(0, 1, (t - 11) / 4)));
