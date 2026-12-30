/** The sticks: five in the fire, a few dry ones with snow on them in the pile, and the one in the visitor's hand. Pure. */
import { clamp, stepSpring, type Rng, type Spring } from "../kit";
import type { EmberScene } from "./layout";

export const MOST_STICKS = 12;

export interface Stick {
  x: number;
  y: number;
  angle: number;
  half: number;
  thick: number;
  skin: number;
  seed: number;
  /** How far it is burnt, from its left and its right end (shares of its length). */
  left: number;
  right: number;
  /** How hot the burning edge is, how much snow lies on it, how much of it is still there. */
  heat: number;
  snow: number;
  rest: number;
  place: "fire" | "pile" | "held" | "falling";
  slot: number;
  /** A knock: it rocks and comes to rest. */
  rock: Spring;
  /** Seconds in the fire. */
  since: number;
  vy: number;
}

/** Where a stick lies in the fire, from its middle, at scale 1: across, down, turn, half its length, behind the flames or before. */
export const SLOTS = [
  { x: -20, y: -13, angle: -0.56, half: 37, back: true },
  { x: 23, y: -12, angle: 0.62, half: 36, back: true },
  { x: 2, y: -3, angle: 0.1, half: 45, back: true },
  { x: -27, y: 4, angle: 0.2, half: 31, back: false },
  { x: 25, y: 5, angle: -0.24, half: 33, back: false },
] as const;
const PILE = [
  { x: -4, y: 4, angle: -0.06, half: 41 },
  { x: 6, y: -3, angle: 0.13, half: 37 },
  { x: -3, y: -10, angle: -0.2, half: 34 },
] as const;

const stick = (rng: Rng, half: number): Stick => ({
  x: 0, y: 0, angle: 0, half, thick: 4.1 + rng() * 1.7, skin: Math.floor(rng() * 4), seed: rng(), left: 0, right: 0, heat: 0, snow: 1, rest: 1,
  place: "pile", slot: 0, rock: { x: 0, v: 0 }, since: 0, vy: 0,
});

export function firstSticks(l: EmberScene, rng: Rng): Stick[] {
  const list: Stick[] = [];
  SLOTS.forEach((slot, i) => {
    const s = stick(rng, slot.half * l.s);
    s.thick *= l.s;
    Object.assign(s, { place: "fire", slot: i, snow: 0, heat: 0.8, since: 60, left: 0.34 + rng() * 0.3, right: 0.16 + rng() * 0.34 });
    list.push(s);
  });
  PILE.forEach((_, i) => list.push(dry(l, rng, i)));
  return list;
}

/** A dry stick on the pile. */
export function dry(l: EmberScene, rng: Rng, slot: number): Stick {
  const at = PILE[slot];
  const s = stick(rng, at.half * l.s);
  s.thick *= l.s;
  s.slot = slot;
  Object.assign(s, pilePlace(l, slot));
  return s;
}

export const PILE_SLOTS = PILE.length;
export const pilePlace = (l: EmberScene, slot: number) => ({ x: l.pile.x + PILE[slot].x * l.s, y: l.pile.y + PILE[slot].y * l.s, angle: PILE[slot].angle + (l.beside ? 0.16 : 0.04) });
export const firePlace = (l: EmberScene, slot: number) => ({ x: l.fire.x + SLOTS[slot].x * l.s, y: l.fire.y + SLOTS[slot].y * l.s, angle: SLOTS[slot].angle });

/** The stick of the pile under a point, the upper ones first. */
export function stickAt(list: readonly Stick[], x: number, y: number, slack: number): Stick | null {
  let best: Stick | null = null;
  for (const s of list) {
    if (s.place !== "pile") continue;
    const [c, n] = [Math.cos(s.angle), Math.sin(s.angle)];
    const [dx, dy] = [x - s.x, y - s.y];
    const along = Math.max(0, Math.abs(dx * c + dy * n) - s.half);
    const across = Math.max(0, Math.abs(dy * c - dx * n) - s.thick);
    if (Math.hypot(along, across) <= slack && (!best || s.slot > best.slot)) best = s;
  }
  return best;
}

export interface StickAir {
  /** How strongly the fire burns, how much air the coals get. */
  flame: number;
  air: number;
  /** The hand that holds one. */
  hand: { x: number; y: number } | null;
}

export interface StickEvents {
  caught: Stick[];
  landed: Stick[];
}

export function stepSticks(l: EmberScene, list: Stick[], a: StickAir, dt: number): StickEvents {
  const events: StickEvents = { caught: [], landed: [] };
  for (let i = list.length - 1; i >= 0; i--) {
    const s = list[i];
    stepSpring(s.rock, 0, dt, 3.4, 0.28);
    const soft = 1 - Math.exp(-dt * 11);
    if (s.place === "held" && a.hand) {
      const was = s.x;
      s.x += (a.hand.x - s.x) * (1 - Math.exp(-dt * 22));
      s.y += (a.hand.y - s.y) * (1 - Math.exp(-dt * 22));
      s.angle += (clamp((s.x - was) / Math.max(dt, 0.004) / 2600, -0.5, 0.5) - 0.1 - s.angle) * soft * 0.6;
      s.snow = Math.max(0, s.snow - dt * 1.2);
      continue;
    }
    if (s.place === "pile") {
      const at = pilePlace(l, s.slot);
      s.x += (at.x - s.x) * soft;
      s.y += (at.y - s.y) * soft;
      s.angle += (at.angle - s.angle) * soft;
      s.rest = Math.min(1, s.rest + dt * 0.8);
      s.snow = Math.min(1, s.snow + dt * 0.03);
      continue;
    }
    const at = firePlace(l, s.slot);
    s.x += (at.x - s.x) * soft;
    s.angle += (at.angle - s.angle) * soft;
    if (s.place === "falling") {
      s.vy += 900 * l.s * dt;
      s.y += s.vy * dt;
      if (s.y >= at.y) {
        s.y = at.y;
        s.place = "fire";
        s.since = 0;
        s.rock.v = 1.6;
        events.landed.push(s);
      }
      continue;
    }
    s.y += (at.y - s.y) * soft;
    const was = s.since;
    s.since += dt;
    s.snow = Math.max(0, s.snow - dt * 0.9);
    // It smokes first, then catches at the edge nearest the coals and burns along.
    if (was < 1.5 && s.since >= 1.5) events.caught.push(s);
    const lit = clamp((s.since - 1.3) / 1.2, 0, 1);
    const hot = lit * clamp(0.35 + 0.5 * a.flame + 0.75 * a.air, 0, 1.5);
    s.heat += (hot - s.heat) * (1 - Math.exp(-dt * 2.4));
    const eats = dt * lit * (0.0035 + 0.006 * a.air + (s.since < 9 ? 0.03 : 0));
    if (s.left + s.right < 1.25) {
      s.left += eats * (0.7 + 0.6 * s.seed);
      s.right += eats * (1.3 - 0.6 * s.seed);
    }
  }
  return events;
}

/** The slot of the stick that has burnt longest: a new one takes its place, and what is left of it falls to coals. */
export function oldest(list: readonly Stick[], front: boolean): number {
  let [slot, most] = [3, -1];
  for (const s of list) {
    if (s.place !== "fire" || SLOTS[s.slot].back === front) continue;
    if (s.left + s.right + s.since * 0.002 > most) [slot, most] = [s.slot, s.left + s.right + s.since * 0.002];
  }
  return slot;
}
