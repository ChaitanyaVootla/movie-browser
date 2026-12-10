/**
 * The dalgona's geometry, pure: the umbrella pressed into it (our own simple
 * drawing, as a closed polyline in candy units: radius 1, y down), scoring
 * along that line, the cracks a tap starts, and the shards it snaps into.
 */

export interface Pt {
  x: number;
  y: number;
}

const SCALE = 1.2;
const SHIFT = -0.03;

/** The umbrella outline, clockwise from the canopy's left corner; closed (the last point joins the first). */
export function umbrellaOutline(): Pt[] {
  const pts: Pt[] = [];
  const arc = (cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, n: number) => {
    for (let i = 1; i <= n; i++) {
      const a = a0 + ((a1 - a0) * i) / n;
      pts.push({ x: cx + Math.cos(a) * rx, y: cy + Math.sin(a) * ry });
    }
  };
  const W = 0.56; // canopy half width
  const TOP = -0.5;
  const Y0 = -0.02; // the canopy's lower edge
  const SH = 0.04; // shaft half width
  pts.push({ x: -W, y: Y0 });
  // The dome, over the top.
  arc(0, Y0, W, Y0 - TOP, Math.PI, Math.PI * 2, 44);
  // Three scallops under it, right to left; the shaft comes out of the middle one.
  const third = (2 * W) / 3;
  const dip = 0.085;
  arc(W - third / 2, Y0, third / 2, dip, 0, -Math.PI, 12);
  const midR = third / 2;
  const aShaft = Math.acos(SH / midR);
  arc(0, Y0, midR, dip, 0, -aShaft, 5);
  const shaftTop = pts[pts.length - 1].y;
  // Down the shaft, round the hook (a J to the right), and back up.
  const HY = 0.4;
  const hc = 0.125;
  const rin = hc - SH;
  const rout = hc + SH;
  for (let i = 1; i <= 8; i++) pts.push({ x: SH, y: shaftTop + ((HY - shaftTop) * i) / 8 });
  arc(hc, HY, rin, rin, Math.PI, 0, 10);
  arc(hc + (rin + rout) / 2, HY, SH, SH * 0.9, Math.PI, Math.PI * 2, 5);
  arc(hc, HY, rout, rout, 0, Math.PI, 16);
  for (let i = 1; i <= 8; i++) pts.push({ x: -SH, y: HY + ((shaftTop - HY) * i) / 8 });
  arc(0, Y0, midR, dip, -Math.PI + aShaft, -Math.PI, 5);
  arc(-W + third / 2, Y0, third / 2, dip, 0, -Math.PI, 12);
  pts.pop(); // the last point is the first again
  // Fill the disc: the shape is most of the candy, as on the real thing.
  return pts.map((p) => ({ x: p.x * SCALE, y: p.y * SCALE + SHIFT }));
}

/** Index of the outline point nearest to p, and the distance. */
export function nearestOnOutline(outline: readonly Pt[], p: Pt): { index: number; dist: number } {
  let index = 0;
  let best = Infinity;
  for (let i = 0; i < outline.length; i++) {
    const d = (outline[i].x - p.x) ** 2 + (outline[i].y - p.y) ** 2;
    if (d < best) {
      best = d;
      index = i;
    }
  }
  return { index, dist: Math.sqrt(best) };
}

/**
 * Marks the outline scored around `index` (± `spread` points). Returns the
 * indices newly scored (for drawing just those).
 */
export function scoreAt(scored: Uint8Array, index: number, spread = 1): number[] {
  const n = scored.length;
  const fresh: number[] = [];
  for (let k = -spread; k <= spread; k++) {
    const i = (((index + k) % n) + n) % n;
    if (!scored[i]) {
      scored[i] = 1;
      fresh.push(i);
    }
  }
  return fresh;
}

export function scoredShare(scored: Uint8Array): number {
  let c = 0;
  for (let i = 0; i < scored.length; i++) c += scored[i];
  return scored.length ? c / scored.length : 0;
}

/** The next unscored index at or after `from` (wrapping); -1 when all are scored. */
export function nextUnscored(scored: Uint8Array, from: number): number {
  const n = scored.length;
  for (let k = 0; k < n; k++) {
    const i = (((from + k) % n) + n) % n;
    if (!scored[i]) return i;
  }
  return -1;
}

export interface Crack {
  /** Where the needle went in. */
  origin: Pt;
  /** Polylines from the origin outwards (two arms and a branch), each ending past the edge. */
  arms: Pt[][];
  /** The main direction, rad. */
  angle: number;
}

