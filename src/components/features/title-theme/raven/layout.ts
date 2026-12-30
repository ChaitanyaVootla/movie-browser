/** Where the raven can stand: the letter tops, the throne; how big it is; and its ways through the picture. Pure but for `measure`. */
import { clamp, lerp, type Point, type Rect } from "../kit/geometry";
import { NAVBAR_PX } from "../kit/hero-dom";
import { fromPicture, type PictureView } from "../kit/picture";
import type { LogoLedge } from "../kit/ledge";
import { STANDS, TALL } from "./blades";
import type { Knot, Spot } from "./flight";

/** The eye's distance before the picture, px. */
export const FAR = 1100;

export interface Perch extends Spot {
  on: "letter" | "throne";
  /** How he stands there: into the picture, a little towards us; full face where letters rise beside him. */
  yaw: number;
}

export interface Stage {
  width: number;
  height: number;
  phone: boolean;
  /** Standing height of the raven, px. */
  unit: number;
  perches: Perch[];
  /** Where it starts. */
  first: number;
  ink: Rect | null;
  /** The photo, when the hero shows the one with the throne. */
  view: PictureView | null;
}

/** Pure: thin strokes on a small title leave holes in its top edge; closes those between two even ends. */
export function closeGaps(tops: Float32Array, px: number, widest: number): Float32Array {
  const out = tops.slice();
  let last = -1;
  for (let i = 0; i < out.length; i++) {
    if (!Number.isFinite(out[i])) continue;
    if (last >= 0 && i - last > 1 && (i - last) * px <= widest && Math.abs(out[i] - out[last]) * px <= 2) for (let k = last + 1; k < i; k++) out[k] = lerp(out[last], out[i], (k - last) / (i - last));
    last = i;
  }
  return out;
}

/**
 * Pure: standing places on the letters, from the logo's top edge (one value per column of
 * `ink`). A place is a level run wide enough for a foot with nothing taller close beside it.
 */
export function letterPerches(edge: Float32Array, ink: Rect, unit: number): Point[] {
  const n = edge.length;
  if (n < 4) return [];
  const px = ink.width / n;
  const tops = closeGaps(edge, px, ink.width * 0.12);
  // A small title on a phone has narrow tops: his toes close round them.
  const half = Math.max(1, Math.round(Math.min(unit * 0.055, ink.width * 0.016) / px));
  const level = (unit * 0.045) / px;
  const side = Math.round((unit * 0.1) / px);
  const wall = (unit * 0.16) / px;
  const good = (x: number): boolean => {
    for (let k = x - half; k <= x + half; k++) if (!(Math.abs(tops[k] - tops[x]) <= level)) return false;
    for (let k = Math.max(0, x - side); k <= Math.min(n - 1, x + side); k++) if (tops[k] < tops[x] - wall) return false;
    return true;
  };
  const apart = (unit * 0.42) / px;
  const out: Point[] = [];
  for (let x = half; x < n - half; x++) {
    if (!Number.isFinite(tops[x]) || !good(x)) continue;
    let end = x;
    while (end + 1 < n - half && good(end + 1) && end - x < apart) end++;
    const mid = Math.round((x + end) / 2);
    const at = { x: ink.left + (mid + 0.5) * px, y: ink.top + tops[mid] * px };
    const last = out[out.length - 1];
    if (!last || Math.hypot(at.x - last.x, at.y - last.y) >= apart * px) out.push(at);
    x = end;
  }
  return out;
}

/** Pure: how far the letters rise above `at` on each side of it, within `reach` px. */
export function besideHeight(edge: Float32Array, ink: Rect, at: Point, reach: number): { left: number; right: number } {
  const px = ink.width / edge.length;
  const out = { left: 0, right: 0 };
  edge.forEach((top, i) => {
    const d = ink.left + (i + 0.5) * px - at.x;
    if (!Number.isFinite(top) || Math.abs(d) > reach) return;
    const side = d < 0 ? "left" : "right";
    out[side] = Math.max(out[side], at.y - ink.top - top * px);
  });
  return out;
}

