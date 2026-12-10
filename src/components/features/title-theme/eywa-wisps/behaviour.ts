/**
 * What each woodsprite wants (pure), after the film: the seeds drift about on
 * their own, come to Jake and settle on him; he swats and they scatter.
 *
 * - Roam: swim to a goal somewhere free in the hero, hover there a while
 *   (pulsing just enough to hold its height), then pick another. They keep
 *   apart and are steered off the title, the text and the face.
 * - Curious: when the pointer has been still (under 40 px/s) for 0.6 s within
 *   30% of the hero's width of a sprite, the nearest turns and comes over,
 *   pulse by pulse; a second may follow 1.5 s later. Never more than two.
 * - Settle: beside the pointer it hangs and breathes, following slow pointer
 *   movement with a soft lag. Never on the title or the text: its seat is
 *   moved to the nearest free spot.
 * - A fast pointer (over 900 px/s) passing within 130 px: the air carries it
 *   aside and it swims away for a few quicker pulses; no curiosity for 3 s.
 * - Click or tap on empty space: all brighten and swim away from the point,
 *   more gently with distance, then roam on.
 * - Landing on the title (like the seeds settling on Jake): every 10-20 s one
 *   of the nearer sprites drifts down to a point on a letter's top edge, sets
 *   down, folds its filaments and glows brighter for 5-10 s, then lifts off on
 *   a pulse and roams on. Rarely a second lands while the first still sits.
 */

import { inAvoid, isFree, nearestFree, pickGoal, pushOff, wayBlocked, type Point, type RoamMap } from "./layout";
import { fleeFrom, type Vec, type Wisp } from "./wisp";

export const CURIOUS_STILL_S = 0.6;
export const CURIOUS_SPEED = 40;
export const SWIPE_SPEED = 900;
export const SWIPE_PX = 130;
const SECOND_DELAY_S = 1.5;
/** A settled one lets go when the pointer moves faster than this (px/s). */
const RELEASE_SPEED = 420;
/** Only the nearer ones come to the visitor: a far one on the cursor would break the depth. */
const CURIOUS_DEPTH = 0.7;

export interface Mind {
  home: Point;
  /** Sim seconds: pick a new goal after this (set when it arrives). */
  goalUntil: number;
  /** Next time to check the way to the goal is still clear. */
  checkAt: number;
  /** Has it reached its goal? */
  arrived: boolean;
  /** No curiosity before this (just fled). */
  curiousAfter: number;
  /** When it became curious (for the second one's delay). */
  curiousSince: number;
  /** 0 for the first to come, 1 for the second (it settles on the other side). */
  seat: number;
  /** Which side of the pointer it sits, fixed when it is called. */
  seatSide: number;
  /** Sitting on the title until this (or, while coming down, giving up at this). */
  perchUntil: number;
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
  return {
    home,
    goalUntil: 0,
    checkAt: 0,
    arrived: true,
    curiousAfter: 0,
    curiousSince: 0,
    seat: 0,
    seatSide: 1,
    perchUntil: 0,
  };
}

/** Landing on the title: where they may sit, and when the next one goes. Mutable; the controller owns it. */
export interface PerchPlan {
  /** Points on the letters' top edges, canvas space. Empty: nobody lands. */
  points: Point[];
  /** Sim seconds: the next landing starts after this. */
  nextAt: number;
}

export function makePerchPlan(random: () => number): PerchPlan {
  // The first one soon, so a visitor sees it.
  return { points: [], nextAt: 5 + random() * 4 };
}

const LAND_GIVE_UP_S = 30;

function onTitle(w: Wisp): boolean {
  return w.mode === "land" || w.mode === "perch";
}

