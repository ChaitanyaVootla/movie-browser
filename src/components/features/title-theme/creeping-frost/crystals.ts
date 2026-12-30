/** Which crystal stands where on the letters, and the icicles under them. Pure: the title's edge in, two lists out. */
import { lerp, smoothstep, type Point } from "../kit/geometry";
import { KINDS } from "./blades";
import { along, alongAt, clearance, type Room } from "./layout";
import { EDGE, FINE, PAD, type Outline } from "./letters";

/** A crystal for the graphics card: x, y, angle (0 = up, clockwise), length · width share, lean to us, turn, picture · grown, shade, seed, kind. */
export const FROND = 12;

export interface Crystal {
  x: number;
  y: number;
  angle: number;
  length: number;
  /** Against the length it was painted for. */
  width: number;
  /** Radians out of the picture, towards us; and round its own stem. */
  lean: number;
  turn: number;
  tile: number;
  shade: number;
  seed: number;
  /** How much of it stands, 0 to 1, and how much the cold here allows. */
  grown: number;
  full: number;
  /** Growth against the others. */
  pace: number;
}
export interface Icicle {
  x: number;
  y: number;
  /** Longest it gets by itself, the room below it, and its length now (px). */
  full: number;
  most: number;
  length: number;
  width: number;
  bend: number;
  seed: number;
  shade: number;
  /** Water hanging at its tip, 0 to 1. */
  drop: number;
}

const wave = (x: number, seed: number) => 0.5 + 0.5 * Math.sin(x * 0.021 + seed) * Math.sin(x * 0.0473 + seed * 2.3 + 1.1);
const pick = <T>(list: readonly T[], rng: () => number): T => list[Math.floor(rng() * list.length) % list.length];

/** Distance to the letters at a point of the layer. */
export function toLetters(o: Outline, room: Room, x: number, y: number): number {
  const [ix, iy] = [Math.round((x - room.ink.left + PAD) * FINE), Math.round((y - room.ink.top + PAD) * FINE)];
  return ix < 0 || iy < 0 || ix >= o.w || iy >= o.h ? PAD : o.distance[iy * o.w + ix];
}

/** Longest length from a root that touches neither the man nor the words. */
function roomAhead(room: Room, x: number, y: number, dx: number, dy: number, want: number): number {
  let ok = 0;
  for (let d = Math.min(4, want); ; d = Math.min(want, d + 6)) {
    if (clearance(room, x + dx * d, y + dy * d) < 1) return ok;
    ok = d;
    if (d >= want) return ok;
  }
}

/** Where hoarfrost sits on the title's upper edge: a few patches, nothing between them. */
export function rimeAt(share: number): number {
  const patch = (at: number, wide: number) => Math.exp(-(((share - at) / wide) ** 4));
  return Math.min(1, patch(0.2, 0.07) + 0.9 * patch(0.45, 0.04) + 0.8 * patch(0.63, 0.05) + patch(0.97, 0.06));
}

/** A short dense fur of blades and small plates where the wind came from; `ice(x, y)`: height of the ice they stand on. */
export function plantCrystals(o: Outline, room: Room, ice: (x: number, y: number) => number, rng: () => number): Crystal[] {
  const { ink, k } = room;
  const out: Crystal[] = [];
  let [top, foot] = [Infinity, -Infinity];
  for (let i = 0; i < o.edge.length; i += EDGE) if (o.edge[i + 4] === 0) [top, foot] = [Math.min(top, o.edge[i + 1]), Math.max(foot, o.edge[i + 1])];
  for (let i = 0; i < o.edge.length; i += EDGE) {
    const [ex, ey, nx, ny, line] = [o.edge[i], o.edge[i + 1], o.edge[i + 2], o.edge[i + 3], o.edge[i + 4]];
    const share = along(room, ink.left + ex);
    const wind = Math.max(0, -ny * 0.85 + nx * 0.55);
    const much = rimeAt(share) * (!line && ey < top + (foot - top) * 0.2 ? 1 : 0) * wind;
    for (let n = 0; n < 5; n++) {
      if (rng() > much * 1.1) continue;
      // On the ice's own rim, or a little in front of it.
      let [x, y] = [ink.left + ex + (rng() - 0.5) * 3, ink.top + ey];
      for (let d = 0; d < 30 * k && ice(x, y) > 1.2 * k; d++) [x, y] = [x + nx * 0.6, y - 1];
      const back = rng() * rng() * 6 * k;
      [x, y] = [x - nx * back, y + 1.5 + back];
      const want = (3 + 11 * much * Math.pow(rng(), 3.2)) * k;
      const angle = Math.atan2(nx * 0.7 + 0.25, 1) + (rng() - 0.5) * 1.15;
      const length = roomAhead(room, x, y, Math.sin(angle), -Math.cos(angle), want);
      if (length < 2.6) continue;
      const lit = smoothstep(ink.left - 40, ink.left + ink.width + 60, x);
      const kinds = rng() < 0.42 ? KINDS.plate : rng() < 0.6 ? KINDS.blade : KINDS.pair;
      out.push({ x, y, angle, length, width: 0.8 + rng() * 0.5, lean: (rng() - 0.3) * 1.1, turn: (rng() - 0.5) * 1.8, tile: pick(kinds, rng), shade: lerp(0.72, 1.06, lit) * (0.8 + rng() * 0.35), seed: rng(), grown: 0, full: 0.62 + rng() * 0.24, pace: 0.5 + rng() });
    }
  }
  // Those further down stand in front.
  return out.sort((a, b) => a.y - b.y);
}