/** A jagged run from `from` heading `angle` until it leaves the disc (radius 1). */
function runCrack(from: Pt, angle: number, rand: () => number, maxSteps = 40): Pt[] {
  const pts: Pt[] = [{ ...from }];
  let a = angle;
  let p = { ...from };
  for (let i = 0; i < maxSteps; i++) {
    // Brittle sugar: short straight facets with sharp little turns, never a curve.
    a += (rand() - 0.5) * 0.9;
    // ...but always making for the edge.
    const out = Math.atan2(p.y, p.x);
    let d = out - a;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    if (Math.abs(d) > 1.2) a += d * 0.35;
    const step = 0.07 + rand() * 0.09;
    p = { x: p.x + Math.cos(a) * step, y: p.y + Math.sin(a) * step };
    pts.push({ ...p });
    if (Math.hypot(p.x, p.y) > 1.02) break;
  }
  return pts;
}

/** A crack through `origin` (inside the disc): two arms running opposite ways to the edge, one of them branching. */
export function makeCrack(origin: Pt, rand: () => number): Crack {
  const out = Math.hypot(origin.x, origin.y) > 0.08 ? Math.atan2(origin.y, origin.x) : rand() * Math.PI * 2;
  const angle = out + (rand() - 0.5) * 1.3;
  const a = runCrack(origin, angle, rand);
  const b = runCrack(origin, angle + Math.PI + (rand() - 0.5) * 0.7, rand);
  const arms = [a, b];
  const host = a.length >= 4 ? a : b;
  if (host.length >= 4) {
    const at = host[Math.max(1, Math.floor(host.length * (0.3 + rand() * 0.3)))];
    arms.push(runCrack(at, angle + (rand() < 0.5 ? -1 : 1) * (0.6 + rand() * 0.5), rand));
  }
  return { origin: { ...origin }, arms, angle };
}

export function polylineLength(pts: readonly Pt[]): number {
  let len = 0;
  for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  return len;
}

/** The first `length` of a polyline. */
export function polylineHead(pts: readonly Pt[], length: number): Pt[] {
  const out: Pt[] = [{ ...pts[0] }];
  let left = length;
  for (let i = 1; i < pts.length && left > 0; i++) {
    const seg = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    if (seg <= left) out.push({ ...pts[i] });
    else {
      const k = left / seg;
      out.push({ x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * k, y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * k });
    }
    left -= seg;
  }
  return out;
}

export interface Shard {
  /** Convex polygon, candy units. */
  poly: Pt[];
  /** Which way it parts (unit vector) and how it turns (rad at full break). */
  dx: number;
  dy: number;
  turn: number;
}

/** Clips a convex polygon to the side of the bisector of (a, b) nearer to a. */
function clipNearer(poly: Pt[], a: Pt, b: Pt): Pt[] {
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  const nx = b.x - a.x;
  const ny = b.y - a.y;
  const side = (p: Pt) => (p.x - mx) * nx + (p.y - my) * ny;
  const out: Pt[] = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i];
    const q = poly[(i + 1) % poly.length];
    const sp = side(p);
    const sq = side(q);
    if (sp <= 0) out.push(p);
    if (sp < 0 !== sq < 0 && sp !== sq) {
      const t = sp / (sp - sq);
      out.push({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });
    }
  }
  return out;
}

/**
 * The pieces the candy snaps into: one cell each side of every crack (so the
 * breaks run along the cracks, through the points the needle went in).
 */
export function shardsFor(cracks: readonly Crack[], rand: () => number): Shard[] {
  const seeds: Pt[] = [];
  for (const c of cracks) {
    const nx = -Math.sin(c.angle);
    const ny = Math.cos(c.angle);
    const off = 0.3 + rand() * 0.12;
    for (const s of [1, -1]) {
      const p = { x: c.origin.x + nx * off * s, y: c.origin.y + ny * off * s };
      const r = Math.hypot(p.x, p.y);
      seeds.push(r > 0.85 ? { x: (p.x / r) * 0.85, y: (p.y / r) * 0.85 } : p);
    }
  }
  if (seeds.length < 2) seeds.push({ x: -0.4, y: 0.1 }, { x: 0.4, y: -0.1 });
  const shards: Shard[] = [];
  seeds.forEach((s, i) => {
    let poly: Pt[] = [
      { x: -1.3, y: -1.3 },
      { x: 1.3, y: -1.3 },
      { x: 1.3, y: 1.3 },
      { x: -1.3, y: 1.3 },
    ];
    seeds.forEach((o, j) => {
      if (j !== i && poly.length >= 3 && Math.hypot(o.x - s.x, o.y - s.y) > 1e-3) poly = clipNearer(poly, s, o);
    });
    if (poly.length < 3) return;
    const r = Math.hypot(s.x, s.y) || 1;
    shards.push({ poly, dx: s.x / r, dy: s.y / r, turn: (rand() - 0.5) * 0.14 });
  });
  return shards;
}
