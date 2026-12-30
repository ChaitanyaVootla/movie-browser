/** Where it flies: round the title and home, or out towards the viewer. Points for its body, world space. Pure. */
import type { Rect } from "../kit";
import type { Oval } from "./layout";
import type { V3 } from "./vec";

export interface Air {
  ink: Rect;
  size: number;
  /** Its body stays between these (layer px). */
  left: number;
  right: number;
  roof: number;
  phone: boolean;
  /** The man: nothing lands on, crosses or is carried over him. */
  face: Oval | null;
}

/** How far down the body must stay at x to leave his mask free (layer px); null where he is not. */
export function chinAt(a: Air, x: number): number | null {
  if (!a.face) return null;
  const k = 1 - ((x - a.face.x) / (a.face.rx + 0.75 * a.size)) ** 2;
  return k <= 0 ? null : a.face.y + 0.72 * a.face.ry * Math.sqrt(k) + 0.42 * a.size;
}

/** How far from the picture the viewer is, px. */
export const EYE = 1100;
export const eyeX = (ink: Rect): number => ink.left + ink.width * 0.6;
/** From where to where (world x) its body may be at depth z, so that on the screen its wings stay inside the hero and off the man. */
export function roomAt(a: Air, z: number): [number, number] {
  const k = EYE / (EYE - z);
  const mid = eyeX(a.ink);
  const half = 0.8 * a.size;
  return [mid + (half * k - mid) / k, mid + (a.right + half - half * k - mid) / k];
}
/** The points of a way, each moved into the room there is at its depth. The ends stay: it sits there. */
const inside = (a: Air, way: V3[]): V3[] => way.map((p, i) => {
  if (!i || i === way.length - 1) return p;
  const [lo, hi] = roomAt(a, p[2]);
  return [Math.max(lo, Math.min(hi, p[0])), p[1], p[2]];
});

/** Up, round the end of the title, back behind the letters, up again and down onto the perch (`to` = the body's place there). */
export function roundTitle(a: Air, from: V3, to: V3, rand: () => number): V3[] {
  const { ink, size: s } = a;
  const top = -ink.top;
  const high = -a.roof;
  const mid = -(ink.top + ink.height * 0.5);
  const j = () => (rand() - 0.5) * 0.3 * s;
  // On a phone it keeps to its own side of the picture until it is behind the letters.
  const side = a.phone ? (from[0] > ink.left + ink.width / 2 ? 1 : -1) : 1;
  const end = side > 0 ? Math.min(a.right, ink.left + ink.width + 0.75 * s) : Math.max(a.left, ink.left - 0.5 * s);
  const up = Math.min(high, top + (a.phone ? 2.1 : 1.35) * s);
  // It comes up again on the side where he is not.
  const his = !a.phone && !!a.face && a.face.x < to[0] && a.face.x + a.face.rx > to[0] - 1.6 * s;
  const back = from[0] < to[0] && !his ? -1 : 1;
  const rise = Math.min(a.right, Math.max(a.left, to[0] + back * (a.phone ? 0.5 : 1.15) * s));
  const near: V3[] = a.phone
    ? [[from[0] - side * 0.25 * s, up - 0.7 * s, 40], [end, up, 60], [end + side * 0.15 * s, top + 0.5 * s, 30]]
    : [[from[0] + (end - from[0]) * 0.3, up + j(), 50], [from[0] + (end - from[0]) * 0.75, up - 0.2 * s + j(), 70], [end + 0.1 * s, top + 0.35 * s, 30]];
  return inside(a, [
    from, ...near,
    [end - side * 0.15 * s, mid + 0.1 * s, -60],
    [(end + rise) / 2, mid + 0.15 * s + j() * 0.4, -90],
    [rise, top + 0.35 * s, -70],
    [rise + (to[0] - rise) * 0.4, Math.min(high, to[1] + 0.75 * s), -20],
    [to[0], to[1] + 0.42 * s, 12],
  ]);
}

/** Out of the picture towards the viewer, one wide loop in the light, and home. */
export function outAndHome(a: Air, from: V3, to: V3, rand: () => number): V3[] {
  const { ink, size: s } = a;
  const top = -ink.top;
  const high = -a.roof;
  const [lo, hi] = roomAt(a, 240);
  // As wide a loop as there is room for.
  const r = Math.min(1.5 * s, (hi - lo) * 0.45);
  const c = Math.min(hi - r, Math.max(lo + r, (from[0] + to[0]) / 2));
  if (a.phone || r < 0.75 * s || (a.face && a.face.x < c)) {
    // Too narrow beside him: up and out at the end of the title.
    const side = from[0] > ink.left + ink.width / 2 ? 1 : -1;
    const x = side > 0 ? a.right - (a.phone ? 0.2 : 0.9) * s : a.left;
    const near = a.phone ? 120 : 170;
    return inside(a, [from, [x - side * 0.3 * s, top + 1.2 * s, 80], [x, Math.min(high, top + 2.4 * s), near], ...roundTitle(a, [x - side * 0.2 * s, top + 1.3 * s, 90], to, rand).slice(3)]);
  }
  const turn = from[0] < c ? 1 : -1;
  const y = (k: number) => Math.min(high, top + k * s);
  return inside(a, [
    from,
    [from[0] + turn * 0.33 * r, y(1.05), 90],
    [c + turn * r, y(1.3), 170],
    [c + turn * 1.15 * r, y(0.8), 240],
    [c, y(0.74), 260],
    [c - turn * r, y(0.95), 200],
    [c - turn * 0.6 * r, y(1.4), 120],
    [to[0] - turn * 0.2 * s, Math.min(high, to[1] + 0.85 * s), 40],
    [to[0], to[1] + 0.42 * s, 12],
  ]);
}

/** The short way back. When he is between, it dives behind the letters and comes up at its place. */
export function straightHome(a: Air, from: V3, to: V3): V3[] {
  const s = a.size;
  const f = a.face;
  if (f && Math.min(from[0], to[0]) < f.x + f.rx && Math.max(from[0], to[0]) > f.x - f.rx) {
    const dir = Math.sign(to[0] - from[0]) || 1;
    const low = -(a.ink.top + a.ink.height * 0.75);
    const x = Math.min(a.right, Math.max(a.left, to[0] + dir * 0.5 * s));
    return [
      from, [from[0] - dir * 0.2 * s, low + 0.3 * s, -30], [from[0] + dir * 0.6 * s, low, -75], [x - dir * 0.6 * s, low, -90],
      [x, -a.ink.top + 0.3 * s, -60], [to[0] + dir * 0.2 * s, to[1] + 0.7 * s, -10], [to[0], to[1] + 0.42 * s, 12],
    ];
  }
  const up = Math.min(-a.roof, Math.max(from[1], to[1]) + 0.7 * s);
  return [from, [from[0] + (to[0] - from[0]) * 0.25, up - 0.25 * s, from[2] * 0.6 + 40], [from[0] + (to[0] - from[0]) * 0.75, up, 30], [to[0], to[1] + 0.42 * s, 12]];
}
