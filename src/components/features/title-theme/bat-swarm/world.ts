/** What the swarm is told about the hero, what a bat can be doing, and the clock of the cave show. */
import type { Rect } from "../kit";
import type { RushPlan } from "./rush";
import type { V2, V3 } from "./skeleton";

export const enum Mode {
  Home,
  Hang,
  Land,
  Roam,
  Follow,
  Vortex,
  Burst,
  Return,
  Rush,
  /** Past the lens, behind us. */
  Gone,
}
export interface Start {
  x: number;
  y: number;
  /** Px per half wingspan. */
  size: number;
}
export interface World {
  width: number;
  height: number;
  eye: V3;
  /** Size of everything: 1 on a desktop. */
  k: number;
  title: Rect;
  painted: readonly (Start & { nose: V2 })[];
  /** Sorted by `leaves` (0..1). */
  pieces: readonly (Start & { leaves: number })[];
  /** Places to hang; the first `roost` are taken at the start. */
  holds: readonly { x: number; y: number; length: number }[];
  /** A narrow screen: the picture is on top, the words are under it. */
  phone: boolean;
  roost: number;
  /** Box of the words under the letters, and of the ratings and buttons in it: hardly anyone, and nobody, is seen there. */
  words: Rect | null;
  controls: Rect | null;
  rush: RushPlan;
}
export interface Hand {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Over him: the swarm goes round behind. */
  behind: boolean;
}
export interface Counts {
  shadows: number;
  sharp: number;
  near: number;
}
/** What the photo does with it all. */
export interface CapeState {
  gone: number;
  whole: number;
}
/** What all bats share: the hand, the clock, the show. Written by the flock, read by the flight. */
export interface Shared {
  time: number;
  hand: Hand | null;
  handZ: number;
  /** Held: they pack round the hand. */
  ball: boolean;
  followers: number;
  show: { at: number; next: number; rush: boolean } | null;
  closing: { stage: 0 | 1 | 2; at: number; next: number } | null;
}

/** Feet to the middle of a hanging bat, and its whole length, in half wingspans. */
export const FEET = 0.475;
export const LENGTH = 1;
/** Closer to the lens than this and a bat is out of focus. */
export const NEAR_Z = 260;
/** Arms of the funnel, and how far each winds round it from top to bottom (radians). An even number: the copies across the axis fall on the same arms. */
export const ARMS = 2;
export const WIND = 6.6;
/** Where the funnel stands: over the title and on into the picture, its foot on the letters. The words under them stay clear. */
export function funnelOf(W: World): { x: number; y: number; wide: number; tall: number } {
  const { top, left, width } = W.title;
  const [foot, head] = [top - (W.phone ? 2 : 10), -0.06 * W.height];
  const wide = W.phone ? width * 0.56 : W.width * 0.3;
  return { x: W.phone ? left + width / 2 : Math.max(left + width / 2, wide), y: (foot + head) / 2, wide, tall: (foot - head) / 2 };
}
/** The cave: all out, round the title, back, whole, and falling apart again (seconds after the click). */
export const SHOW = { out: 0.9, back: 2.7, backSpread: 0.85, whole: 0.75, crumble: 1.3 };
