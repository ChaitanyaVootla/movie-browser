/**
 * Fronts of buildings as sheets of cells, one cell = one bay of one storey. Two pictures per style:
 * `light`: r = what is lit now, g = what lights up when more people come home, b = how warm, a = in which order it goes on;
 * `skin`: r = how bright the wall itself is, g = edges that catch light (sills, ledges, piers). Pure.
 */
import { createRng, type Rng } from "../kit";

export const CELL = 12;
export const BAYS = 32;
export const FLOORS = 56;
export const STYLES = 5;
export const FRONT_W = BAYS * CELL;
export const FRONT_H = FLOORS * CELL;

export interface Fronts {
  light: Uint8Array;
  skin: Uint8Array;
}

interface Pen {
  /** x0..x1, y0..y1 inside a cell (ends included). */
  wall: (bay: number, floor: number, x0: number, x1: number, y0: number, y1: number, value: number, edge?: number) => void;
  window: (bay: number, floor: number, x0: number, x1: number, y0: number, y1: number, on: number, more: number, warm: number, order: number) => void;
}

const byte = (v: number) => Math.max(0, Math.min(255, Math.round(v * 255)));

function penFor(out: Fronts, style: number): Pen {
  const base = style * FRONT_W * FRONT_H;
  const each = (bay: number, floor: number, x0: number, x1: number, y0: number, y1: number, set: (i: number, y: number) => void) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(base + (floor * CELL + y) * FRONT_W + ((bay % BAYS) * CELL + x), y);
  };
  return {
    wall: (bay, floor, x0, x1, y0, y1, value, edge = 0) =>
      each(bay, floor, x0, x1, y0, y1, (i) => {
        out.skin[i * 2] = byte(value);
        out.skin[i * 2 + 1] = byte(edge);
      }),
    window: (bay, floor, x0, x1, y0, y1, on, more, warm, order) =>
      each(bay, floor, x0, x1, y0, y1, (i, y) => {
        // From above you look down on the lit floor behind the glass: brighter towards the sill.
        const fall = 0.72 + (0.28 * (y - y0)) / Math.max(1, y1 - y0);
        out.light[i * 4] = byte(Math.sqrt(on * fall));
        out.light[i * 4 + 1] = byte(Math.sqrt(more * fall));
        out.light[i * 4 + 2] = byte(warm);
        out.light[i * 4 + 3] = 1 + Math.floor(order * 253);
      }),
  };
}

const some = (rng: Rng, lo: number, hi: number) => lo + (hi - lo) * rng();

/** Which bays of a storey are lit, in runs: a department works late, a corridor stays on. */
function runs(rng: Rng, count: number, least: number, most: number): Float32Array {
  const row = new Float32Array(BAYS);
  for (let n = 0; n < count; n++) {
    const from = Math.floor(rng() * BAYS);
    const len = Math.round(some(rng, least, most));
    const v = some(rng, 0.42, 1);
    for (let i = 0; i < len; i++) row[(from + i) % BAYS] = rng() < 0.07 ? 0 : v * some(rng, 0.86, 1);
  }
  return row;
}

/** Offices behind bands of glass. */
function offices(pen: Pen, rng: Rng, floor: number): void {
  const what = rng();
  const row = what < 0.34 ? runs(rng, 0, 0, 0) : what < 0.8 ? runs(rng, 1 + Math.floor(rng() * 2.4), 2, 9) : what < 0.92 ? new Float32Array(BAYS).fill(some(rng, 0.5, 0.95)) : new Float32Array(BAYS).fill(0.1);
  const warm = rng() < 0.2 ? some(rng, 0.5, 0.8) : some(rng, 0, 0.22);
  const ledge = floor % 14 === 0;
  for (let bay = 0; bay < BAYS; bay++) {
    pen.wall(bay, floor, 0, 11, 0, 11, 0.4, 0);
    pen.wall(bay, floor, 1, 11, 3, 10, 0.12);
    pen.wall(bay, floor, 0, 11, 11, 11, 0.5, ledge ? 0.9 : 0.3);
    if (bay % 4 === 0) pen.wall(bay, floor, 0, 0, 0, 11, 0.62, 0.4);
    if (ledge) pen.wall(bay, floor, 0, 11, 0, 2, 0.65, 0.5);
    pen.window(bay, floor, bay % 4 === 0 ? 2 : 1, 11, 3, 10, row[bay], row[bay] > 0.12 || rng() > 0.75 ? row[bay] : some(rng, 0.35, 0.9), warm, rng());
  }
}