/** Pure: along the top of a box, when the letters cannot be read. */
export const boxPerches = (ink: Rect): Point[] => [0.12, 0.35, 0.62, 0.86].map((s) => ({ x: ink.left + ink.width * s, y: ink.top + ink.height * 0.02 }));

/** Pure: nearest perch to a point, leaving out `not`. */
export function nearestPerch(perches: readonly Spot[], x: number, y: number, not = -1): number {
  let best = -1;
  let least = Infinity;
  perches.forEach((p, i) => {
    const d = Math.hypot(p.x - x, (p.y - y) * 0.8);
    if (i !== not && d < least) {
      least = d;
      best = i;
    }
  });
  return best;
}

/** Lays the stage. `share` is where along the title it starts, `size` a multiplier. */
export function layStage(ledge: LogoLedge, view: PictureView | null, share: number, size: number): Stage | null {
  const { width, height, phone, ink, tops } = ledge;
  if (!ink || height < 200) return null;
  const roof = phone ? 8 : NAVBAR_PX + 4;
  const wish = clamp(height * 0.236, 88, 150) * size;
  const places = (unit: number): Point[] => (tops ? letterPerches(tops, ink, unit) : []);
  let letters = places(wish);
  if (!letters.length) letters = boxPerches(ink);
  // Near the wished place, but where he can stand at his full height: his head stays under the navbar.
  const room = (p: Point) => (p.y - roof) / 0.92;
  const cost = (p: Point) => Math.abs(p.x - ink.left - ink.width * share) / ink.width + 2.5 * Math.max(0, 0.9 - room(p) / wish);
  const start = letters.reduce((a, b) => (cost(b) < cost(a) ? b : a));
  const unit = Math.round(Math.min(wish, Math.max(72, room(start))));
  const fits = (p: Point) => p.x > unit * 0.45 && p.x < width - unit * 0.5 && p.y - unit * 0.9 > roof - (phone ? 4 : 34);
  const settled = (p: Point): Perch => {
    const left = p.x > ink.left + ink.width * 0.4;
    const beside = tops ? besideHeight(tops, ink, p, unit * 0.4) : { left: 0, right: 0 };
    const perch: Perch = { ...p, z: 0, on: "letter", yaw: left ? Math.PI + 0.42 : -0.42 };
    if ((left ? beside.left : beside.right) <= unit * 0.3) return perch;
    // Letters rise beside him: further out, and turned so that he does not cover them.
    const x = left ? Math.min(p.x + unit * 0.16, ink.left + ink.width - 3) : Math.max(p.x - unit * 0.16, ink.left + 3);
    return { ...perch, x, yaw: left ? Math.PI * 1.5 - 0.22 : -Math.PI / 2 + 0.22 };
  };
  const perches: Perch[] = letters.filter((p) => p === start || (fits(p) && p.y < ink.top + ink.height * 0.62)).map(settled);
  const first = Math.max(0, nearestPerch(perches, start.x, start.y));
  if (view) {
    for (const [px, py] of STANDS) {
      const p = fromPicture(view, px, py);
      // Not in front of the title.
      if (fits(p) && !(p.x < ink.left + ink.width + unit * 0.4 && p.y > ink.top - 6)) perches.push({ ...p, z: 0, on: "throne", yaw: p.x > width * (phone ? 0.5 : 0.66) ? Math.PI + 0.42 : -0.42 });
    }
  }
  return { width, height, phone, unit, perches, first, ink, view };
}

/** A point given as it is seen, at depth z. */
export const seenAt = (s: { width: number; height: number }, x: number, y: number, z: number): Spot => {
  const k = 1 - z / FAR;
  return { x: s.width / 2 + (x - s.width / 2) * k, y: s.height / 2 + (y - s.height / 2) * k, z };
};
/** How a place in the room is seen: position and scale. */
export const seen = (s: { width: number; height: number }, p: Spot): Point & { scale: number } => {
  const k = 1 / (1 - p.z / FAR);
  return { x: s.width / 2 + (p.x - s.width / 2) * k, y: s.height / 2 + (p.y - s.height / 2) * k, scale: k };
};

