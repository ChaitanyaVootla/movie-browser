/** The still as a playground: the open water he swims through and the places he hides in. Pure. */
import type { Circle, Rect } from "../kit";
import type { Vec3 } from "./gl-scene";
import type { Seat } from "./layout";

/** A place on screen (layer px); z > 0 = in front of the picture, < 0 behind what stands in it; s = his size, 1 = at home. */
export interface Stop {
  x: number;
  y: number;
  z: number;
  s: number;
  /** He takes at least this long to get here, s. */
  slow?: number;
}
export type SpotId = "tube" | "tail" | "branches" | "reef" | "letters" | "eye";
export interface Spot {
  id: SpotId;
  /** Out of sight, and leaning out as far as he dares. */
  hidden: Stop;
  out: Stop;
  /** Which way he looks when he leans out (x right, y down, z at us). */
  look: Vec3;
  haze: number;
  gate: string;
}
export interface Water {
  nodes: Record<string, Stop>;
  edges: readonly (readonly [string, string])[];
  spots: Spot[];
  bodies: readonly Circle[];
  length: number;
}
export interface WaterInput {
  picture: Rect;
  ink: Rect | null;
  seat: Seat;
  phone: boolean;
  width: number;
  height: number;
  /** Fish length at home, px. */
  length: number;
  /** The two fish of the still: he swims round them in front, or goes behind them. */
  bodies: readonly Circle[];
}
/** Deep enough that no part of him stands in front of what hides him. */
export const BEHIND = -78;
/** The opening in the O of the pinned logo, shares of its letters' box. */
export const HOLE = { u: 0.886, v: 0.493, r: 0.0285 };

const LINKS: readonly (readonly [string, string])[] = [
  ["home", "door"], ["home", "west"], ["door", "reef"], ["west", "left"], ["west", "titleRight"], ["west", "titleLeft"], ["left", "titleTop"], ["left", "titleRight"], ["left", "middle"],
  ["middle", "top"], ["top", "tail"], ["tail", "branches"], ["branches", "tube"], ["tube", "right"], ["right", "under"], ["under", "reef"],
  ["under", "blue"], ["blue", "top"], ["reef", "orange"], ["orange", "middle"], ["titleTop", "reef"], ["titleTop", "titleLeft"], ["titleRight", "right"], ["titleRight", "reef"], ["titleTop", "titleRight"],
];

export function makeWater(o: WaterInput): Water {
  const { picture, ink, seat } = o;
  const P = (u: number, v: number, z: number, s: number): Stop => ({ x: picture.left + u * picture.width, y: picture.top + v * picture.height, z, s });
  const nodes: Record<string, Stop> = {
    home: { x: seat.x - seat.r * 0.2, y: seat.y - seat.r * 0.42, z: seat.r * 0.46, s: 1 },
    door: { x: seat.x + seat.r * 0.5, y: seat.y - seat.r * 0.3, z: 130, s: 1.12 },
    west: P(0.075, 0.55, 90, 1.06),
    left: P(0.1, 0.2, 110, 1.2),
    middle: P(0.435, 0.14, 150, 1.45),
    top: P(0.62, 0.11, 90, 1.2),
    tail: P(0.78, 0.2, 24, 0.92),
    branches: P(0.805, 0.34, 24, 0.9),
    tube: P(0.8, 0.45, 40, 0.96),
    right: P(0.765, 0.6, 120, 1.36),
    under: P(0.585, 0.815, 14, 1.06),
    reef: P(0.47, 0.75, 14, 1),
    // Through the two fish of the still, on their far side.
    blue: P(0.58, 0.5, -95, 0.72),
    orange: P(0.3, 0.42, -95, 0.72),
  };
  const spots: Spot[] = [
    { id: "tube", hidden: P(0.842, 0.705, BEHIND, 0.82), out: P(0.827, 0.585, BEHIND, 0.9), look: [-0.62, -0.66, 0.42], haze: 0.1, gate: "tube" },
    { id: "tail", hidden: P(0.725, 0.392, BEHIND, 0.7), out: P(0.75, 0.292, BEHIND, 0.94), look: [-0.74, -0.34, 0.56], haze: 0.16, gate: "tail" },
    { id: "branches", hidden: P(0.955, 0.395, BEHIND, 0.5), out: P(0.892, 0.378, BEHIND, 0.86), look: [-0.84, 0.02, 0.5], haze: 0.2, gate: "branches" },
    { id: "reef", hidden: P(0.436, 0.91, BEHIND, 0.86), out: P(0.428, 0.782, BEHIND, 0.98), look: [0.66, -0.4, 0.62], haze: 0.08, gate: "reef" },
  ];
  if (ink) {
    const I = (u: number, v: number, z: number, s: number): Stop => ({ x: ink.left + u * ink.width, y: ink.top + v * ink.height, z, s });
    nodes.titleRight = I(1.13, 0.42, 60, 1.05);
    nodes.titleTop = I(0.72, -0.1, 50, 1);
    nodes.titleLeft = I(-0.08, 0.3, 60, 1);
    spots.push({ id: "letters", hidden: I(0.66, 0.5, BEHIND, 0.8), out: I(0.655, 0.17, BEHIND, 1), look: [-0.7, -0.3, 0.62], haze: 0.05, gate: "titleTop" });
    // His eye in the hole of the O, his tail out at the side. On a phone the hole is smaller than the eye.
    if (!o.phone) {
      const size = 1.18;
      const eye = 0.37 * o.length * size;
      const at = I(HOLE.u, HOLE.v, BEHIND, size);
      spots.push({ id: "eye", hidden: { ...at, x: at.x + eye * 1.55, y: at.y + 6 }, out: { ...at, x: at.x + eye, y: at.y + 0.036 * o.length * size }, look: [-1, 0, 0.1], haze: 0.03, gate: "titleRight" });
    }
  }
  // Where the title overlaps a fish of the still, he would sit behind that fish as well, and nobody could find him.
  const seen = ({ id, out }: Spot) => id === "tail" || o.bodies.every((c) => Math.hypot(out.x - c.x, out.y - c.y) > c.r + o.length * 0.3);
  const margin = o.length * 0.28;
  const clear = (a: Stop, b: Stop) => a.z < 0 || b.z < 0 || o.bodies.every((c) => distanceTo(a, b, c) > c.r + margin);
  const edges = LINKS.filter(([a, b]) => nodes[a] && nodes[b] && clear(nodes[a], nodes[b]));
  const [w, h] = [o.width - o.length * 0.2, o.height - o.length * 0.1];
  return { nodes, edges, bodies: o.bodies, length: o.length, spots: spots.filter((s) => seen(s) && s.out.x < w && s.out.y < h && s.out.y > o.length * 0.2 && edges.some((e) => e.includes(s.gate))) };
}

