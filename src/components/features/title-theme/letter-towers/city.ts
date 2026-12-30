/** The city below: a grid of streets with buildings on it, and the letters' own fronts. Pure; lengths in metres (`room.u` px each). */
import { createRng, type Point, type Rect } from "../kit";
import type { Tower } from "./outline";
import { project, unproject, type Room } from "./layout";

/** The grid is turned a little: its boulevard runs down to the right, as the avenue in the still does. */
export const TURN = 0.115;
export const BAY = 3.3;
export const FLOOR = 4.6;
/** Half the boulevard, half an avenue, half a cross street, and how far apart those lie. */
export const BOULEVARD = 30;
export const AVENUE = { half: 13, every: 170 };
export const CROSS = { half: 8, every: 92 };
const WALK = 4;
/** How deep a block is, and the middle of the first cross street, from the middle of the boulevard. */
const BLOCK = CROSS.every - 2 * CROSS.half - WALK;
export const FIRST_CROSS = BOULEVARD + WALK + BLOCK + (CROSS.every - BLOCK) / 2;

/** Where the boulevard meets an avenue (px, at roof height). */
export function crossing(room: Room): Point {
  return { x: room.nadir.x + 100 * room.u, y: room.ink.top - 40 * room.u };
}
export function toGrid(room: Room, x: number, y: number): Point {
  const o = crossing(room);
  const [c, s] = [Math.cos(TURN), Math.sin(TURN)];
  const [dx, dy] = [(x - o.x) / room.u, (y - o.y) / room.u];
  return { x: dx * c + dy * s, y: -dx * s + dy * c };
}
export function fromGrid(room: Room, a: number, b: number): Point {
  const o = crossing(room);
  const [c, s] = [Math.cos(TURN), Math.sin(TURN)];
  return { x: o.x + (a * c - b * s) * room.u, y: o.y + (a * s + b * c) * room.u };
}

/** One building: middle and half sizes on the grid, how far its roof lies below the letters, style, chance, how many are at home. */
export const PER_BUILDING = 8;

/** `lots`: the title's own ground (px, at roof height), nothing else is built there. */
export function buildCity(room: Room, lots: readonly Rect[], seed = 5): Float32Array {
  const rng = createRng(seed);
  const out: number[] = [];
  const deep = room.deep / room.u;
  // What of the ground can ever be seen, a lean included.
  const reach = 130 * room.u;
  const right = room.far + 20;
  const corners = [
    unproject(room, room.nadir, -reach, -reach, room.deep),
    unproject(room, room.nadir, right + reach, room.height + reach * 0.4, room.deep),
  ];
  const grid = [toGrid(room, corners[0].x, corners[0].y), toGrid(room, corners[1].x, corners[0].y), toGrid(room, corners[0].x, corners[1].y), toGrid(room, corners[1].x, corners[1].y)];
  const [a0, a1] = [Math.min(...grid.map((p) => p.x)), Math.max(...grid.map((p) => p.x))];
  const [b0, b1] = [Math.min(...grid.map((p) => p.y)), Math.max(...grid.map((p) => p.y))];
  const near = 9 * room.u;

  const put = (a: number, b: number, ha: number, hb: number, high: number, home: number) => {
    const at = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, j]) => fromGrid(room, a + i * ha, b + j * hb));
    const [l, r] = [Math.min(...at.map((p) => p.x)), Math.max(...at.map((p) => p.x))];
    const [t, f] = [Math.min(...at.map((p) => p.y)), Math.max(...at.map((p) => p.y))];
    if (lots.some((q) => r > q.left - near && l < q.left + q.width + near && f > q.top - near && t < q.top + q.height + near)) return;
    const top = deep - high;
    // Seen at no lean at all: left out.
    const [p, q] = [project(room, room.nadir, l, t, top * room.u), project(room, room.nadir, r, f, top * room.u)];
    const [v, w] = [project(room, room.nadir, l, t, room.deep), project(room, room.nadir, r, f, room.deep)];
    if (Math.max(q.x, w.x) < -reach || Math.min(p.x, v.x) > right + reach || Math.max(q.y, w.y) < -reach || Math.min(p.y, v.y) > room.height + reach * 0.4) return;
    out.push(a, b, ha, hb, top, Math.floor(rng() * 5), rng(), home);
  };

  const block = (x0: number, x1: number, y0: number, y1: number, tall: number, under: boolean) => {
    // Lots along the street, now and then a deep one through to the next street.
    let x = x0;
    while (x < x1 - 9) {
      const wide = Math.min(x1 - x, under ? 60 + 60 * rng() : 17 + 30 * rng() ** 1.4);
      const last = x1 - (x + wide) < 14 ? x1 - x : wide;
      const deepLot = under || rng() < 0.42;
      const rows: [number, number][] = deepLot ? [[y0, y1]] : [[y0, (y0 + y1) / 2 - 0.8], [(y0 + y1) / 2 + 0.8, y1]];
      for (const [p, q] of rows) {
        const chance = rng();
        const high = Math.min(deep * 0.62, chance < tall ? 66 + 62 * rng() : 16 + 44 * rng() ** 1.6);
        const [ca, cb, ha, hb] = [x + last / 2, (p + q) / 2, last / 2 - 0.5, (q - p) / 2 - 0.5];
        const home = 0.55 + 0.75 * rng();
        if (high > 66 && rng() < 0.7) {
          // A tower on a broader foot.
          put(ca, cb, ha, hb, high * (0.2 + 0.3 * rng()), home);
          put(ca + ha * 0.12 * (rng() - 0.5), cb, ha * (0.62 + 0.2 * rng()), hb * (0.62 + 0.24 * rng()), high, home);
        } else put(ca, cb, ha, hb, high, home);
      }
      x += last;
    }
  };

  const first = BOULEVARD + WALK;
  for (let i = Math.floor(a0 / AVENUE.every) - 1; i <= Math.ceil(a1 / AVENUE.every); i++) {
    const [x0, x1] = [i * AVENUE.every + AVENUE.half + WALK, (i + 1) * AVENUE.every - AVENUE.half - WALK];
    if (x1 < a0 || x0 > a1) continue;
    for (const hand of [-1, 1]) {
      for (let j = 0; first + j * CROSS.every < Math.max(Math.abs(b0), Math.abs(b1)); j++) {
        const [p, q] = [first + j * CROSS.every, first + j * CROSS.every + BLOCK];
        const [y0, y1] = hand > 0 ? [p, q] : [-q, -p];
        if (y1 < b0 || y0 > b1) continue;
        // The highest stand along the boulevard; under the words only a few plain roofs.
        block(x0, x1, y0, y1, j === 0 ? 0.62 : j === 1 ? 0.34 : 0.16, hand > 0 && j > 6);
      }
    }
  }
  return new Float32Array(out);
}

