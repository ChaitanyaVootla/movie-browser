/** Breath on cold glass (pure): where it falls, how it grows out of its warm spot and draws back from its rim. */
import { clamp } from "../kit";

export interface Breath {
  x: number;
  y: number;
  r: number;
  /** Wetness at its middle: over 1 is mist in store, so the middle stays when the rim has long gone. */
  force: number;
  /** Seconds it takes to spread. */
  rise: number;
  age: number;
  seed: number;
}

/** Wetness that leaves the glass per second. */
export const DRYING = 0.085;
/** The shader takes this many at once. */
export const AT_ONCE = 3;

/** How far the front is, in shares of the breath's reach: fast out of the warm spot, slower and slower. */
export const frontOf = (b: Pick<Breath, "age" | "rise">): number => 1.35 * (1 - (1 - clamp(b.age / b.rise, 0, 1)) ** 2.2);

/** Wetness at a distance `d` (shares of the reach) when it has fully come: flat inside, soft at the rim. */
export const depthOf = (d: number, force: number): number => force * Math.max(0, 1 - d * d) ** 1.55;

/** What is left of it at a point now, about (the shader's own field is the true one). */
export function mistOf(b: Breath, x: number, y: number): number {
  const d = Math.hypot(x - b.x, (y - b.y) * 1.12) / b.r;
  if (d > 1 || d > frontOf(b)) return 0;
  return clamp(depthOf(d, b.force) - DRYING * Math.max(0, b.age - b.rise), 0, 1);
}

/** Seconds until nothing of it is left. */
export const lifeOf = (b: Pick<Breath, "force" | "rise">): number => b.rise + b.force / DRYING;