/** Starts, lands and ends the sittings on the title. */
function perchTurn(wisps: readonly Wisp[], minds: readonly Mind[], plan: PerchPlan, t: number, random: () => number) {
  const sitting = wisps.filter(onTitle);
  // The title moved or went (a resize): whoever was going there roams on.
  if (!plan.points.length) {
    for (const w of sitting) w.mode = "roam";
    return;
  }
  // Rarely two at once.
  const room = sitting.length === 0 || (sitting.length === 1 && random() < 0.2);
  if (t >= plan.nextAt) {
    plan.nextAt = t + 10 + random() * 10;
    if (room) {
      const free = plan.points.filter((p) => sitting.every((s) => Math.hypot(s.goalX - p.x, s.goalY - p.y) > s.size * 1.6));
      const spot = free[Math.floor(random() * free.length)];
      // The nearest of the nearer sprites that is doing nothing else.
      let best = -1;
      let bestD = Infinity;
      wisps.forEach((w, i) => {
        if (w.mode !== "roam" || w.depth < CURIOUS_DEPTH || t < minds[i].curiousAfter || !spot) return;
        const d = Math.hypot(w.x - spot.x, w.y - spot.y);
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      });
      if (best >= 0 && spot) {
        const w = wisps[best];
        w.mode = "land";
        w.goalX = spot.x;
        // The seed sits just on the edge, its bell above the letter.
        w.goalY = spot.y - w.size * 0.06;
        minds[best].perchUntil = t + LAND_GIVE_UP_S;
      }
    }
  }
  wisps.forEach((w, i) => {
    const m = minds[i];
    if (w.mode === "land" && Math.hypot(w.goalX - w.x, w.goalY - w.y) < w.size * 0.7) {
      w.mode = "perch";
      m.perchUntil = t + 5 + random() * 5;
    } else if (onTitle(w) && t >= m.perchUntil) {
      // Lift off on the next pulse; `direct` gives it somewhere to go.
      w.mode = "roam";
      w.eager = true;
      m.arrived = true;
      m.goalUntil = t;
    }
  });
}

function drawnTo(w: Wisp): boolean {
  return w.mode === "curious" || w.mode === "settle";
}

function roamOn(w: Wisp, m: Mind, i: number, wisps: readonly Wisp[], map: RoamMap, random: () => number) {
  w.mode = "roam";
  const others: Point[] = [];
  wisps.forEach((o, j) => {
    if (j === i) return;
    others.push({ x: o.x, y: o.y }, { x: o.goalX, y: o.goalY });
  });
  const g = pickGoal(map, w, m.home, others, random);
  w.goalX = g.x;
  w.goalY = g.y;
  m.arrived = false;
  m.goalUntil = Infinity;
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
  random: () => number,
  perch?: PerchPlan
) {
  if (perch) perchTurn(wisps, minds, perch, t, random);
  const reach = map.width * (map.phone ? 0.6 : 0.3);
  let drawn = wisps.filter(drawnTo).length;
  // A still pointer draws the nearest free one, then (1.5 s on) a second.
  if (pointer && pointer.stillFor >= CURIOUS_STILL_S && drawn < 2) {
    const firstSince = Math.min(Infinity, ...wisps.map((w, i) => (drawnTo(w) ? minds[i].curiousSince : Infinity)));
    if (drawn === 0 || t - firstSince >= SECOND_DELAY_S) {
      let best = -1;
      let bestD = reach;
      wisps.forEach((w, i) => {
        if (w.mode !== "roam" || w.depth < CURIOUS_DEPTH || t < minds[i].curiousAfter) return;
        const d = Math.hypot(w.x - pointer.x, w.y - pointer.y);
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      });
      if (best >= 0) {
        const w = wisps[best];
        const first = wisps.findIndex(drawnTo);
        w.mode = "curious";
        w.eager = true;
        minds[best].curiousSince = t;
        minds[best].seat = drawn;
        // The second takes the side the first left free.
        minds[best].seatSide = first >= 0 ? -minds[first].seatSide : w.x < pointer.x ? -1 : 1;
        drawn += 1;
      }
    }
  }

  wisps.forEach((w, i) => {
    const m = minds[i];
    if (w.mode === "flee" || onTitle(w)) return;
    if (drawnTo(w)) {
      if (!pointer || (w.mode === "settle" && pointer.speed > RELEASE_SPEED)) {
        roamOn(w, m, i, wisps, map, random);
        return;
      }
      // Beside the pointer and a little under it, so the bell stands by the tip, not on it.
      const sx = pointer.x + m.seatSide * w.size * 0.62;
      const sy = pointer.y + w.size * (m.seat === 0 ? 0.3 : 0.48);
      const seat = inAvoid(map, sx, sy) ? nearestFree(map, sx, sy) : { x: sx, y: sy };
      w.goalX = seat.x;
      w.goalY = seat.y;
      const d = Math.hypot(w.goalX - w.x, w.goalY - w.y);
      if (w.mode === "curious" && d < w.size * 0.75) w.mode = "settle";
      else if (w.mode === "settle" && d > w.size * 1.9) w.mode = "curious";
      return;
    }
    const d = Math.hypot(w.goalX - w.x, w.goalY - w.y);
    if (!m.arrived && d < w.size * 0.8) {
      m.arrived = true;
      m.goalUntil = t + 3 + random() * 5;
    }
    // The title has come between it and its goal (it drifted, or was pushed): choose again.
    const cut = !m.arrived && t >= m.checkAt && !inAvoid(map, w.x, w.y) && wayBlocked(map, w, { x: w.goalX, y: w.goalY });
    if (!m.arrived && t >= m.checkAt) m.checkAt = t + 1.5;
    if (t >= m.goalUntil || cut || !isFree(map, w.goalX, w.goalY)) roamOn(w, m, i, wisps, map, random);
  });
}

