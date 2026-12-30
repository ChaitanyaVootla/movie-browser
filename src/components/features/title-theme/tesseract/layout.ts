/** Where the cube hangs, how big it is, where space is torn at rest, and where the people begin. Pure. */
import { circleHitsRect, clamp, type Circle, type Point, type Rect } from "../kit/geometry";

export const PICTURE_NAME = "yabUneBaMmB814L0NagN0jbF8v3";
/** The people in it, once round (shares of the picture): Hawkeye, Hulk, Romanoff, Fury, Rogers, and the right side. */
export const PEOPLE: readonly (readonly [u: number, v: number])[] = [
  [0.462, 1.02], [0.492, 0.8], [0.455, 0.68], [0.484, 0.5], [0.512, 0.36], [0.56, 0.33], [0.535, 0.25], [0.55, 0.12], [0.6, 0.09], [0.655, 0.04], [0.7, -0.02], [1.02, -0.02], [1.02, 1.02],
];
/** Half the silhouette of a turning cube, in edges (the corners reach a little further, for a moment). */
export const REACH = 0.86;
/** How far space is open round the cube, in reaches. */
export const HALO = 1.2;
const NAVBAR = 64;

export interface Hero {
  width: number;
  height: number;
  phone: boolean;
  /** The drawn title. */
  ink: Rect | null;
  /** The whole picture as it lies on the page (its box may cut it). */
  photo: Rect;
  /** What of it is to be seen. */
  shown: Rect;
  /** The page's own words and buttons. */
  rows: readonly Rect[];
  /** Height of the page's fade over the lower end of the picture. */
  fade: number;
  /** From the text column to the hero's corner. */
  corner: Point;
}

/** One piece of the opening: a line whose half width runs from `a` to `b`. */
export interface Tear {
  from: Point;
  to: Point;
  a: number;
  b: number;
}

export interface Scene extends Hero {
  /** Its place (middle), its edge and its reach, px. */
  x: number;
  y: number;
  edge: number;
  reach: number;
  /** Where its middle may be carried. */
  walls: { left: number; right: number; top: number; bottom: number };
  /** Opened: its middle and how much it grows. */
  open: { x: number; y: number; grow: number };
  people: readonly Point[];
  /** Where space is open when nothing happens: round the cube, and in one great sweep behind the title. */
  round: readonly Tear[];
  sweep: readonly Tear[];
}