/** Flats: single windows, warm and cold, curtains, a television. */
function flats(pen: Pen, rng: Rng, floor: number): void {
  for (let bay = 0; bay < BAYS; bay++) {
    pen.wall(bay, floor, 0, 11, 0, 11, 0.42 + 0.05 * rng());
    pen.wall(bay, floor, 2, 9, 2, 9, 0.1);
    pen.wall(bay, floor, 2, 9, 10, 10, 0.62, 0.45);
    if (floor % 18 === 0) pen.wall(bay, floor, 0, 11, 0, 1, 0.7, 0.85);
    const lit = rng() < 0.3;
    const screen = lit && rng() < 0.1;
    const warm = screen ? 0 : rng() < 0.62 ? some(rng, 0.55, 1) : some(rng, 0.05, 0.3);
    const v = screen ? 0.3 : some(rng, 0.25, 1) ** 1.4;
    const half = rng() < 0.28;
    pen.window(bay, floor, half ? 6 : 3, half && rng() < 0.4 ? 7 : 8, 3, 9, lit ? v : 0, lit ? v : rng() < 0.6 ? some(rng, 0.3, 0.9) : 0, warm, rng());
  }
}

/** Stone piers from top to bottom, narrow windows between them. */
function piers(pen: Pen, rng: Rng, floor: number): void {
  const busy = rng() < 0.3 ? 0.66 : 0.2;
  const ledge = floor % 11 === 0;
  for (let bay = 0; bay < BAYS; bay++) {
    pen.wall(bay, floor, 0, 11, 0, 11, 0.28);
    pen.wall(bay, floor, 0, 3, 0, 11, 0.74, 0.12);
    pen.wall(bay, floor, 0, 0, 0, 11, 0.95, 0.55);
    pen.wall(bay, floor, 5, 10, 2, 11, 0.1);
    if (ledge) pen.wall(bay, floor, 0, 11, 0, 2, 0.95, 1);
    const lit = rng() < busy;
    const v = some(rng, 0.3, 1);
    pen.window(bay, floor, 5, 10, 3, 11, lit ? v : 0, lit ? v : rng() < 0.6 ? some(rng, 0.3, 0.9) : 0, rng() < 0.45 ? some(rng, 0.4, 0.9) : some(rng, 0, 0.25), rng());
  }
}

/** Dark glass with little on, and stairwells whose lamps burn all night. */
function glass(pen: Pen, rng: Rng, floor: number): void {
  const half = rng() < 0.16;
  const from = Math.floor(rng() * BAYS);
  const v = some(rng, 0.45, 0.95);
  const warm = some(rng, 0, 0.3);
  for (let bay = 0; bay < BAYS; bay++) {
    const stair = bay === 5 || bay === 19;
    pen.wall(bay, floor, 0, 11, 0, 11, 0.16 + 0.05 * rng());
    pen.wall(bay, floor, 0, 0, 0, 11, 0.34, 0.5);
    pen.wall(bay, floor, 0, 11, 11, 11, 0.24, 0.16);
    if (floor % 20 === 0) pen.wall(bay, floor, 0, 11, 0, 4, 0.4, 0.5);
    if (stair) {
      pen.wall(bay, floor, 0, 11, 0, 11, 0.36, 0.1);
      const on = floor % 9 === 4 ? 0 : 0.42;
      pen.window(bay, floor, 4, 8, 3, 8, on, on, 0.34, 0.02 + 0.05 * rng());
      continue;
    }
    const inHalf = half && (bay - from + BAYS) % BAYS < BAYS * 0.55;
    const lit = inHalf ? v : rng() < 0.055 ? some(rng, 0.2, 0.8) : 0;
    pen.window(bay, floor, 1, 11, 1, 10, lit, lit || (rng() < 0.5 ? some(rng, 0.3, 0.8) : 0), warm, rng());
  }
}