/** From a point to the segment a-b. */
export function distanceTo(a: { x: number; y: number }, b: { x: number; y: number }, p: { x: number; y: number }): number {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(a.x + dx * t - p.x, a.y + dy * t - p.y);
}

/** A way through the open water; never quite the same one twice (each link's length is stretched by chance). */
export function findWay(water: Water, from: string, to: string, rnd: () => number): Stop[] {
  const { nodes, edges } = water;
  const cost = new Map<string, number>([[from, 0]]);
  const back = new Map<string, string>();
  const todo = new Set(Object.keys(nodes));
  const stretch = edges.map(() => 0.55 + rnd());
  while (todo.size) {
    let here = "";
    let least = Infinity;
    for (const n of todo) if ((cost.get(n) ?? Infinity) < least) [here, least] = [n, cost.get(n) ?? Infinity];
    if (!here || here === to) break;
    todo.delete(here);
    edges.forEach(([a, b], i) => {
      const next = a === here ? b : b === here ? a : "";
      // The anemone is a home, not a way through.
      if (!next || !todo.has(next) || (next === "home" && to !== "home")) return;
      const c = least + Math.hypot(nodes[a].x - nodes[b].x, nodes[a].y - nodes[b].y) * stretch[i];
      if (c < (cost.get(next) ?? Infinity)) {
        cost.set(next, c);
        back.set(next, here);
      }
    });
  }
  const way = [nodes[to]];
  for (let n = to; back.has(n); ) way.unshift(nodes[(n = back.get(n) ?? from)]);
  // Behind another fish: already deep before its outline, or he would cross its back on this side first.
  return way.flatMap((stop, i) => {
    const next = way[i + 1];
    if (!next || stop.z < 0 === next.z < 0) return [stop];
    const [deep, front] = stop.z < 0 ? [stop, next] : [next, stop];
    const rim = rimOf(water, deep, front);
    return rim ? [stop, rim] : [stop];
  });
}

/** The last place on the way from `deep` to `front` before he comes out from behind the fish of the still. */
function rimOf({ bodies, length }: Water, deep: Stop, front: Stop): Stop | null {
  for (let t = 0.2; t < 0.95; t += 0.05) {
    const [x, y, s] = [deep.x + (front.x - deep.x) * t, deep.y + (front.y - deep.y) * t, deep.s + (front.s - deep.s) * t * 0.6];
    if (bodies.every((c) => Math.hypot(x - c.x, y - c.y) > c.r + length * s * 0.5)) return { x, y, z: -26, s };
  }
  return null;
}

/** Room for his loop of joy: the open water closest to `from`, off the fish and the words, inside the hero. */
export function openWater(from: Stop, length: number, bodies: readonly Circle[], words: readonly Rect[], width: number, height: number): Stop {
  const [side, top] = [length * 1.05, length * 1.15];
  let best = { x: from.x, y: from.y, cost: Infinity };
  for (let i = 0; i <= 24; i++) {
    for (let j = 0; j <= 14; j++) {
      const x = side + ((width - side * 2) * i) / 24;
      const y = top + ((height - top - length * 0.85) * j) / 14;
      // How deep the loop would cut into anything counts more than the way to it.
      let cost = Math.hypot(x - from.x, y - from.y);
      for (const c of bodies) cost += Math.max(0, c.r + length * 1.2 - Math.hypot(x - c.x, y - c.y)) * 7;
      for (const w of words) cost += Math.max(0, length * 0.9 - Math.hypot(Math.max(w.left - x, 0, x - w.left - w.width), Math.max(w.top - y, 0, y - w.top - w.height))) * 7;
      if (cost < best.cost) best = { x, y, cost };
    }
  }
  return { ...from, x: best.x, y: best.y, z: 40 };
}

/** How far he leans out after `t` seconds in hiding: a peep, back in, a longer look, then all the way, as nobody has found him yet. */
export function leanAt(t: number): number {
  if (t < 0.3) return 0;
  if (t < 1.3) return 0.64;
  if (t < 1.65) return 0.24;
  if (t < 2.8) return 0.84;
  if (t < 3.15) return 0.5;
  return 1;
}