/** Px from a point to the outline, negative inside it. */
export function toOutline(x: number, y: number, outline: readonly Point[]): number {
  let near = Infinity;
  let inside = false;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const [a, b] = [outline[j], outline[i]];
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const t = clamp(((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    near = Math.min(near, Math.hypot(x - a.x - dx * t, y - a.y - dy * t));
    if (a.y > y !== b.y > y && x < a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x)) inside = !inside;
  }
  return inside ? -near : near;
}

/** Px a point lies inside a tear, negative outside. */
export function toTear(x: number, y: number, t: Tear): number {
  const [dx, dy] = [t.to.x - t.from.x, t.to.y - t.from.y];
  const k = clamp(((x - t.from.x) * dx + (y - t.from.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return t.a + (t.b - t.a) * k - Math.hypot(x - t.from.x - dx * k, y - t.from.y - dy * k);
}

/** The biggest free place nearest to the wanted one; smaller when nothing fits, null when even that does not. */
export function findPlace(h: Hero, want: Point & { edge: number }, people: readonly Point[], least = 0.4): (Point & { edge: number }) | null {
  const top = h.phone ? 4 : NAVBAR + 4;
  for (let k = 1; k >= least; k -= 0.05) {
    const edge = want.edge * k;
    const r = edge * REACH;
    let best: (Point & { edge: number }) | null = null;
    let near = Infinity;
    for (let y = top + r; y <= h.height - r - 4; y += 6) {
      for (let x = r + 4; x <= h.width - r - 4; x += 6) {
        const d = Math.hypot(x - want.x, (y - want.y) * 1.2);
        if (d >= near) continue;
        // The corners of its circle are air: letters may stand a little way into it.
        const body: Circle = { x, y, r: r * 0.95 };
        if ((h.ink && circleHitsRect(body, h.ink)) || h.rows.some((row) => circleHitsRect(body, row)) || toOutline(x, y, people) < r) continue;
        near = d;
        best = { x, y, edge };
      }
    }
    // Far from where it belongs it is better smaller and near.
    if (best && near < want.edge * (0.7 + (1 - k) * 1.8)) return best;
  }
  return null;
}

/** Space is open round the cube, and from there behind the title out of the picture. */
function restOf(h: Hero, at: Point, reach: number, people: readonly Point[]): Pick<Scene, "round" | "sweep"> {
  const round = reach * HALO;
  const { ink } = h;
  const shard = (x: number, y: number, dx: number, dy: number, a: number): Tear => ({ from: { x, y }, to: { x: x + dx * reach, y: y + dy * reach }, a: a * reach, b: 0 });
  const own: Tear[] = [{ from: at, to: at, a: round, b: round }, shard(at.x + reach * 0.45, at.y + reach * 0.7, 0.15, 0.95, 0.4)];
  const out: Tear[] = [];
  if (!ink) return { round: own, sweep: out };
  const middle = { x: ink.left + ink.width / 2, y: ink.top + ink.height * 0.46 };
  const tall = ink.height * (h.phone ? 0.86 : 0.7);
  const free = toOutline(ink.left + ink.width, middle.y, people) > 20 && toOutline(middle.x, middle.y, people) > 20;
  // Where the title stands on somebody it stays on the picture.
  if (!free) out.push({ from: at, to: { x: -20, y: at.y - reach * 0.3 }, a: round, b: reach * 0.5 });
  else if (h.phone) out.push({ from: at, to: { x: ink.left + ink.width * 0.3, y: middle.y }, a: round * 0.8, b: tall }, { from: { x: -30, y: middle.y }, to: { x: h.width + 30, y: middle.y }, a: tall, b: tall * 0.7 });
  // One great sweep: out of the hero's upper left corner, under the title, round the cube and up beside it.
  else out.push({ from: at, to: { x: ink.left + ink.width * 0.45, y: -30 }, a: round, b: ink.top + ink.height + 44 }, { from: { x: ink.left + ink.width * 0.45, y: -30 }, to: { x: -60, y: -30 }, a: ink.top + ink.height + 44, b: ink.top + ink.height + 44 }, shard(at.x + reach * 0.3, at.y - reach * 0.8, 0.5, -0.9, 0.5));
  return { round: own, sweep: out };
}

export function sceneOf(h: Hero, size: number): Scene | null {
  const { ink, photo } = h;
  const people = PEOPLE.map(([u, v]) => ({ x: photo.left + u * photo.width, y: photo.top + v * photo.height }));
  const edge = (h.phone ? clamp(h.width * 0.25, 74, 110) : clamp(h.height * 0.385, 120, 250)) * size;
  const reach0 = edge * REACH;
  const wants = h.phone
    ? [{ x: photo.left + photo.width * 0.23, y: photo.top + photo.height * 0.38 }]
    : [{ x: ink ? ink.left + ink.width + reach0 * 1.12 : h.width * 0.45, y: ink ? Math.max(NAVBAR + reach0, ink.top + ink.height * 0.56) : h.height * 0.45 }, { x: photo.left + photo.width * 0.42, y: photo.top + photo.height * 0.2 }];
  let place: ReturnType<typeof findPlace> = null;
  for (const w of wants) place ??= findPlace(h, { ...w, edge }, people);
  if (!place) return null;
  const { x, y } = place;
  const reach = place.edge * REACH;
  const roomRight = Math.min(h.width, x + toOutline(x, y, people));
  const top = h.phone ? 0 : NAVBAR;
  // Opened, its corners reach further: it moves a little away from the people and never covers them.
  const wide = 1.42 * reach;
  const left = ink && y + reach > ink.top && y - reach < ink.top + ink.height ? ink.left + ink.width - reach * 0.12 : 0;
  const aside = clamp(x, left + wide * 0.8, Math.max(left + wide * 0.8, roomRight - wide));
  const grow = clamp(Math.min(y - top + 34, h.height - y, roomRight - aside + 6) / wide, 0.7, 1.25);
  return {
    ...h, x, y, edge: place.edge, reach, people,
    open: { x: aside, y, grow },
    ...restOf(h, { x, y }, reach, people),
    walls: { left: reach * 0.8, right: Math.max(x + 6, roomRight - reach * 0.92), top: top + reach * 0.8, bottom: Math.max(y + 6, h.height - reach * 0.95) },
  };
}
