/**
 * No strobe, by construction. Whatever can brighten the hero asks this one desk: the light arcs throw
 * on picture, letters and cables, the glow where they land, the title's charge, the lights coming
 * back. It gives out at most two rises in any second. Without one, light stays where it is and
 * holds or falls softly. The thin arcs themselves are not light on anything and stay quick.
 */
import type { Point } from "../kit";
import { LAMPS } from "./cable.glsl";

export const MOST_RISES = 2;
/** Three rises lie at least this far apart, first to last (s): over a second, as a rise takes time itself. */
export const SPAN = 1.3;
/** How long a rise takes; what else wants light by then rises with it. */
export const RISE = 0.11;
/** A light serves arcs this near to it (px). */
const NEAR = 80;
/** Below this a light is out as far as the eye goes. */
const DARK = 0.03;
/** What one arc, and all together, may give the picture. */
const ONE_GIVES = 0.62;
const ALL_GIVE = 1.1;
/** An end held at a letter makes and breaks contact all the time: gaps up to this long (s) do not show in its light. */
const GAP = 0.15;
/** The lights come back at most this fast (share per second). */
const BACK = 1.4;

/** An arc that would give light: from where, how strong, and where it lands with how bright a spot. */
export interface Want extends Point {
  w: number;
  land: Point;
  flare: number;
}
export interface Pool extends Want {
  goal: number;
  /** Its part of what the picture gets, set when it is aimed. */
  share: number;
  /** When an arc last fed it. */
  fed: number;
  /** What is left of the spot where its arc landed: gone once the arc lands elsewhere. */
  spot: number;
}
export interface Desk {
  pools: Pool[];
  /** Rises given (s, newest last), and those kept free for the great moments of a go. */
  rises: number[];
  booked: number[];
  risingUntil: number;
  charge: number;
  charging: boolean;
  /** The rise in which it last began to charge: once in each at most. */
  chargedIn: number;
  gloom: number;
  back: boolean;
}

export const newDesk = (): Desk => ({
  pools: Array.from({ length: LAMPS }, () => ({ x: 0, y: 0, w: 0, land: { x: 0, y: 0 }, flare: 0, goal: 0, share: 1, fed: -9, spot: 0 })),
  rises: [],
  booked: [],
  risingUntil: -1,
  charge: 0,
  charging: false,
  chargedIn: -1,
  gloom: 0,
  back: false,
});

function fits(times: number[]): boolean {
  const all = times.sort((a, b) => a - b);
  return all.every((t, i) => i < MOST_RISES || t - all[i - MOST_RISES] >= SPAN);
}
/** Is there a rise left at `now`, those booked for later counted in? */
const free = (d: Desk, now: number) => !d.back && fits([...d.rises, ...d.booked.filter((t) => t > now + 0.02), now]);

/** Keeps a rise free for `at`, if the others leave room for it. */
export function book(d: Desk, at: number): void {
  if (fits([...d.rises, ...d.booked, at])) d.booked.push(at);
}

const apart = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const ease = (dt: number, tau: number) => 1 - Math.exp(-dt / tau);

/** Points dark pools at the arcs that have none. Lit ones move up to their arc only as the rise begins: light that hopped about within it would flicker. */
function aim(pools: Pool[], wants: readonly Want[], begins: boolean): void {
  for (const want of wants) {
    const near = pools.find((p) => apart(p, want) < NEAR && Math.max(p.goal, p.w) > DARK);
    if (near) {
      if (begins && near.goal === 0) [near.x, near.y, near.land, near.flare, near.spot] = [want.x, want.y, want.land, want.flare, 1];
      near.goal = Math.max(near.goal, want.w);
      continue;
    }
    const pool = pools.find((p) => p.goal === 0 && p.w <= DARK);
    if (!pool) return;
    const used = pools.reduce((sum, p) => sum + Math.max(p.goal, p.w) * p.share, 0);
    pool.share = Math.min(want.w, ONE_GIVES, Math.max(0.2, ALL_GIVE - used)) / want.w;
    [pool.goal, pool.x, pool.y, pool.land, pool.flare, pool.spot] = [want.w, want.x, want.y, want.land, want.flare, 1];
  }
}

/** One step. `wants` strongest first; `charging`: the title takes a charge; `gloom`: how dark it should be. */
export function stepDesk(d: Desk, wants: readonly Want[], charging: boolean, gloom: number, now: number, dt: number): void {
  d.rises = d.rises.filter((t) => now - t < SPAN);
  d.booked = d.booked.filter((t) => t > now - 0.15);
  const take = () => {
    d.booked = d.booked.filter((t) => t > now + 0.02);
    d.rises.push(now);
  };

  if (gloom >= d.gloom) d.gloom = Math.min(gloom, d.gloom + dt * 11);
  else {
    if (!d.back && free(d, now)) {
      take();
      d.back = true;
    }
    if (d.back) d.gloom = Math.max(gloom, d.gloom - BACK * dt);
    if (d.gloom < 0.002) {
      d.gloom = 0;
      d.back = false;
      // It was one long rise: its end counts as well.
      d.rises.push(now);
    }
  }

  const dark = gloom > 0.05 || d.gloom > 0.05;
  const serves = (p: Pool, want: Want) => apart(p, want) < NEAR && p.w > want.w * 0.6 && (want.flare < 0.6 || p.spot > 0.3);
  const lacking = (want: Want) => want.w >= 0.15 && !d.pools.some((p) => serves(p, want));
  const begins = !dark && now >= d.risingUntil && ((charging && !d.charging) || wants.some(lacking)) && free(d, now);
  if (begins) {
    take();
    d.risingUntil = now + RISE;
    for (const p of d.pools) p.goal = 0;
  }
  const rising = !dark && now < d.risingUntil;

  if (charging) {
    if (rising && d.chargedIn !== d.risingUntil) [d.charging, d.chargedIn] = [true, d.risingUntil];
    if (d.charging) d.charge = Math.min(1, d.charge + dt / 0.25);
  } else {
    d.charging = false;
    d.charge = Math.max(0, d.charge - dt / 0.2);
  }

  if (rising) aim(d.pools, wants, begins);
  for (const p of d.pools) {
    if (rising) {
      // Until the rise is over none sinks: a spot between two of them would dip and flash twice.
      p.w += Math.max(0, p.goal - p.w) * ease(dt, 0.03);
      p.fed = now;
      continue;
    }
    const want = wants.find((q) => apart(p, q) < NEAR);
    const gap = now - p.fed < GAP;
    if (want) {
      p.fed = now;
      p.spot = Math.min(p.spot, Math.exp(-((apart(p.land, want.land) / 38) ** 2)));
    } else if (!gap) p.spot *= 1 - ease(dt, 0.1);
    const hold = want ? want.w : gap ? p.w : 0;
    // When the lights go out, so does what the arcs left.
    p.w += (Math.min(p.w, dark ? 0 : hold) - p.w) * ease(dt, dark ? 0.07 : 0.35);
    if (p.w < 0.004) p.w = 0;
  }
}
