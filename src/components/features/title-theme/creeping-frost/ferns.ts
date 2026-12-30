/**
 * Frost on a pane: long curved ribs with fine hairs along both sides, all in one plane. Many tips grow at once, each stops where another has been. What a tip
 * reaches later is born later, so showing the picture up to a moment shows it as it grew. Pure.
 */
import { createRidges, type Ridges } from "./segments";

const CELL = 1.5;
const TAKEN = 65535;

export interface Root {
  x: number;
  y: number;
  /** Direction it starts in, radians, 0 = right, y down. */
  dir: number;
  /** Head start (negative = earlier). */
  at?: number;
}
export interface Ground {
  width: number;
  height: number;
  /** Size of the pattern (1 = the 500 px title). */
  k: number;
  /** How far a point is from what must stay free; 0 or less = no ice there. */
  clear: (x: number, y: number) => number;
}
export interface Ferns {
  ridges: Ridges;
  /** Birth in the ridges is a share of this path length (px). */
  span: number;
}

interface Tip {
  x: number;
  y: number;
  dir: number;
  curl: number;
  level: 0 | 1;
  id: number;
  parent: number;
  t: number;
  run: number;
  max: number;
  side: number;
  /** Path a second, against the first stem's: every barb has its own, or the edge of a fern would be a straight cut. */
  pace: number;
  next: number;
  /** Where the next side stem begins (stems only). */
  fork: number;
}

const STEM_STEP = 5;
const BARB_STEP = 7;
/** A barb grows at about this share of its stem's pace: it gives every fern its taper. */
const BARB_PACE = 0.5;

