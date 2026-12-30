/** The ice as a whole: the cold on its grid, the crystals that stand in it and the icicles below, and what has changed since it was last drawn. Pure. */
import { clamp, smoothstep } from "../kit/geometry";
import { CELL, CHANNELS, createCold, emptyBox, include, type Box, type Cold } from "./cold";
import { FROND, hangIcicles, plantCrystals, toLetters, writeCrystal, writeIcicle, type Crystal, type Icicle } from "./crystals";
import type { Crust } from "./crust";
import type { Room } from "./layout";
import type { Outline } from "./letters";

export interface Hand {
  x: number;
  y: number;
  /** 0 to 1: how warm it has become here. */
  heat: number;
  r: number;
}

export interface Shed {
  /** Written like the ones on the letters, to be thrown. */
  crystals: Crystal[];
  icicles: Icicle[];
}

export interface Winter {
  readonly cold: Cold;
  readonly crystals: readonly Crystal[];
  readonly icicles: readonly Icicle[];
  /** Drawn list: icicles first, then crystals from the back to the front. */
  readonly fronds: Float32Array;
  readonly frondCount: number;
  /** Boxes to draw again: the crystals' and the lying ice's. */
  readonly frostBox: Box;
  readonly layBox: Box;
  /** Crystals follow the cold under them, every second one in turn; `hand` shrinks those it is near. Returns true while any moves. */
  grow: (dt: number, haste: number, hand: Hand | null) => boolean;
  /** Breaks off everything whose foot is in the box and where `hit` says: gone from the letters, returned as it stood. */
  shed: (box: Box, hit?: (x: number, y: number) => boolean) => Shed;
  /** More cold round a point: what stands there may grow longer. */
  swell: (x: number, y: number, r: number, by: number) => void;
  /** Water reaches an icicle near a point and freezes on it. Returns whether there was one. */
  feed: (x: number, y: number, by: number) => boolean;
  /** Everything at once, for a still. */
  settle: (thick: number) => void;
  touch: (x0: number, y0: number, x1: number, y1: number) => void;
  drawn: () => void;
}

const NONE = [Infinity, Infinity, -Infinity, -Infinity];