/** A step to a place close by: up, over, down. */
export function shortWay(from: Spot, to: Spot, unit: number): Knot[] {
  const d = Math.hypot(to.x - from.x, to.y - from.y);
  const ms = Math.round(430 + Math.min(900, d * 1.15));
  const top = Math.min(from.y, to.y) - unit * (0.2 + Math.min(0.5, d / 900));
  const k = (t: number, x: number, y: number, z: number): Knot => ({ t, x: lerp(from.x, to.x, x), y, z: lerp(from.z, to.z, x) + z });
  if (d < unit * 1.4) return [{ ...from, t: 0 }, k(ms * 0.46, 0.45, top, unit * 0.18), { ...to, t: ms }];
  return [{ ...from, t: 0 }, k(ms * 0.26, 0.2, lerp(from.y, top, 0.75), unit * 0.3), k(ms * 0.6, 0.62, top, unit * 0.55), { ...to, t: ms }];
}

/**
 * The great round: over the title, across in front of the blades with a wing past the lens,
 * round behind the tall swords and down on `to`.
 */
export function greatRound(s: Stage, from: Spot, to: Perch): Knot[] {
  const { width: w, height: h, unit: u } = s;
  const at = (px: number): number => (s.view ? s.view.x + px * s.view.scale : w * (0.2 + 0.6 * (px / 1280)));
  const [left, middle, right] = [at(TALL.left), at(TALL.middle), at(TALL.right)];
  const low = s.view ? s.view.y + TALL.foot * s.view.scale : h * 0.45;
  const see = (t: number, x: number, y: number, z: number): Knot => ({ ...seenAt(s, x, y, z), t });
  const near = s.phone ? 520 : 730;
  const behind = clamp(low - u * 0.12, u * 0.95, h * 0.62);
  const from0 = seen(s, from);
  const out = right < w - u * 0.7 ? Math.min(w - u * 0.5, right + u * 1.3) : w + u * 0.35;
  const way: Knot[] = [
    { ...from, t: 0 },
    { x: from.x + Math.sign(middle - from.x) * u * 0.42, y: from.y - u * (from.y > u * 1.9 ? 0.36 : 0.1), z: from.z + 70, t: 330 },
    see(860, lerp(from0.x, middle, 0.42), lerp(from0.y, h * 0.55, 0.45), 300),
    see(1360, lerp(middle, right, 0.1), h * (s.phone ? 0.52 : 0.68), near),
    see(1850, lerp(right, out, 0.35), h * (s.phone ? 0.44 : 0.6), 230),
    see(2330, out, lerp(h * 0.5, behind, 0.7), -130),
    see(2850, lerp(right, middle, 0.2), behind - u * 0.1, -360),
    see(3480, lerp(middle, left, 0.45), behind - u * 0.16, -400),
  ];
  const seenTo = seen(s, to);
  // In from the side he comes round on; on the throne from the left, on the letters from the throne.
  const side = to.on === "throne" ? -1 : Math.sign(left - to.x) || 1;
  const turn = to.on === "throne" ? Math.max(u * 0.5, left - u * 0.75) : lerp(left, seenTo.x, 0.22);
  way.push(see(4020, turn, lerp(behind, seenTo.y, 0.35), -190));
  const gap = Math.hypot(turn - seenTo.x, 0);
  const last = 4020 + clamp(gap * 1.5, 520, 900);
  // From a little below: he swings up onto it.
  way.push({ x: to.x + side * u * 0.86, y: to.y + u * 0.2, z: to.z - 26, t: last });
  way.push({ x: to.x, y: to.y, z: to.z, t: last + 430 });
  return way;
}