/** Wide panes, plant rooms behind louvres, a floor that is lit all round. */
function mixed(pen: Pen, rng: Rng, floor: number): void {
  const plant = floor % 19 === 7 || floor % 19 === 8;
  const lobby = floor % 28 === 15;
  const row = lobby ? new Float32Array(BAYS).fill(0.92) : runs(rng, rng() < 0.45 ? 0 : 2, 2, 6);
  const warm = lobby ? 0.75 : some(rng, 0, 0.4);
  for (let bay = 0; bay < BAYS; bay++) {
    pen.wall(bay, floor, 0, 11, 0, 11, 0.5);
    if (plant) {
      for (let y = 1; y < 12; y += 3) pen.wall(bay, floor, 0, 11, y, y, 0.16);
      pen.window(bay, floor, 0, 11, 11, 11, floor % 19 === 8 ? 0.3 : 0, 0.3, 0.5, rng());
      continue;
    }
    const left = bay % 2 === 0;
    pen.wall(bay, floor, left ? 2 : 0, left ? 11 : 9, 3, 10, 0.11);
    pen.wall(bay, floor, 0, 11, 11, 11, 0.6, 0.4);
    if (left) pen.wall(bay, floor, 0, 1, 0, 11, 0.7, 0.28);
    const v = row[bay - (bay % 2)];
    pen.window(bay, floor, left ? 2 : 0, left ? 11 : 9, 3, 10, v, v || (rng() < 0.6 ? some(rng, 0.3, 0.8) : 0), warm, rng());
  }
}

const HANDS = [offices, flats, piers, glass, mixed];

export function* paintFronts(seed = 7): Generator<void, Fronts, void> {
  const out: Fronts = { light: new Uint8Array(FRONT_W * FRONT_H * STYLES * 4), skin: new Uint8Array(FRONT_W * FRONT_H * STYLES * 2) };
  for (const [style, hand] of HANDS.entries()) {
    const [pen, rng] = [penFor(out, style), createRng(seed * 31 + style)];
    for (let floor = 0; floor < FLOORS; floor++) {
      hand(pen, rng, floor);
      if (floor % 8 === 7) yield;
    }
  }
  return out;
}

export const ROOF = 64;
export const ROOFS = 6;

/** Flat roofs from above: r = the roof, g = edges that catch light, b = lamps, a = how warm those are. */
export function paintRoofs(seed = 3): Uint8Array {
  const out = new Uint8Array(ROOF * ROOF * ROOFS * 4);
  for (let n = 0; n < ROOFS; n++) {
    const rng = createRng(seed * 97 + n);
    const px = (x: number, y: number, r: number, g = 0, b = 0, a = 0) => {
      if (x < 0 || y < 0 || x >= ROOF || y >= ROOF) return;
      out.set([byte(r), byte(g), byte(b), byte(a)], (n * ROOF * ROOF + y * ROOF + x) * 4);
    };
    const box = (x0: number, y0: number, w: number, h: number, r: number, edge: number) => {
      // Its shadow first: everything on a roof stands in the light of the street to the right.
      for (let y = 0; y < h; y++) for (let x = 1; x <= 3; x++) px(x0 - x, y0 + y + 1, 0.1);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) px(x0 + x, y0 + y, r * (0.92 + 0.12 * rng()), x === w - 1 || y === 0 ? edge : 0);
    };
    for (let y = 0; y < ROOF; y++) {
      for (let x = 0; x < ROOF; x++) {
        const rim = Math.min(x, y, ROOF - 1 - x, ROOF - 1 - y);
        px(x, y, rim < 2 ? 0.55 : rim < 4 ? 0.14 : 0.27 + 0.07 * rng(), rim < 1 ? 0.75 : 0);
      }
    }
    const core = 15 + Math.floor(rng() * 12);
    const [cx, cy] = [8 + Math.floor(rng() * (44 - core)), 8 + Math.floor(rng() * (44 - core))];
    box(cx, cy, core, Math.round(core * some(rng, 0.6, 1)), 0.42, 0.7);
    for (let i = 0; i < 3 + rng() * 5; i++) box(6 + Math.floor(rng() * 48), 6 + Math.floor(rng() * 48), 3 + Math.floor(rng() * 5), 3 + Math.floor(rng() * 4), some(rng, 0.3, 0.6), 0.5);
    if (n % 2 === 0) {
      const [tx, ty] = [44 + Math.floor(rng() * 8), 10 + Math.floor(rng() * 36)];
      for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) if (x * x + y * y < 27) px(tx + x, ty + y, 0.38 - 0.02 * x, x * x + y * y > 17 && x > 0 ? 0.7 : 0);
    }
    if (n === 1 || n === 4) {
      // A rooflight that somebody left on.
      const [gx, gy] = [8 + Math.floor(rng() * 28), 8 + Math.floor(rng() * 36)];
      for (let y = 0; y < 9; y++) for (let x = 0; x < 16; x++) px(gx + x, gy + y, 0.2, 0, x % 4 === 3 || y % 4 === 3 ? 0.12 : 0.6, n === 1 ? 0.85 : 0.2);
    }
    px(cx + 2, cy + 2, 0.4, 0, 1, 1);
    px(cx + 3, cy + 2, 0.4, 0, 1, 1);
  }
  return out;
}
