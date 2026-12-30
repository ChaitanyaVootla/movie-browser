/** A drawn line of ink hanging in the air: the visitor's own strokes, and the flourish it writes by itself. It hangs for a breath, beads up like any thread of liquid, and lets go. */
import type { Drops } from "./drops";
import type { Pen } from "./pen";
import { clamp01, mix, smooth, type Bounds, type Vec } from "./space";

interface Node extends Vec {
  r: number;
  /** Starts a new stroke: nothing joins it to the one before. */
  first: boolean;
  /** When it lets go (seconds on the line's clock); Infinity while it hangs. */
  goes: number;
  gone: boolean;
}

export interface InkLine {
  readonly count: number;
  add: (x: number, y: number, r: number, first?: boolean) => void;
  /** Hangs for `breath` more seconds, then falls home or rises, node after node over `spread` s. */
  release: (breath: number, spread: number, way: "fall" | "rise") => void;
  /** Takes back a release that has not begun (the visitor writes on). */
  hold: () => void;
  readonly falling: boolean;
  clear: () => void;
  step: (dt: number, drops: Drops, home: (x: number) => Vec, random: () => number) => boolean;
  draw: (pen: Pen) => void;
}

const THIN = 0.2;
const BEADING = 0.5;

export function createLine(most: number): InkLine {
  let nodes: Node[] = [];
  let clock = 0;
  let from = Infinity;
  let way: "fall" | "rise" = "fall";
  return {
    get count() {
      return nodes.length;
    },
    get falling() {
      return clock >= from;
    },
    add: (x, y, r, first = false) => {
      if (nodes.length >= most) nodes.shift();
      nodes.push({ x, y, r, first: first || nodes.length === 0, goes: Infinity, gone: false });
    },
    release: (breath, spread, how) => {
      way = how;
      from = clock + breath;
      const n = Math.max(1, nodes.length - 1);
      nodes.forEach((p, i) => (p.goes = from + (i / n) * spread + (((i * 37) % 11) / 11) * 0.09));
    },
    hold: () => {
      if (clock >= from) return;
      from = Infinity;
      for (const p of nodes) p.goes = Infinity;
    },
    clear: () => {
      nodes = [];
      from = Infinity;
    },
    step: (dt, drops, home, random) => {
      if (!nodes.length) return false;
      clock += dt;
      let left = 0;
      for (let i = 0; i < nodes.length; i++) {
        const p = nodes[i];
        if (clock < p.goes) {
          // It sags a little while it hangs.
          if (from < Infinity && way === "fall") p.y += 5 * dt * clamp01(1 - (p.goes - clock));
          left++;
        } else {
          if (!p.gone) {
            p.gone = true;
            if (way === "rise") drops.rise(p.x, p.y, Math.max(1.7, Math.min(4.6, p.r * 0.85)), random() * 0.05);
            else if (i % 3 === 0) drops.fall(p.x, p.y, 20 + random() * 60, Math.max(1.6, p.r * 1.12), home(p.x), random() * 0.05, 0);
          }
          if (clock < p.goes + THIN) left++;
        }
      }
      if (!left) {
        nodes = [];
        from = Infinity;
      }
      return nodes.length > 0;
    },
    draw: (pen) => {
      for (let i = 1; i < nodes.length; i++) {
        const [a, b] = [nodes[i - 1], nodes[i]];
        if (b.first) {
          pen.bead(b.x, b.y, radius(b, i), 0, 1, 1);
          continue;
        }
        if (a.gone && b.gone && clock > a.goes + THIN && clock > b.goes + THIN) continue;
        pen.seg(a.x, a.y, radius(a, i - 1), b.x, b.y, radius(b, i));
      }
    },
  };
  function radius(p: Node, i: number): number {
    let r = p.r;
    if (p.goes < Infinity) {
      const k = smooth(-BEADING, 0, clock - p.goes);
      // A thread of liquid breaks into evenly spaced beads.
      r *= 1 + k * ((0.42 + 0.3 * Math.sin(i * 1.7)) * Math.cos((i / 3.4) * Math.PI * 2 + Math.sin(i * 0.31) * 1.6) - 0.16);
      if (clock > p.goes) r *= 1 - clamp01((clock - p.goes) / THIN);
    }
    return r;
  }
}

/** Through the points, evenly spaced by `gap` (Catmull-Rom). */
export function curve(points: readonly Vec[], gap: number): Vec[] {
  const out: Vec[] = [];
  let rest = 0;
  let last: Vec | null = null;
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b, c, d] = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(points.length - 1, i + 2)]];
    const steps = Math.max(8, Math.ceil(Math.hypot(c.x - b.x, c.y - b.y)));
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const at = (p0: number, p1: number, p2: number, p3: number) => 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t);
      const p = { x: at(a.x, b.x, c.x, d.x), y: at(a.y, b.y, c.y, d.y) };
      if (!last) out.push(p);
      else {
        rest += Math.hypot(p.x - last.x, p.y - last.y);
        if (rest >= gap) {
          out.push(p);
          rest = 0;
        }
      }
      last = p;
    }
  }
  return out;
}

