/** The storm's breath: gusts and lulls of uneven length and strength, and how far they have carried the sand. Pure. */
import { between, clamp } from "../kit";

export interface Wind {
  /** 0 = still air, 1 = the hardest gust. */
  gust: number;
  goal: number;
  /** Clock at which the goal changes. */
  until: number;
  /** Px the sand on the ground has travelled. */
  blown: number;
}

/** The page opens in a gust. */
export const createWind = (): Wind => ({ gust: 0, goal: 0.85, until: 5.5, blown: 0 });

/** Speed of the blowing sand at a gust, px/s. */
export const sandSpeed = (gust: number): number => 90 + 560 * gust;

export function stepWind(w: Wind, clock: number, dt: number, calm: number, rng: () => number): void {
  if (clock > w.until) {
    const lull = w.goal > 0.3;
    w.goal = lull ? 0 : between(rng, 0.5, 1);
    w.until = clock + (lull ? calm * between(rng, 0.55, 1.5) : between(rng, 2.6, 6.2));
  }
  // It comes up in half a second and dies slowly.
  const rate = w.goal > w.gust ? 2.4 : 0.75;
  w.gust += (w.goal - w.gust) * (1 - Math.exp(-dt * rate));
  if (w.goal === 0 && w.gust < 0.025) w.gust = 0;
  w.gust = clamp(w.gust, 0, 1);
  w.blown += dt * sandSpeed(w.gust) * Math.min(1, w.gust * 12);
}

/** A sudden one on top (the roar pulls air, the visitor swings the guitar). */
export function blow(w: Wind, clock: number, goal: number, seconds: number): void {
  if (goal < w.goal && w.until - clock > seconds) return;
  w.goal = goal;
  w.until = clock + seconds;
}
