/**
 * The cold itself, on a coarse grid over the stage: how thick the ice is on the letters, how wet, and how
 * long the ground has been freezing. Ice only ever grows from where ice already is. Pure.
 */
import { clamp } from "../kit/geometry";

export const CELL = 4;
/** Thickness, wetness, age of the pane's frost (px of path), and how dense that frost may get, per cell. */
export const CHANNELS = 4;

export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}
export const emptyBox = (): Box => ({ x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity });
export const isEmpty = (b: Box): boolean => b.x1 <= b.x0 || b.y1 <= b.y0;
export function include(b: Box, x0: number, y0: number, x1: number, y1: number): void {
  b.x0 = Math.min(b.x0, x0);
  b.y0 = Math.min(b.y0, y0);
  b.x1 = Math.max(b.x1, x1);
  b.y1 = Math.max(b.y1, y1);
}

export interface Freeze {
  thick: number;
  age: number;
  pace: number;
  ground: number;
  x: number;
  y: number;
  r: number;
}

export interface Cold {
  readonly w: number;
  readonly h: number;
  readonly data: Float32Array;
  /** What changed since it was last emptied (px on the stage). */
  readonly dirty: Box;
  /** When frost first reaches each cell (px of path), Infinity where none grows, and the places it may begin at by itself. */
  plant: (birth: Float32Array, roots: readonly { x: number; y: number }[], dense: (x: number, y: number) => number) => void;
  /** The first ice: everything spreads from here. */
  seed: (x: number, y: number, r: number) => void;
  /** Lets it freeze for `dt` s: letters up to `thick`, ground up to `age` px of path, only within `r` of (x, y) (Infinity = everywhere), never under a warm hand. */
  freeze: (dt: number, o: Freeze, hand?: { x: number; y: number; r: number } | null) => boolean;
  /** A warm hand at (x, y); returns the ice it took (cells). */
  warm: (dt: number, x: number, y: number, r: number, heat: number) => number;
  /** Takes the ice off every cell in a box that `hit` says; `keep` px of fern stay on the ground. Returns how many had any. */
  strip: (b: Box, hit: (x: number, y: number) => boolean, what?: { letters?: boolean; keep?: number }) => number;
  /** A wet trail. */
  damp: (x: number, y: number, r: number) => void;
  /** Water freezes again. Returns true while any is left. */
  dry: (dt: number) => boolean;
  thick: (x: number, y: number) => number;
  wet: (x: number, y: number) => number;
  age: (x: number, y: number) => number;
  /** Shares of the letters' cells that carry ice. */
  cover: () => number;
}

