/** Where the cymbal hangs and how far the still moves aside for it (pure). */
import { clamp, type Rect } from "../kit/geometry";
import { hung, type Basis, type Vec3 } from "./swing";

export interface Stand {
  /** The middle of the plate and its radius, css px. */
  x: number;
  y: number;
  r: number;
  at: Basis;
  /** Where the three lamps shine on it at rest: to its right, towards us, off it (half way between lamp and eye). */
  lamps: readonly Vec3[];
  /** How far the still goes to the right, css px. */
  shift: number;
}

/** On a desktop the still is this wide and stands at the right end of the hero; his left hand is at HAND of it. */
const STILL = 960;
const HAND = 0.42;
/** So far it can go before his right cymbal leaves the hero, or, with little room, before he does. */
const ASIDE = 192;
const FAR_ASIDE = 330;

const FRONT: readonly Vec3[] = [[-0.035, 0.19, 0.98], [0.57, 0.387, 0.72], [-0.62, 0.42, 0.66]];
const BACK: readonly Vec3[] = [[0.03, -0.2, 0.98], [0.6, 0.12, 0.79], [-0.6, 0.12, 0.79]];

export function stand(width: number, ink: Rect, phone: boolean): Stand {
  const w = ink.width;
  const x = ink.left + w / 2;
  // On a phone it rises from below like a sun, the title on its far side.
  if (phone) return { x, y: ink.top + 0.94 * w, r: 1.62 * w, at: hung(0.65, -0.05), lamps: BACK, shift: 0 };
  const hand = width - STILL * (1 - HAND);
  const room = x + 1.1 * w;
  if (hand + ASIDE >= room) {
    // The whole left side: bell above the title, his hand just clear of the edge.
    const shift = clamp(room - hand, 0, ASIDE);
    const r = clamp(hand + shift - x, 1.17 * w, 1.28 * w);
    return { x, y: ink.top - 0.27 * w, r, at: hung(Math.asin(Math.min(0.98, (0.89 * w) / r)), -0.09), lamps: FRONT, shift };
  }
  // Little room: seen from above, just big enough for the title, and he steps aside.
  return { x, y: ink.top + 0.41 * w, r: 0.66 * w, at: hung(1.35, -0.06), lamps: BACK, shift: clamp(x + 0.67 * w - hand, 0, FAR_ASIDE) };
}
