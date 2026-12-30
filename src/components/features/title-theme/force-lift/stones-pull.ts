/** Where the pull wants a stone right now: round the carried thing, in the ring round the title, or up beside a letter. Pure. */
import type { Point } from "../kit";
import { SHEET, type Act } from "./acts";
import type { Letter } from "./letters";
import type { Stone } from "./matter";
import type { Scene } from "./scene";

export interface Pullers {
  s: Scene;
  clock: number;
  act: Act | null;
  /** Seconds into the act. */
  t: number;
  letters: readonly Letter[];
  hand: Letter | null;
  /** The globe of water while something holds it up. */
  globe: { x: number; y: number; r: number } | null;
  dabble: Point | null;
}

/** Null: nothing pulls at it. Also says on which side of the letters it flies. */
export function stoneTarget(q: Stone, i: number, n: number, { s, clock, act, t, letters, hand, globe, dabble }: Pullers): { x: number; up: number } | null {
  const u = s.unit;
  const lead = act && act.kind !== "sheet" ? letters[act.i] : null;
  const phase = q.seed * 6.283;
  q.near = false;
  if (hand && Math.abs(q.hx - hand.hx) < 190 * u) {
    // They trail after what is carried, at their own distance.
    const a = clock * (0.8 + 0.7 * q.seed) + phase;
    q.near = Math.sin(a) > 0;
    const far = (hand.hw + (14 + 34 * q.seed) * u) * Math.cos(a);
    return { x: hand.hx + hand.x + far, up: Math.max(4, q.ground - (hand.hy + hand.y + hand.hh * (0.55 + 0.5 * Math.sin(a)) + 12 * u)) };
  }
  if (globe && Math.abs(q.hx - globe.x) < 230 * u) {
    const a = clock * (1.1 + 0.8 * q.seed) + phase;
    q.near = Math.sin(a) > 0;
    return { x: globe.x + (globe.r + (10 + 26 * q.seed) * u) * Math.cos(a), up: Math.max(3, q.ground - globe.y + (globe.r * 0.7 + 8 * u) * Math.sin(a)) };
  }
  if (act?.kind === "gyre" && t > q.wait && t < 2.9) {
    // One slow ring of stones round the whole title.
    const a = (i / n) * 6.283 + (t - 1.2) * 1.15;
    q.near = Math.sin(a) < 0;
    return { x: s.ink.left + s.ink.width * (0.5 + 0.56 * Math.cos(a)), up: q.ground - (s.ink.top + s.ink.height * (0.5 + 0.13 * Math.sin(a * 2 + phase)) + Math.sin(a) * 62 * u) };
  }
  if (act?.kind === "sheet" && t > 0.5 + q.wait && t < SHEET.drop + 0.35 * q.seed) return { x: q.hx, up: (30 + 70 * q.seed) * u };
  if (lead && act) {
    const away = Math.abs(q.hx - lead.hx) / (act.kind === "alone" ? 1 : 3.4);
    const until = act.kind === "alone" ? 1.95 : 2.5 + 0.4 * q.seed;
    if (away < 46 * u && t > 0.25 + q.wait + (act.kind === "wave" ? away / (260 * u) : 0) && t < until) return { x: q.hx + 5 * Math.sin(clock + phase) * u, up: (act.kind === "alone" ? 12 + 26 * q.seed : 18 + 62 * q.seed) * u + 2 * Math.sin(clock * 2.1 + phase) };
  }
  if (dabble && Math.abs(q.hx - dabble.x) < 60 * u) return { x: q.hx, up: (10 + 22 * q.seed) * u + 2 * Math.sin(clock * 2 + phase) };
  return null;
}