export function hangIcicles(o: Outline, room: Room, ice: (x: number, y: number) => number, rng: () => number): Icicle[] {
  const { ink, k } = room;
  const low: (Point & { line: number })[] = [];
  for (let i = 0; i < o.edge.length; i += EDGE) if (o.edge[i + 3] > 0.75) low.push({ x: ink.left + o.edge[i], y: ink.top + o.edge[i + 1], line: o.edge[i + 4] });
  low.sort((a, b) => a.x - b.x);
  const out: Icicle[] = [];
  const next = [-Infinity, -Infinity];
  for (const p of low) {
    if (p.x < next[p.line] || clearance(room, p.x, p.y + 4) < 1) continue;
    // Down to the next letter below, or to the floor.
    let gap = 3.5;
    while (gap < 60 * k && p.y + gap < room.floor - 2 && toLetters(o, room, p.x, p.y + gap) > 1.2 && clearance(room, p.x, p.y + gap) > 0) gap += 1.5;
    if (gap < (p.line ? 5 : 11) * k) continue;
    // They hang in groups where water ran together, with long ones among short.
    const much = wave(p.x * 2.6, 3);
    if (rng() > 0.35 + much) {
      next[p.line] = p.x + (4 + rng() * 14) * k;
      continue;
    }
    const full = Math.min(gap * (0.72 + rng() * 0.28), (6 + 52 * much * Math.pow(rng(), 1.3)) * k);
    const width = (1.7 + full * 0.075 + rng() * 0.8) * Math.sqrt(k);
    const lit = smoothstep(ink.left - 40, ink.left + ink.width + 60, p.x);
    out.push({ x: p.x, y: p.y - 1.5 * k, full, most: gap, length: 0, width, bend: (rng() - 0.5) * 0.09, seed: rng(), shade: lerp(0.66, 1, lit), drop: 0 });
    next[p.line] = p.x + width * (1.2 + rng() * 3.4) + 1.5 * k;
  }
  // Under the overhang at the heavy end hang the longest.
  for (let d = 3 * k; d < 90 * k; d += (5 + rng() * 6) * k) {
    const x = alongAt(room, 1) + room.heavy * d;
    if (x < 4 || x > room.stage.width - 4) break;
    let y = room.floor;
    while (y > ink.top - 20 * k && ice(x, y) < 1.5 * k) y -= 1;
    const gap = room.floor - 9 - y;
    // Its whole root must sit in the ice.
    const rooted = ice(x + room.heavy * 4.5 * k, y - 3 * k) > 1.5 * k;
    if (!rooted || y <= ink.top - 20 * k || gap < 9 * k || clearance(room, x, y + gap) < 1) continue;
    const full = Math.min(gap, (15 + 38 * Math.pow(rng(), 0.8)) * k);
    out.push({ x, y: y - 2 * k, full, most: gap, length: 0, width: (2 + full * 0.07) * Math.sqrt(k), bend: (rng() - 0.5) * 0.07, seed: rng(), shade: 1.05, drop: 0 });
  }
  return out;
}

/** Writes one crystal for the graphics card. */
export function writeCrystal(to: Float32Array, at: number, c: Crystal, melt = 0): void {
  to.set([c.x, c.y, c.angle, c.length, c.width, c.lean, c.turn, c.tile, c.grown, c.shade, c.seed, -melt], at);
}
export function writeIcicle(to: Float32Array, at: number, c: Icicle): void {
  to.set([c.x, c.y, Math.PI + c.bend, c.length, c.width, 0, 0, 0, 1, c.shade, c.seed, 1 + c.drop], at);
}