/** `letters(x, y)`: distance to the ice on the letters in px. The frost of the pane comes later, with `plant`. */
export function createCold(width: number, height: number, letters: (x: number, y: number) => number, rng: () => number): Cold {
  const [w, h] = [Math.ceil(width / CELL), Math.ceil(height / CELL)];
  const n = w * h;
  const data = new Float32Array(n * CHANNELS);
  const isLetter = new Uint8Array(n);
  const born = new Float32Array(n).fill(Infinity);
  const vigour = new Float32Array(n);
  /** Where frost may begin with no ice beside it: at the pane's own rim. */
  const root = new Uint8Array(n);
  let count = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (letters((x + 0.5) * CELL, (y + 0.5) * CELL) < CELL * 1.4) {
        isLetter[i] = 1;
        count++;
      }
      vigour[i] = 0.55 + rng() * 0.9;
    }
  }
  const dirty = emptyBox();
  const touch = (x0: number, y0: number, x1: number, y1: number) => include(dirty, x0 * CELL - CELL, y0 * CELL - CELL, (x1 + 1) * CELL + CELL, (y1 + 1) * CELL + CELL);
  const spanOf = (x: number, y: number, r: number): [number, number, number, number] =>
    Number.isFinite(r) ? [clamp(Math.floor((x - r) / CELL), 0, w), clamp(Math.floor((y - r) / CELL), 0, h), clamp(Math.ceil((x + r) / CELL), 0, w), clamp(Math.ceil((y + r) / CELL), 0, h)] : [0, 0, w, h];
  const read = (x: number, y: number, c: number) => {
    const [cx, cy] = [Math.floor(x / CELL), Math.floor(y / CELL)];
    return cx < 0 || cy < 0 || cx >= w || cy >= h ? 0 : data[(cy * w + cx) * CHANNELS + c];
  };
  /** Ice next door to feed on. */
  const alive = (i: number) => (isLetter[i] && data[i * CHANNELS] > 0.3) || data[i * CHANNELS + 2] > born[i] || root[i] === 1;
  let odd = 0;
  /** Rows with nothing left to freeze at the last depth and reach; anything that takes ice away opens them again. */
  const full = new Uint8Array(h);
  let [lastThick, lastAge] = [0, 0];
  /** Whether anything may be wet. */
  let damp = false;

  return {
    w,
    h,
    data,
    dirty,
    plant(birth, roots, dense) {
      born.set(birth);
      for (let i = 0; i < n; i++) if (Number.isFinite(birth[i])) data[i * CHANNELS + 3] = dense(((i % w) + 0.5) * CELL, (Math.floor(i / w) + 0.5) * CELL);
      for (const r of roots) root[clamp(Math.floor(r.y / CELL), 0, h - 1) * w + clamp(Math.floor(r.x / CELL), 0, w - 1)] = 1;
      full.fill(0);
    },
    seed(x, y, r) {
      const [x0, y0, x1, y1] = spanOf(x, y, r);
      for (let cy = y0; cy < y1; cy++) for (let cx = x0; cx < x1; cx++) if (isLetter[cy * w + cx]) data[(cy * w + cx) * CHANNELS] = Math.max(data[(cy * w + cx) * CHANNELS], 0.34);
      touch(x0, y0, x1, y1);
    },
    freeze(dt, o, hand = null) {
      const [x0, y0, x1, y1] = spanOf(o.x, o.y, o.r);
      const reach = Number.isFinite(o.r) ? o.r / CELL : 0;
      const a = emptyBox();
      // As exact as the grid keeps them: compared with anything finer it would never be done.
      const [thick, age] = [Math.fround(o.thick), Math.fround(o.age)];
      odd ^= 1;
      if (thick !== lastThick || age !== lastAge) full.fill(0);
      [lastThick, lastAge] = [thick, age];
      // Two sweeps in turn, so that a front moves as fast up and left as down and right.
      const [step, first, last] = odd ? [1, x0, x1] : [-1, x1 - 1, x0 - 1];
      for (let cy = odd ? y0 : y1 - 1; cy >= y0 && cy < y1; cy += step) {
        if (full[cy]) continue;
        let open = reach > 0;
        for (let cx = first, i = cy * w + cx; cx !== last; cx += step, i += step) {
          const j = i * CHANNELS;
          const thaw = isLetter[i] === 1 && data[j] < thick;
          const young = born[i] <= age && data[j + 2] < age;
          if (!thaw && !young) continue;
          open = true;
          if (!(alive(i) || (cx > 0 && alive(i - 1)) || (cx < w - 1 && alive(i + 1)) || (cy > 0 && alive(i - w)) || (cy < h - 1 && alive(i + w)))) continue;
          let q = dt * vigour[i];
          if (reach) {
            const near = 1 - Math.hypot(cx - o.x / CELL, cy - o.y / CELL) / reach;
            if (near <= 0) continue;
            q *= Math.min(1, near * 2);
          }
          if (hand && Math.hypot((cx + 0.5) * CELL - hand.x, (cy + 0.5) * CELL - hand.y) < hand.r) continue;
          if (thaw) data[j] = Math.min(thick, data[j] + q * o.pace);
          if (young) data[j + 2] = Math.min(age, Math.max(data[j + 2], born[i] - 5) + q * o.ground);
          if (cx < a.x0) a.x0 = cx;
          if (cx > a.x1) a.x1 = cx;
          if (cy < a.y0) a.y0 = cy;
          if (cy > a.y1) a.y1 = cy;
        }
        if (!open) full[cy] = 1;
      }
      if (a.x1 < a.x0) return false;
      touch(a.x0, a.y0, a.x1, a.y1);
      return true;
    },
    warm(dt, x, y, r, heat) {
      const [x0, y0, x1, y1] = spanOf(x, y, r);
      let took = 0;
      let changed = false;
      for (let cy = y0; cy < y1; cy++) {
        for (let cx = x0; cx < x1; cx++) {
          const i = cy * w + cx;
          const j = i * CHANNELS;
          const far = Math.hypot((cx + 0.5) * CELL - x, (cy + 0.5) * CELL - y) / r;
          if (far >= 1) continue;
          if (data[j] <= 0 && data[j + 1] >= 1 && data[j + 2] <= 0) continue;
          const q = heat * dt * (1 - far * far) * (1.25 - 0.5 * vigour[i]);
          if (isLetter[i] && data[j] > 0) {
            changed = true;
            took += Math.min(data[j], q);
            data[j] = Math.max(0, data[j] - q);
            data[j + 1] = Math.min(1, data[j + 1] + q * 2.4);
            damp = true;
          }
          if (data[j + 2] > 0 && Number.isFinite(born[i])) {
            // First the late barbs go, the stems last, then it can only come back from the edge of the hole.
            changed = true;
            const top = Math.min(data[j + 2], born[i] + 46);
            data[j + 2] = top - q * 75 < born[i] - 6 ? 0 : top - q * 75;
          }
        }
      }
      if (changed) {
        full.fill(0, y0, y1);
        touch(x0, y0, x1, y1);
      }
      return took;
    },
    strip(b, hit, { letters: off = true, keep = 0 } = {}) {
      const [x0, y0] = [clamp(Math.floor(b.x0 / CELL), 0, w), clamp(Math.floor(b.y0 / CELL), 0, h)];
      const [x1, y1] = [clamp(Math.ceil(b.x1 / CELL), 0, w), clamp(Math.ceil(b.y1 / CELL), 0, h)];
      let had = 0;
      for (let cy = y0; cy < y1; cy++) {
        for (let cx = x0; cx < x1; cx++) {
          const i = cy * w + cx;
          const j = i * CHANNELS;
          const rest = keep > 0 && born[i] < keep ? keep : 0;
          if ((data[j] <= 0 || !off) && data[j + 2] <= rest) continue;
          if (!hit((cx + 0.5) * CELL, (cy + 0.5) * CELL)) continue;
          had++;
          if (off) data[j] = data[j + 1] = 0;
          data[j + 2] = Math.min(data[j + 2], rest);
        }
      }
      if (had) {
        full.fill(0, y0, y1);
        touch(x0, y0, x1, y1);
      }
      return had;
    },
    damp(x, y, r) {
      damp = true;
      const [x0, y0, x1, y1] = spanOf(x, y, r);
      for (let cy = y0; cy < y1; cy++) for (let cx = x0; cx < x1; cx++) if (isLetter[cy * w + cx]) data[(cy * w + cx) * CHANNELS + 1] = Math.max(data[(cy * w + cx) * CHANNELS + 1], 0.85);
      touch(x0, y0, x1, y1);
    },
    dry(dt) {
      if (!damp) return false;
      const b = emptyBox();
      for (let i = 0, j = 1; i < n; i++, j += CHANNELS) {
        if (data[j] <= 0) continue;
        data[j] = Math.max(0, data[j] - dt * 0.45);
        include(b, i % w, Math.floor(i / w), i % w, Math.floor(i / w) + 0.01);
      }
      if (b.x1 < b.x0) return (damp = false);
      touch(b.x0, b.y0, b.x1, b.y1);
      return true;
    },
    thick: (x, y) => read(x, y, 0),
    wet: (x, y) => read(x, y, 1),
    age: (x, y) => read(x, y, 2),
    cover() {
      let c = 0;
      for (let i = 0; i < n; i++) if (isLetter[i] && data[i * CHANNELS] > 0.3) c++;
      return count ? c / count : 0;
    },
  };
}