export function createWinter(o: Outline, room: Room, crust: Crust, rng: () => number): Winter {
  const { stage } = room;
  const [w, h] = [Math.ceil(stage.width / CELL), Math.ceil(stage.height / CELL)];
  /** Every cell the crust reaches into belongs to it. */
  const iced = (x: number, y: number) => [[0, 0], [-2, -2], [2, -2], [-2, 2], [2, 2]].some(([a, b]) => crust.at(x + a, y + b) > 0.25);
  const cold = createCold(stage.width, stage.height, (x, y) => (iced(x, y) ? 0 : toLetters(o, room, x, y)), rng);
  const crystals = plantCrystals(o, room, crust.at, rng);
  const icicles = hangIcicles(o, room, crust.at, rng);
  const fronds = new Float32Array((crystals.length + icicles.length) * FROND);
  const melts = new Float32Array(crystals.length);
  /** Where in the cold's data each one stands. */
  const feet = Int32Array.from(crystals, (c) => (clamp(Math.floor(c.y / CELL), 0, h - 1) * w + clamp(Math.floor(c.x / CELL), 0, w - 1)) * CHANNELS);
  /** The depth of cold each one has come to rest at; it is left alone until that changes. */
  const calm = new Float32Array(crystals.length).fill(-1);
  let turn = 0;
  const longest = crystals.reduce((l, c) => Math.max(l, c.length), 0);
  const frostBox = emptyBox();
  const layBox = emptyBox();
  const touch = (x0: number, y0: number, x1: number, y1: number) => {
    include(frostBox, x0, y0, x1, y1);
    include(layBox, x0 - 9, y0 - 9, x1 + 9, y1 + 9);
  };
  const boxOf = (c: Crystal) => {
    const [tx, ty] = [c.x + Math.sin(c.angle) * c.length * 1.12, c.y - Math.cos(c.angle) * c.length * 1.12];
    const side = c.length * 0.3 * c.width + 3;
    touch(Math.min(c.x, tx) - side, Math.min(c.y, ty) - side, Math.max(c.x, tx) + side, Math.max(c.y, ty) + side);
  };
  const boxOfIcicle = (c: Icicle, l: number) => touch(c.x - c.width * 3, c.y - 3, c.x + c.width * 3, c.y + l + c.width * 3);
  const write = (i: number) => writeCrystal(fronds, (icicles.length + i) * FROND, crystals[i], melts[i]);
  const writeAll = () => {
    icicles.forEach((c, i) => writeIcicle(fronds, i * FROND, c));
    crystals.forEach((_, i) => write(i));
  };
  writeAll();

  return {
    cold,
    crystals,
    icicles,
    fronds,
    frondCount: crystals.length + icicles.length,
    frostBox,
    layBox,
    touch,
    grow(by, haste, hand) {
      let moved = false;
      turn ^= 1;
      let dt = by * 2;
      const far = hand ? hand.r * 1.25 + longest : 0;
      for (let i = turn; i < crystals.length; i += 2) {
        const under = cold.data[feet[i]];
        const c = crystals[i];
        // Settled, and no warm hand by it.
        if (calm[i] === under && (!hand || Math.abs(c.x - hand.x) > far || Math.abs(c.y - hand.y) > far)) continue;
        // It needs ice to stand on, and grows as fast as the cold is deep.
        const want = under > 0.16 ? c.full * smoothstep(0.16, 0.7, under) : 0;
        let next = c.grown;
        let melt = melts[i];
        const by = hand ? hand.r * 1.25 + c.length : 0;
        if (hand && c.grown > 0 && Math.abs(c.x - hand.x) < by && Math.abs(c.y - hand.y) < by) {
          const tip = c.grown * c.length;
          const [tx, ty] = [c.x + Math.sin(c.angle) * tip, c.y - Math.cos(c.angle) * tip];
          const near = Math.min(Math.hypot(tx - hand.x, ty - hand.y), Math.hypot((c.x + tx) / 2 - hand.x, (c.y + ty) / 2 - hand.y));
          const q = hand.heat * clamp(1.25 - near / hand.r, 0, 1);
          if (q > 0) {
            next = Math.max(0, next - q * dt * (1.5 + 14 / Math.max(8, c.length)));
            melt = Math.min(1, melt + q * dt * 3.2);
          }
        }
        if (next === c.grown) {
          if (want > c.grown) next = Math.min(want, c.grown + dt * haste * c.pace * (0.35 + 9 / (c.length + 9)));
          else if (want < c.grown - 0.02) next = Math.max(want, c.grown - dt * 1.6);
          melt = Math.max(0, melt - dt * 0.6);
        }
        const still = next === c.grown && melt === melts[i];
        calm[i] = still ? under : -1;
        if (still) continue;
        c.grown = next;
        melts[i] = melt;
        write(i);
        boxOf(c);
        moved = true;
      }
      dt = by;
      for (let i = 0; i < icicles.length; i++) {
        const c = icicles[i];
        const under = cold.thick(c.x, c.y - 2);
        const want = under > 0.3 ? c.full * smoothstep(0.3, 0.9, under) : 0;
        let next = c.length;
        if (hand && hand.heat > 0.02) {
          const near = Math.hypot(c.x - hand.x, c.y + c.length * 0.6 - hand.y);
          next = Math.max(0, next - hand.heat * clamp(1.2 - near / hand.r, 0, 1) * dt * 26);
        }
        if (next === c.length) {
          if (want > c.length) next = Math.min(want, c.length + dt * haste * 7);
          else if (want < c.length - 1 && under < 0.2) next = Math.max(want, c.length - dt * 30);
        }
        const drop = Math.max(0, c.drop - dt * 0.3);
        if (next === c.length && drop === c.drop) continue;
        boxOfIcicle(c, Math.max(c.length, next));
        c.length = next;
        c.drop = drop;
        writeIcicle(fronds, i * FROND, c);
        moved = true;
      }
      return moved;
    },
    shed(box, hit) {
      const { x0, y0, x1, y1 } = box;
      const goes = (x: number, y: number) => x >= x0 && x < x1 && y >= y0 && y < y1 && (!hit || hit(x, y));
      const out: Shed = { crystals: [], icicles: [] };
      for (let i = 0; i < crystals.length; i++) {
        const c = crystals[i];
        if (c.x < x0 || c.x >= x1 || c.y < y0 || c.y >= y1 || c.grown < 0.08 || (hit && !hit(c.x, c.y))) continue;
        boxOf(c);
        out.crystals.push({ ...c });
        c.grown = 0;
        c.full = 0.62 + rng() * 0.24;
        melts[i] = 0;
        calm[i] = -1;
        write(i);
      }
      icicles.forEach((c, i) => {
        if (c.length < 2 || !goes(c.x, c.y)) return;
        boxOfIcicle(c, c.length);
        out.icicles.push({ ...c });
        c.length = 0;
        c.drop = 0;
        writeIcicle(fronds, i * FROND, c);
      });
      return out;
    },
    swell(x, y, r, by) {
      calm.fill(-1);
      for (const c of crystals) {
        const near = 1 - Math.hypot(c.x - x, c.y - y) / r;
        if (near > 0) c.full = Math.min(1, c.full + by * near);
      }
      for (const c of icicles) if (Math.hypot(c.x - x, c.y - y) < r) c.full = Math.min(c.most, c.full + by * 12 * room.k);
    },
    feed(x, y, by) {
      const c = icicles.reduce<Icicle | null>((a, b) => (Math.hypot(b.x - x, b.y - y) < Math.min(16 * room.k, a ? Math.hypot(a.x - x, a.y - y) : Infinity) ? b : a), null);
      if (!c) return false;
      c.full = Math.min(c.most, c.full + by);
      c.drop = 1;
      return true;
    },
    settle(thick) {
      const { data } = cold;
      cold.seed(room.ink.left + room.ink.width / 2, room.ink.top + room.ink.height / 2, 5000);
      for (let i = 0, j = 0; i < w * h; i++, j += 4) {
        if (data[j] > 0) data[j] = thick * (0.8 + 0.2 * rng());
        data[j + 1] = data[j + 2] = 0;
      }
      crystals.forEach((c, i) => {
        c.grown = c.full * smoothstep(0.16, 0.7, cold.thick(c.x, c.y));
        melts[i] = 0;
      });
      icicles.forEach((c) => (c.length = c.full * smoothstep(0.3, 0.9, cold.thick(c.x, c.y - 2))));
      writeAll();
      touch(0, 0, stage.width, stage.height);
    },
    drawn() {
      for (const b of [frostBox, layBox, cold.dirty]) [b.x0, b.y0, b.x1, b.y1] = NONE;
    },
  };
}
