/**
 * What each woodsprite wants (pure), from the art direction (Dec 9 2026) and
 * the film: the seeds come to Jake and settle on him; he swats and they
 * scatter.
 *
 * - Roam: wander a home patch from goal to goal; a weak pull home when it
 *   strays more than a patch away.
 * - Curious: when the pointer has been still (under 40 px/s) for 0.6 s within
 *   30% of the hero's width of a sprite, the nearest turns and comes over in
 *   strokes; a second may follow 1.5 s later. Never more than two.
 * - Settle: within 28 px of the pointer it stops snapping and hangs there,
 *   following slow pointer movement with a soft lag.
 * - Startle: a fast pointer (over 900 px/s) passing within 120 px: one hard
 *   snap directly away; no curiosity for 3 s.
 * - Click or tap on empty space: all flash and snap away from the point,
 *   strength falling with distance, then wander home.
 */

import { goalInPatch, inAvoid, isFree, type Point, type RoamMap } from "./layout";
import { scatterFrom, startle, type Wisp } from "./wisp";

export const CURIOUS_STILL_S = 0.6;
export const CURIOUS_SPEED = 40;
export const SETTLE_PX = 28;
export const STARTLE_SPEED = 900;
export const STARTLE_PX = 120;
const SECOND_DELAY_S = 1.5;
/** A settled one lets go when the pointer moves faster than this (px/s). */
const RELEASE_SPEED = 380;

export interface Mind {
  home: Point;
  /** Sim seconds: pick a new goal in the patch after this. */
  goalUntil: number;
  /** No curiosity before this (just startled or scattered). */
  curiousAfter: number;
  /** When it became curious (for the second one's delay). */
  curiousSince: number;
  /** 0 for the first to come, 1 for the second (it settles beside the first). */
  seat: number;
  /** Which side of the pointer the second one sits, fixed when it is seated. */
  seatSide: number;
}

export interface PointerState {
  x: number;
  y: number;
  /** Seconds the pointer has been under CURIOUS_SPEED. */
  stillFor: number;
  /** px/s */
  speed: number;
}

export function makeMind(home: Point): Mind {
  return { home, goalUntil: 0, curiousAfter: 0, curiousSince: 0, seat: 0, seatSide: 1 };
}

function goHome(w: Wisp, m: Mind, map: RoamMap, t: number, random: () => number) {
  w.mode = "roam";
  const g = goalInPatch(map, m.home, random);
  w.goalX = g.x;
  w.goalY = g.y;
  m.goalUntil = t + 4 + random() * 4;
}

/**
 * Re-decides goals and modes. Cheap; call every frame. `pointer` is the mouse
 * (or a resting finger) over the hero in canvas space, or null.
 */
export function direct(
  wisps: readonly Wisp[],
  minds: readonly Mind[],
  map: RoamMap,
  pointer: PointerState | null,
  t: number,
  random: () => number
) {
  const reach = map.width * 0.3;
  let drawn = wisps.filter((w) => w.mode === "curious" || w.mode === "settle").length;
  // A still pointer draws the nearest free one, then (1.5 s on) a second.
  if (pointer && pointer.stillFor >= CURIOUS_STILL_S && drawn < 2) {
    const firstSince = Math.min(
      Infinity,
      ...wisps.map((w, i) => (w.mode === "curious" || w.mode === "settle" ? minds[i].curiousSince : Infinity))
    );
    if (drawn === 0 || t - firstSince >= SECOND_DELAY_S) {
      let best = -1;
      let bestD = reach;
      wisps.forEach((w, i) => {
        // The far one stays in the distance: a deep-layer sprite on the cursor would break the depth.
        if (w.mode !== "roam" || w.kind === "far" || t < minds[i].curiousAfter) return;
        const d = Math.hypot(w.x - pointer.x, w.y - pointer.y);
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      });
      if (best >= 0) {
        wisps[best].mode = "curious";
        minds[best].curiousSince = t;
        minds[best].seat = drawn;
        minds[best].seatSide = wisps[best].x < pointer.x ? -1 : 1;
        wisps[best].untilSnap = Math.min(wisps[best].untilSnap, 0.25);
        drawn += 1;
      }
    }
  }

  wisps.forEach((w, i) => {
    const m = minds[i];
    if (w.mode === "flee") return;
    if (w.mode === "curious" || w.mode === "settle") {
      if (!pointer || (w.mode === "settle" && pointer.speed > RELEASE_SPEED)) {
        goHome(w, m, map, t, random);
        w.untilSnap = Math.min(w.untilSnap, 0.8);
        return;
      }
      // Hang just under the pointer's tip, the umbrella above it.
      // The second sits beside the first, on the side it came from.
      const side = m.seat === 0 ? 0 : m.seatSide;
      w.goalX = pointer.x + side * 34;
      w.goalY = pointer.y + w.bw * 0.15 + (m.seat === 0 ? 0 : 8);
      if (w.mode === "curious" && Math.hypot(w.goalX - w.x, w.goalY - w.y) < SETTLE_PX) w.mode = "settle";
      return;
    }
    const dHome = Math.hypot(w.x - m.home.x, w.y - m.home.y);
    // Strayed (a scatter, a dart): swim home in purposeful strokes until back in its patch.
    // Resting on the title, the text or the face is not allowed either: go home (always free).
    if (dHome > map.patch * 1.5 || inAvoid(map, w.x, w.y)) w.hurry = true;
    else if (dHome < map.patch * 0.8) w.hurry = false;
    if (w.hurry) {
      w.goalX = m.home.x;
      w.goalY = m.home.y;
    } else if (t >= m.goalUntil || !isFree(map, w.goalX, w.goalY)) {
      goHome(w, m, map, t, random);
    }
  });
}

/** Startles every woodsprite within STARTLE_PX of a fast pointer's path. */
export function startleNear(
  wisps: readonly Wisp[],
  minds: readonly Mind[],
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  t: number
): number {
  const fx = x1 - x0;
  const fy = y1 - y0;
  const len2 = fx * fx + fy * fy || 1;
  let n = 0;
  wisps.forEach((w, i) => {
    if (w.mode === "flee") return;
    const u = Math.max(0, Math.min(1, ((w.x - x0) * fx + (w.y - y0) * fy) / len2));
    const dx = w.x - (x0 + fx * u);
    const dy = w.y - (y0 + fy * u);
    const d = Math.hypot(dx, dy);
    if (d > STARTLE_PX) return;
    const len = Math.sqrt(len2);
    // Directly away from the path (along the swat if it passed right through).
    const ax = d > 1 ? dx / d : fx / len;
    const ay = d > 1 ? dy / d : fy / len;
    startle(w, ax, ay, 2);
    minds[i].curiousAfter = t + 3;
    n += 1;
  });
  return n;
}

/** A click or tap on empty space: everyone flashes and snaps away from it. */
export function scatterAll(wisps: readonly Wisp[], minds: readonly Mind[], x: number, y: number, width: number, t: number) {
  wisps.forEach((w, i) => {
    const dx = w.x - x;
    const dy = w.y - y;
    const d = Math.hypot(dx, dy) || 1;
    const strength = Math.max(0.5, 2 * (1 - d / (width * 0.6)));
    scatterFrom(w, dx / d, dy / d, strength);
    minds[i].curiousAfter = t + 3;
    minds[i].goalUntil = t + 4 + (i % 3);
  });
}
