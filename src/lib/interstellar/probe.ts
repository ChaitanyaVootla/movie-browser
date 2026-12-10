/**
 * A probe dropped from rest toward a black hole that does not spin, as someone
 * far away sees it. Pure, for the science page's "drop a probe" and its tests.
 *
 * Units: the horizon's radius is 1 and c = 1, so times are in r_s / c.
 * Textbook radial free fall in the Schwarzschild metric (for example Misner,
 * Thorne and Wheeler, Gravitation, section 25.5).
 */

/** The probe's own speed past a hovering observer at `r`, as a share of c. */
export function fallSpeed(r: number, r0: number): number {
  if (!(r > 1) || !(r0 > r)) return r <= 1 ? 1 : 0;
  return Math.sqrt((1 / r - 1 / r0) / (1 - 1 / r0));
}

/**
 * How fast `r` shrinks on a far-away clock: (1 - 1/r) times the local speed.
 * It goes to zero at the horizon, which is why the probe never seems to cross.
 */
export function fallRate(r: number, r0: number): number {
  if (!(r > 1)) return 0;
  return (1 - 1 / r) * fallSpeed(r, r0);
}

/**
 * The ratio of the frequency a far-away observer receives to the frequency the
 * probe sends: gravity's redshift times the Doppler shift of a source moving
 * straight away. 1 means unchanged; it falls to 0 at the horizon. The probe's
 * clock is seen to run slow by the same factor.
 */
export function fallShift(r: number, r0: number): number {
  if (!(r > 1)) return 0;
  const v = fallSpeed(r, r0);
  return Math.sqrt(1 - 1 / r) * Math.sqrt((1 - v) / (1 + v));
}

/** Moves the probe on by `dt` (r_s / c) on the far-away clock; returns the new r. */
export function fallStep(r: number, r0: number, dt: number): number {
  const steps = Math.max(1, Math.ceil(dt / 0.02));
  const h = dt / steps;
  let x = r;
  for (let i = 0; i < steps; i += 1) {
    // Starting from rest the rate is zero: nudge it with the Newtonian pull.
    const rate = Math.max(fallRate(x, r0), 0.02 / (r0 * r0));
    x = Math.max(1, x - rate * h);
  }
  return x;
}