/**
 * The steering push on one sprite: off the title, text, face and edges, and
 * away from another sprite closer than about two bells.
 */
export function pushOn(w: Wisp, wisps: readonly Wisp[], map: RoamMap, out: Vec) {
  pushOff(map, w.x, w.y, out);
  for (const o of wisps) {
    if (o === w) continue;
    const dx = w.x - o.x;
    const dy = w.y - o.y;
    const d = Math.hypot(dx, dy);
    const keep = (w.size + o.size) * 1.25;
    if (d >= keep || d < 0.01) continue;
    const k = (1 - d / keep) * 3.2;
    out.x += (dx / d) * k;
    out.y += (dy / d) * k;
  }
}

/** A fast pointer's path from (x0, y0) to (x1, y1): everything within SWIPE_PX of it swims away. */
export function swipeNear(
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
  const len = Math.sqrt(len2);
  let n = 0;
  wisps.forEach((w, i) => {
    const u = Math.max(0, Math.min(1, ((w.x - x0) * fx + (w.y - y0) * fy) / len2));
    const dx = w.x - (x0 + fx * u);
    const dy = w.y - (y0 + fy * u);
    const d = Math.hypot(dx, dy);
    if (d > SWIPE_PX) return;
    minds[i].curiousAfter = t + 3;
    minds[i].arrived = true;
    minds[i].goalUntil = t + 2.5;
    // Several move events of one swipe: keep the first direction.
    if (w.mode === "flee" && w.fleeLeft > 2) return;
    // Away from the path, and a little along the swat (the hand's wake).
    let ax = (d > 1 ? dx / d : 0) + (fx / len) * 0.45;
    let ay = (d > 1 ? dy / d : 0) + (fy / len) * 0.45;
    const al = Math.hypot(ax, ay) || 1;
    ax /= al;
    ay /= al;
    const close = 1 - d / SWIPE_PX;
    fleeFrom(w, ax, ay, 0.7 + 0.5 * close, (70 + 90 * close) * (0.7 + 0.3 * w.depth));
    n += 1;
  });
  return n;
}

/** A click or tap on empty space: everyone brightens and swims away from it, gently. */
export function scatterAll(wisps: readonly Wisp[], minds: readonly Mind[], x: number, y: number, width: number, t: number) {
  wisps.forEach((w, i) => {
    const dx = w.x - x;
    const dy = w.y - y;
    const d = Math.hypot(dx, dy) || 1;
    const close = Math.max(0, 1 - d / (width * 0.55));
    w.flash = 0.5 + 0.5 * close;
    fleeFrom(w, dx / d, dy / d, 0.35 + 0.65 * close, 90 * close * (0.7 + 0.3 * w.depth));
    minds[i].curiousAfter = t + 3;
    minds[i].arrived = true;
    minds[i].goalUntil = t + 2 + (i % 3) * 0.6;
  });
}
