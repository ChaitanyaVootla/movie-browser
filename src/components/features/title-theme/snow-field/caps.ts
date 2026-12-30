/** The snow lying on the letters: where they have a ledge, how much it carries, and how much lies there now. */
import type { Rect } from "../kit";
import { noise } from "./noise";

/** Room over the letters, and the most a ledge can carry. */
export const PAD = 16;
export const MOST = 14;
const CELL = 4;
const INK = 110;

export interface Ledge {
  x: number;
  y: number;
  /** What it carries at most, px. */
  cap: number;
  /** Its cell in `load`. */
  at: number;
}

export interface Caps {
  /** The part of the hero this covers. */
  box: Rect;
  w: number;
  h: number;
  /** Per pixel: height above its ledge, what the ledge carries, unused, whether there is one. */
  map: Uint8Array;
  ledges: Ledge[];
  lw: number;
  lh: number;
  /** How much of it lies there now, 0..255 per cell. */
  load: Uint8Array;
  /** The same, exact, for growing. */
  now: Float32Array;
  changed: boolean;
  /** Whether something of it is missing. */
  bare: boolean;
}

/** Reads the ledges out of the logo's alpha (`w` x `h`, one byte per pixel). */
export function readCaps(alpha: ArrayLike<number>, w: number, h: number, ink: Rect, s: number, seed: number): Caps {
  const H = h + PAD;
  const map = new Uint8Array(w * H * 4);
  const lw = Math.ceil(w / CELL) + 1;
  const lh = Math.ceil(H / CELL) + 1;
  // Upper edges with room above them, linked from column to column into ledges.
  const chains: { x: number; y: number; clear: number }[][] = [];
  let open: { x: number; y: number; clear: number }[][] = [];
  for (let x = 0; x < w; x++) {
    const next: typeof open = [];
    let clear = PAD;
    for (let y = 0; y < h; y++) {
      if (alpha[y * w + x] <= INK) {
        clear++;
        continue;
      }
      let deep = 1;
      while (deep < 4 && y + deep < h && alpha[(y + deep) * w + x] > INK) deep++;
      if (clear >= 4 && deep >= 4) {
        const at = open.findIndex((c) => Math.abs(c[c.length - 1].y - y) <= 1);
        const chain = at >= 0 ? open.splice(at, 1)[0] : [];
        if (at < 0) chains.push(chain);
        chain.push({ x, y, clear });
        next.push(chain);
      }
      clear = 0;
    }
    open = next;
  }
  const ledges: Ledge[] = [];
  const wide = Math.max(2, Math.round(4 * s));
  for (const chain of chains) {
    const n = chain.length;
    if (n < 7) continue;
    // As much as fits under the letter above, without a spike where there is a gap in that one.
    const room = chain.map((_, i) => Math.min(...chain.slice(Math.max(0, i - 2 * wide), i + 2 * wide + 1).map((o) => o.clear)));
    const raw = chain.map((o, i) => {
      const end = Math.min(i, n - 1 - i) + 0.5;
      const lump = 0.62 + 0.62 * noise(o.x * 0.028 + o.y, 1, seed) + 0.16 * noise(o.x * 0.09, o.y, seed + 2);
      return Math.min(MOST - 1.5, 0.6 * room[i], 9.5 * s * lump) * Math.sqrt(1 - Math.exp(-end / (4.5 * s)));
    });
    chain.forEach((o, i) => {
      const part = raw.slice(Math.max(0, i - wide), i + wide + 1);
      const end = Math.min(1, (Math.min(i, n - 1 - i) + 0.7) / (2.2 * s));
      const cap = (part.reduce((t, v) => t + v, 0) / part.length) * Math.sqrt(end);
      if (cap < 0.8) return;
      const { x } = o;
      const ly = o.y + PAD;
      for (let up = 0; up < Math.min(MOST, cap + 2.5); up++) {
        const row = ly - 1 - up;
        if (row < 0) break;
        const k = (row * w + x) * 4;
        map[k] = ((up + 0.5) / MOST) * 255;
        map[k + 1] = (cap / MOST) * 255;
        map[k + 3] = 255;
      }
      ledges.push({ x, y: ly, cap, at: Math.min(lh - 1, Math.round(ly / CELL)) * lw + Math.min(lw - 1, Math.round(x / CELL)) });
    });
  }
  return { box: { left: ink.left, top: ink.top - PAD, width: w, height: H }, w, h: H, map, ledges, lw, lh, load: new Uint8Array(lw * lh).fill(255), now: new Float32Array(lw * lh).fill(1), changed: true, bare: false };
}

/** Knocks off what lies where `hit` says so; `drop` gets each lump that falls. */
export function knock(c: Caps, hit: (x: number, y: number) => boolean, drop: (x: number, y: number, size: number) => void): number {
  const gone = new Set<number>();
  let n = 0;
  for (const o of c.ledges) {
    const [x, y] = [c.box.left + o.x, c.box.top + o.y];
    if (c.now[o.at] < 0.25 || !hit(x, y)) continue;
    // One row up and down too: the shader smooths between rows.
    for (const at of [o.at - c.lw, o.at, o.at + c.lw]) if (at >= 0 && at < c.now.length) gone.add(at);
    if (o.x % 3 === 0) {
      drop(x, y - o.cap * 0.5, o.cap * c.now[o.at]);
      n++;
    }
  }
  for (const at of gone) {
    c.now[at] = 0;
    c.load[at] = 0;
  }
  if (gone.size > 0) c.changed = c.bare = true;
  return n;
}

/** It snows on them again. */
export function gather(c: Caps, amount: number): void {
  if (amount <= 0 || !c.bare) return;
  c.bare = false;
  c.changed = true;
  for (let i = 0; i < c.now.length; i++) {
    if (c.now[i] >= 1) continue;
    c.now[i] = Math.min(1, c.now[i] + amount * (0.7 + 0.6 * ((i * 7919) % 13) / 13));
    c.load[i] = c.now[i] * 255;
    c.bare ||= c.now[i] < 1;
  }
}