/** The thickness of a broad nib held at 40 degrees moving along (dx, dy): 0 thin .. 1 thick. */
export function nib(dx: number, dy: number): number {
  const a = Math.atan2(dy, dx) - 0.7;
  return Math.abs(Math.sin(a)) ** 1.4;
}

/**
 * The flourish: our own swash. A big swing beside the title (when there is room), one long line back over it
 * with a loop in the middle, and a curl to finish. `strip` is the free band over the title; with someone
 * standing over it (`under`) the loop moves to her right and the line passes below her.
 */
export function flourish(strip: Bounds, beside: Bounds | null, under: { x0: number; x1: number; y: number } | null = null): (Vec & { r: number })[] {
  const h = Math.max(24, Math.min(132, strip.y1 - strip.y0 - 22));
  const wide = strip.x1 - strip.x0;
  const p = (x: number, v: number): Vec => ({ x: strip.x0 + (x / 500) * wide, y: strip.y1 - 4 - v * (h - 4) });
  const points: Vec[] = [];
  if (beside) {
    const e = Math.min(215, beside.x1 - 500 - 24);
    const top = Math.max(beside.y0 + 16, -h - 10);
    points.push(
      { x: 500 + e * 0.3, y: 88 },
      { x: 500 + e * 0.64, y: 102 },
      { x: 500 + e * 0.98, y: 40 },
      { x: 500 + e * 0.82, y: mix(40, top, 0.68) },
      { x: 500 + e * 0.3, y: mix(40, top, 1) },
    );
  } else points.push(p(492, 0.2), p(500, 0.75), p(470, 0.98));
  /** Round an ellipse from angle a to b (quarter turns, 0 = right, 1 = top), growing from r0 to r1. */
  const turn = (cx: number, cv: number, rx: number, rv: number, a: number, b: number, r0 = 1, r1 = 1, drift = 0) => {
    const n = Math.ceil(Math.abs(b - a) * 2.5);
    for (let i = 0; i <= n; i++) {
      const s = i / n;
      const w = mix(a, b, s) * (Math.PI / 2);
      const r = mix(r0, r1, s);
      points.push(p(cx + Math.cos(w) * rx * r - drift * s, cv + Math.sin(w) * rv * r));
    }
  };
  // Loops stay round however low the band is.
  const round = (most: number, rv: number) => Math.min(most, (rv * h * 0.82 * 500) / wide);
  if (under) {
    const low = Math.min(0.2, (strip.y1 - 4 - under.y) / h - 0.06);
    const rx = Math.min(round(48, 0.42), (500 - under.x1) / 2 - 12);
    const cx = under.x1 + rx + 14;
    points.push(p(Math.min(492, cx + rx + 26), 0.62));
    turn(cx, 0.46, rx, 0.42, 3.2, -1, 1, 0.96, 6);
    points.push(p(mix(under.x0, under.x1, 0.62), low * 0.6), p(under.x0, low));
    const left = Math.min(round(56, 0.46), under.x0 / 2);
    points.push(p(left * 1.9, 0.42));
    turn(left * 0.86, 0.5, left, 0.46, 0.5, 5.4, 1, 0.24);
  } else if (wide < 330) {
    // Room for one curl only.
    const rx = round(150, 0.44);
    points.push(p(430, 0.6), p(mix(rx * 2, 430, 0.45), 0.12));
    turn(rx + 8, 0.5, rx, 0.44, -0.75, -5.6, 1, 0.24);
  } else {
    points.push(p(424, 0.74), p(352, 0.24));
    turn(276, 0.53, round(38, 0.45), 0.45, 3, -1, 1, 0.98, 14);
    points.push(p(190, 0.16), p(128, 0.5));
    turn(46, 0.52, round(48, 0.46), 0.46, 0.7, 5.4, 1, 0.24);
  }
  const line = curve(points, 5);
  const scale = Math.min(1.15, 0.72 + h / 260);
  return line.map((q, i) => {
    const n = line[Math.min(line.length - 1, i + 1)];
    const b = line[Math.max(0, i - 1)];
    const s = i / (line.length - 1);
    const ends = smooth(0, 0.05, s) * (1 - smooth(0.9, 1, s) * 0.75);
    return { x: q.x, y: q.y, r: scale * (1.5 + 6.4 * nib(n.x - b.x, n.y - b.y)) * mix(0.3, 1, ends) };
  });
}