export function* growFerns(g: Ground, roots: readonly Root[], rng: () => number, span: number): Generator<void, Ferns, void> {
  const { k } = g;
  const [gw, gh] = [Math.ceil(g.width / CELL), Math.ceil(g.height / CELL)];
  const taken = new Uint16Array(gw * gh);
  // The clearance is smooth: asked on a coarse grid.
  const COARSE = 4;
  for (let cy = 0; cy < gh; cy += COARSE) {
    for (let cx = 0; cx < gw; cx += COARSE) {
      if (g.clear((cx + COARSE / 2) * CELL, (cy + COARSE / 2) * CELL) > 0) continue;
      for (let y = cy; y < Math.min(gh, cy + COARSE); y++) taken.fill(TAKEN, y * gw + cx, y * gw + Math.min(gw, cx + COARSE));
    }
    if (cy % 32 === 0) yield;
  }
  const ridges = createRidges(16000);
  const buckets: Tip[][] = Array.from({ length: Math.ceil(span / 2) + 2 }, () => []);
  const push = (t: Tip) => {
    const b = Math.max(0, Math.floor(t.t / 2));
    if (b < buckets.length) buckets[b].push(t);
  };
  let ids = 0;
  const newId = () => (ids = (ids % (TAKEN - 2)) + 1);
  const cellAt = (x: number, y: number) => {
    const [cx, cy] = [Math.floor(x / CELL), Math.floor(y / CELL)];
    return cx < 0 || cy < 0 || cx >= gw || cy >= gh ? -1 : cy * gw + cx;
  };
  /** Something that is no ice stands there: a tip does not feel its way along that. */
  const wall = (x: number, y: number) => {
    const c = cellAt(x, y);
    return c < 0 || taken[c] === TAKEN;
  };
  const free = (x: number, y: number, id: number, parent: number, young: boolean) => {
    const c = cellAt(x, y);
    if (c < 0) return false;
    const v = taken[c];
    return v === 0 || v === id || (young && v === parent);
  };
  const mark = (x0: number, y0: number, x1: number, y1: number, id: number) => {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / (CELL * 0.8));
    for (let i = 1; i <= n; i++) {
      const c = cellAt(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n);
      if (c >= 0 && taken[c] !== TAKEN) taken[c] = id;
    }
  };
  const birth = (t: number) => Math.max(0, Math.min(1, t / span));
  for (const r of roots) {
    push({ x: r.x, y: r.y, dir: r.dir, curl: ((rng() < 0.5 ? -1 : 1) * (0.004 + rng() * 0.0055)) / k, level: 0, id: newId(), parent: 0, t: Math.max(0, r.at ?? rng() * 8), run: 0, max: 1e9, side: rng() < 0.5 ? 1 : -1, pace: 1, next: 5 * k, fork: (50 + rng() * 80) * k });
  }

  function advance(tip: Tip): void {
    const stem = tip.level === 0;
    const step = (stem ? STEM_STEP : BARB_STEP) * k;
    tip.dir += tip.curl * step;
    if (stem) {
      // A slow bend that keeps its sign: plumes, not twigs.
      tip.curl += ((rng() - 0.5) * 0.003 + Math.sign(tip.curl) * 0.0003) / k;
      if (Math.abs(tip.curl) > 0.009 / k) tip.curl *= 0.86;
    }
    let ok = false;
    for (const turn of stem ? [0, 0.35, -0.35, 0.7, -0.7] : [0]) {
      const d = tip.dir + turn;
      const look = step * 1.5;
      if (wall(tip.x + Math.cos(d) * look, tip.y + Math.sin(d) * look)) break;
      if (!free(tip.x + Math.cos(d) * step, tip.y + Math.sin(d) * step, tip.id, tip.parent, tip.run < 9 * k) || !free(tip.x + Math.cos(d) * look, tip.y + Math.sin(d) * look, tip.id, tip.parent, tip.run < 9 * k)) continue;
      tip.dir = d;
      ok = true;
      break;
    }
    if (!ok) return;
    const [x, y] = [tip.x + Math.cos(tip.dir) * step, tip.y + Math.sin(tip.dir) * step];
    const { pace } = tip;
    const t = tip.t + step / pace;
    // Hairs grow finer as they run on, and straighter.
    const w = (stem ? 0.72 : Math.max(0.36, 0.6 - (0.24 * tip.run) / (90 * k))) * k;
    if (!stem) tip.curl *= 0.975;
    ridges.add(tip.x, tip.y, x, y, w, w, birth(tip.t), birth(t));
    mark(tip.x, tip.y, x, y, tip.id);
    tip.run += step;
    while (tip.next < tip.run) {
      const back = tip.run - tip.next;
      const [bx, by] = [x - Math.cos(tip.dir) * back, y - Math.sin(tip.dir) * back];
      const bt = t - back / pace;
      if (stem) {
        for (const side of [-1, 1]) {
          const lean = 0.58 + (rng() - 0.5) * 0.12;
          // Hairs bend forward, the way the rib goes, until they almost run along with it.
          push({ x: bx, y: by, dir: tip.dir + side * lean, curl: (-side * (0.0035 + rng() * 0.004)) / k + tip.curl * 0.7, level: 1, id: newId(), parent: tip.id, t: bt + rng() * 6, run: 0, max: (rng() < 0.3 ? 20 + rng() * 40 : 900) * k, side, pace: BARB_PACE * (0.62 + rng() * 0.72), next: Infinity, fork: (10 + rng() * 26) * k });
        }
        tip.next += (2.1 + rng() * 1.1) * k;
      }
    }
    if (!stem && tip.run > tip.fork) {
      // Where they spread, new ones fill the space between.
      push({ ...tip, x, y, dir: tip.dir + tip.side * (0.14 + rng() * 0.12), id: newId(), parent: tip.id, t, run: 0, pace: tip.pace * (0.8 + rng() * 0.3), fork: (14 + rng() * 30) * k });
      tip.fork = tip.run + (14 + rng() * 30) * k;
    }
    if (stem && tip.run > tip.fork) {
      const side = rng() < 0.5 ? 1 : -1;
      push({ ...tip, x, y, dir: tip.dir + side * (0.42 + rng() * 0.4), curl: (side * (0.001 + rng() * 0.005)) / k, id: newId(), parent: tip.id, t: t + 2, run: 0, next: 9 * k, fork: (70 + rng() * 90) * k });
      tip.fork = tip.run + (55 + rng() * 80) * k;
    }
    tip.x = x;
    tip.y = y;
    tip.t = t;
    if (tip.run < tip.max && t < span) push(tip);
  }

  let done = 0;
  for (let b = 0; b < buckets.length; b++) {
    const now = buckets[b];
    // Tips pushed into the bucket being worked on are taken in the same pass.
    for (let i = 0; i < now.length; i++) {
      advance(now[i]);
      if (++done % 400 === 0) yield;
    }
    buckets[b] = [];
  }
  return { ridges, span };
}