/** One flat piece of a letter's front: from p to q (px, at roof height), bays at both ends, which tower, style (+10: long enough for its own piers). */
export const PER_FRONT = 8;
/** Neighbours never wear the same front. */
const DRESS = [2, 0, 1, 4, 2, 3, 0, 1, 2, 4, 0, 3, 1, 4, 2, 0, 3, 1, 4, 2];
export const styleOf = (tower: number): number => DRESS[tower % DRESS.length];

export function buildFronts(room: Room, towers: readonly Tower[]): Float32Array {
  const out: number[] = [];
  const { ink, u } = room;
  towers.forEach((tower, t) => {
    for (const ring of tower.rings) {
      const px = ring.map((p) => ({ x: ink.left + p.x * ink.width, y: ink.top + p.y * ink.height }));
      let bay = 0;
      px.forEach((p, i) => {
        const q = px[(i + 1) % px.length];
        const bays = Math.hypot(q.x - p.x, q.y - p.y) / (BAY * u);
        if (bays < 0.002) return;
        const long = bays > 4;
        // A straight front holds whole windows only.
        if (long) bay = Math.ceil(bay - 0.001);
        const next = bay + (long ? Math.max(1, Math.round(bays)) : bays);
        out.push(p.x, p.y, q.x, q.y, bay, next, t, styleOf(t) + (long ? 10 : 0));
        bay = next;
      });
    }
  });
  return new Float32Array(out);
}

/** The title's ground: a box round each line of letters. */
export function lotsOf(room: Room, towers: readonly Tower[]): Rect[] {
  const lines = [towers.filter((t) => (t.y0 + t.y1) / 2 < 0.42), towers.filter((t) => (t.y0 + t.y1) / 2 >= 0.42)];
  return lines
    .filter((l) => l.length > 0)
    .map((l) => {
      const [x0, x1] = [Math.min(...l.map((t) => t.x0)), Math.max(...l.map((t) => t.x1))];
      const [y0, y1] = [Math.min(...l.map((t) => t.y0)), Math.max(...l.map((t) => t.y1))];
      const { left, top, width, height } = room.ink;
      return { left: left + x0 * width, top: top + y0 * height, width: (x1 - x0) * width, height: (y1 - y0) * height };
    });
}

/** A few small things on the roofs, close to an edge and away from the strokes one reads by: middle and half sizes, height (px), steel or lamp, how bright. */
export function buildThings(room: Room, towers: readonly Tower[]): Float32Array {
  const { ink, u } = room;
  const out: number[] = [];
  const at = (t: Tower, x: number, y: number) => ({ x: ink.left + (t.x0 + (t.x1 - t.x0) * x) * ink.width, y: ink.top + (t.y0 + (t.y1 - t.y0) * y) * ink.height });
  const mast = (t: Tower | undefined, x: number, y: number, high: number) => {
    if (!t) return;
    const p = at(t, x, y);
    out.push(p.x, p.y, 1.5 * u, 1.5 * u, 0.8 * u, 0, 1, 0);
    out.push(p.x, p.y, 0.5 * u, 0.5 * u, high * u, 0, 1, 0);
    out.push(p.x, p.y, 8 * u, 8 * u, high * u, 1, 1, 0);
  };
  const vent = (t: Tower | undefined, x: number, y: number, w: number, h: number, high: number) => {
    if (!t) return;
    const p = at(t, x, y);
    out.push(p.x, p.y, w * u, h * u, high * u, 0, 1, 0);
  };
  mast(towers[0], 0.07, 0.12, 6.5);
  mast(towers.at(-1), 0.93, 0.9, 7);
  vent(towers[4], 0.5, 0.1, 1.3, 0.9, 1.2);
  vent(towers[8], 0.1, 0.12, 1.1, 1.1, 1.4);
  vent(towers[13], 0.12, 0.09, 1.5, 1, 1.2);
  vent(towers[17], 0.1, 0.1, 1.2, 1.2, 1.3);
  return new Float32Array(out);
}
