/**
 * One sling-ring portal's life, pure and time-driven (seconds):
 *
 *   arc    a spark arc whips round a small circle 2 to 3 times, faster each turn
 *          (as the hand circles), throwing sparks off its head, then closes (1.6..2 s)
 *   widen  the closed circle widens to full size, eased, with a soft settle (0.8 s);
 *          the cold place inside opens with it, a beat behind
 *   open   it turns steadily, sheds sparks, its edge wavers (12..18 s)
 *   close  it narrows to nothing, eased (0.9 s)
 *   point  a point of light that fades (0.55 s), then it is gone
 *
 * A circle the visitor drew skips the arc (they drew it) and widens from 80%.
 * `lookOf` says what to draw at a moment; the drawing and the sparks are elsewhere.
 */

import { clamp } from "../kit/geometry";
import type { Rng } from "../kit/rng";

export type PortalPhase = "arc" | "widen" | "open" | "close" | "point" | "gone";

/** The spin-up's length for a number of turns, s (2 turns 1.6 s, 3 turns 2 s). */
export function arcDuration(turns: number): number {
  return 0.8 + 0.4 * turns;
}
export const WIDEN_S = 0.8;
export const CLOSE_S = 0.9;
export const POINT_S = 0.55;
/** The arc's circle, a share of the full radius (it grows to ARC_END_SHARE over the spin-up). */
export const ARC_SHARE = 0.3;
export const ARC_END_SHARE = 0.36;
/** How many places are seen through the ring (one per opening). */
export const ENV_COUNT = 3;
/** Turning speed, rad/s. */
export const SPIN = 2.4;

export interface Ember {
  /** Angle offset, rad. */
  phi: number;
  /** Radius offset, share of the radius. */
  dr: number;
  /** Arc length, rad. */
  len: number;
  /** Speed factor on the ring's spin. */
  speed: number;
  /** Brightness bucket 0 (dim) .. 2 (white-hot). */
  heat: number;
}

export interface Portal {
  id: number;
  x: number;
  y: number;
  /** Full radius, px. */
  r: number;
  /** +1 = clockwise on screen, -1 = counter-clockwise. */
  spin: 1 | -1;
  phase: PortalPhase;
  /** When the phase began (s). */
  t0: number;
  /** How long it stays open (s). */
  openFor: number;
  /** The radius share the widen starts from. */
  from: number;
  /** The radius when the close began (px). */
  closeFrom: number;
  /** Where the arc starts, rad. */
  a0: number;
  /** The ring's rotation, rad (advanced by `stepPortal`). */
  angle: number;
  /** Turns of the spin-up (2..3) and its length (s). */
  turns: number;
  arcFor: number;
  /** Which place shows inside (0..ENV_COUNT-1). */
  env: number;
  embers: Ember[];
  /** Opened by the visitor (a drawn circle, a click, a tap). */
  byVisitor: boolean;
}

export interface PortalLook {
  /** The ring's radius now, px. */
  radius: number;
  /** How much of the inside shows (0..1 of the radius). */
  aperture: number;
  /** The arc drawn, rad, trailing behind `head` (2π = a closed ring). */
  sweep: number;
  /** The arc's running head, rad (the ring's rotation once closed). */
  head: number;
  /** The ring's brightness 0..1. */
  heat: number;
  /** A point of light at the centre 0..1 (opening spark and the close). */
  point: number;
  /** Spark shedding 0..1. */
  shed: number;
  /** How open it is, for the light it throws (0..1). */
  open: number;
}

export const easeInOutSine = (u: number): number => 0.5 - 0.5 * Math.cos(Math.PI * clamp(u, 0, 1));
export const easeInOutCubic = (u: number): number => {
  const x = clamp(u, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
};
/** Eases out with a small overshoot that settles back to exactly 1 (no pop, a soft give). */
export const easeOutSettle = (u: number): number => {
  const x = clamp(u, 0, 1);
  return 1 - (1 - x) ** 3 + 0.07 * Math.sin(Math.PI * x) * x * x;
};

/**
 * The embers that make the rim: evenly spaced (a small jitter), even lengths and
 * near-equal speeds, so the rim keeps a steady thickness and density all the way
 * round instead of bunching into lumps; the heats interleave for the same reason.
 */
export function makeEmbers(rng: Rng, n = 72): Ember[] {
  const out: Ember[] = [];
  const gap = (Math.PI * 2) / n;
  for (let i = 0; i < n; i++) {
    out.push({
      phi: i * gap + (rng() - 0.5) * gap * 0.5,
      dr: (rng() - 0.5) * 0.06,
      len: 0.2 + rng() * 0.1,
      speed: 0.94 + rng() * 0.12,
      heat: (i + (rng() < 0.25 ? 1 : 0)) % 3,
    });
  }
  return out;
}

export interface NewPortal {
  id: number;
  x: number;
  y: number;
  r: number;
  spin: 1 | -1;
  now: number;
  openFor: number;
  byVisitor: boolean;
  /** A drawn circle skips the arc. */
  drawn?: boolean;
  /** The place inside [0]. */
  env?: number;
}

export function createPortal(o: NewPortal, rng: Rng): Portal {
  const turns = 2 + rng();
  return {
    id: o.id,
    x: o.x,
    y: o.y,
    r: o.r,
    spin: o.spin,
    phase: o.drawn ? "widen" : "arc",
    t0: o.now,
    openFor: o.openFor,
    from: o.drawn ? 0.8 : ARC_END_SHARE,
    closeFrom: o.r,
    a0: rng() * Math.PI * 2,
    angle: rng() * Math.PI * 2,
    turns,
    arcFor: arcDuration(turns),
    env: (((o.env ?? 0) % ENV_COUNT) + ENV_COUNT) % ENV_COUNT,
    embers: makeEmbers(rng),
    byVisitor: o.byVisitor,
  };
}

/** What to draw at `now` (pure; does not advance the phase). */
export function lookOf(p: Portal, now: number): PortalLook {
  const u = (d: number) => clamp((now - p.t0) / d, 0, 1);
  switch (p.phase) {
    case "arc": {
      const k = u(p.arcFor);
      return {
        radius: p.r * (ARC_SHARE + (ARC_END_SHARE - ARC_SHARE) * k),
        aperture: 0,
        sweep: arcTail(k),
        head: arcHead(p, k),
        heat: 0.7 + 0.3 * k,
        point: 0.5 * k,
        shed: 0.55 + 0.45 * k,
        open: 0.25 * k,
      };
    }
    case "widen": {
      const k = u(WIDEN_S);
      const e = easeOutSettle(k);
      return {
        radius: p.r * (p.from + (1 - p.from) * e),
        aperture: easeInOutSine((k - 0.12) / 0.88),
        sweep: Math.PI * 2,
        head: p.angle,
        heat: 1,
        point: 0.5 * (1 - k),
        shed: 0.6 + 0.4 * k,
        open: 0.25 + 0.75 * easeInOutSine(k),
      };
    }
    case "open": {
      const t = now - p.t0;
      return { radius: p.r * (1 + 0.012 * Math.sin(t * 1.3 + p.a0)), aperture: 1, sweep: Math.PI * 2, head: p.angle, heat: 1, point: 0, shed: 1, open: 1 };
    }
    case "close": {
      const k = u(CLOSE_S);
      const e = easeInOutCubic(k);
      return {
        radius: p.closeFrom * (1 - e),
        aperture: 1 - easeInOutSine(k * 1.4),
        sweep: Math.PI * 2,
        head: p.angle,
        heat: 1,
        point: 0.8 * easeInOutSine((k - 0.5) / 0.5),
        shed: 0.8 * (1 - k),
        open: 1 - e,
      };
    }
    case "point": {
      const k = u(POINT_S);
      return { radius: 0, aperture: 0, sweep: 0, head: p.angle, heat: 0, point: 0.8 * (1 - k) ** 2, shed: 0, open: 0 };
    }
    default:
      return { radius: 0, aperture: 0, sweep: 0, head: p.angle, heat: 0, point: 0, shed: 0, open: 0 };
  }
}

/**
 * The spin-up's head at progress k (0..1): `turns` full turns, accelerating
 * (angular speed rises from 0.35x to 1.65x the mean), in the spin direction.
 */
export function arcHead(p: Pick<Portal, "a0" | "spin" | "turns">, k: number): number {
  const x = clamp(k, 0, 1);
  return p.a0 + p.spin * p.turns * Math.PI * 2 * (0.35 * x + 0.65 * x * x);
}

/** The spin-up's trailing arc at progress k: a short comet tail that grows to close the ring over the last third. */
export function arcTail(k: number): number {
  return 0.9 + (Math.PI * 2 - 0.9) * easeInOutSine((k - 0.62) / 0.38);
}

/** Advances the rotation and the phase. Returns the look for this frame. */
export function stepPortal(p: Portal, now: number, dt: number): PortalLook {
  // After the spin-up the ring slows from the hand's speed to its steady turn.
  const widenU = p.phase === "widen" ? clamp((now - p.t0) / WIDEN_S, 0, 1) : 1;
  const turn = p.phase === "arc" ? 0 : p.phase === "close" ? 1.6 : 1 + 4 * (1 - widenU) ** 2;
  p.angle += p.spin * SPIN * turn * dt;
  const age = now - p.t0;
  if (p.phase === "arc" && age >= p.arcFor) {
    // The closed ring keeps turning from where the head stopped.
    p.angle = arcHead(p, 1);
    enter(p, "widen", p.t0 + p.arcFor);
  }
  else if (p.phase === "widen" && age >= WIDEN_S) enter(p, "open", p.t0 + WIDEN_S);
  else if (p.phase === "open" && age >= p.openFor) closePortal(p, p.t0 + p.openFor);
  else if (p.phase === "close" && age >= CLOSE_S) enter(p, "point", p.t0 + CLOSE_S);
  else if (p.phase === "point" && age >= POINT_S) enter(p, "gone", p.t0 + POINT_S);
  return lookOf(p, now);
}

function enter(p: Portal, phase: PortalPhase, at: number): void {
  p.phase = phase;
  p.t0 = at;
}

/** Starts the close from wherever it is (a no-op once closing). */
export function closePortal(p: Portal, now: number): void {
  if (p.phase === "close" || p.phase === "point" || p.phase === "gone") return;
  p.closeFrom = Math.max(1, lookOf(p, now).radius);
  enter(p, "close", now);
}

/** Opening or open: a click closes it, the pointer can strike its edge. */
export function isLive(p: Portal): boolean {
  return p.phase === "arc" || p.phase === "widen" || p.phase === "open";
}

/** The ring's wavering edge: radius at angle θ and time t, a share around 1. */
export function wobble(theta: number, t: number, seed: number): number {
  return (
    1 +
    0.011 * Math.sin(3 * theta + 1.7 * t + seed) +
    0.008 * Math.sin(5 * theta - 2.3 * t + seed * 1.7) +
    0.006 * Math.sin(11 * theta + 3.1 * t + seed * 2.3)
  );
}

/** Puts a portal straight into its open state (reduced motion, the composed still, shoot hooks). */
export function openNow(p: Portal, now: number): void {
  p.phase = "open";
  p.t0 = now;
}
