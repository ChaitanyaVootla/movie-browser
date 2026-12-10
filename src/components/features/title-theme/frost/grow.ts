/**
 * Fern frost as a growth simulation. Pure (no DOM): the runner steps it and
 * draws the segments it emits.
 *
 * Every branch is a tip that advances a few px at a time and lays a segment
 * behind it. As it passes each spacing interval it throws a side branch at
 * about 60 degrees, alternating sides, so a stem with its ribs and their ribs
 * reads as a fern. Tips ease in, slow near the end of their length and as they
 * crowd other ice (an occupancy grid), and stop; they never cross a blocked
 * zone (the meta row and buttons) or the frost's right limit. Melting marks the
 * outer part of each fern (by distance along the tree from its root), retreats
 * it tips first, then truncates those branches and lets them regrow along
 * slightly different lines.
 */

export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Inside `rect` (with a soft edge) the ice's alpha is multiplied by `k`. */
export interface Thin {
  rect: Rect;
  k: number;
}

export interface Field {
  /** Layer size, CSS px. */
  width: number;
  height: number;
  /** No ice right of this x (each fern stops a little short of it, by chance). */
  xMax: number;
  yMin: number;
  yMax: number;
  /** Ice never grows into these. */
  blocked: Rect[];
  thin: Thin[];
  /** Length scale (1 = a 540px desktop hero). */
  scale: number;
}

export interface StemSeed {
  x: number;
  y: number;
  /** Radians, 0 = right, positive = down. */
  ang: number;
  L: number;
}

export type StopReason = "budget" | "crowd" | "edge";

export interface Branch {
  id: number;
  parent: number;
  root: number;
  gen: number;
  maxGen: number;
  /** Where it started (a root that melts to nothing regrows from here). */
  ox: number;
  oy: number;
  oang: number;
  x: number;
  y: number;
  ang: number;
  curv: number;
  len: number;
  L: number;
  speed: number;
  w0: number;
  spacing: number;
  nextSpawn: number;
  side: number;
  depth0: number;
  step: number;
  xCap: number;
  pointer: boolean;
  active: boolean;
  stop: StopReason | null;
  age: number;
  pending: number;
  crowd: number;
  slow: number;
  dead: boolean;
}

export interface Seg {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  w: number;
  /** Alpha factor (thinning under the logo). */
  a: number;
  /** Distance along the tree from the root. */
  depth: number;
  /** Arc position along its branch (end of the segment). */
  s: number;
  b: number;
  root: number;
  pointer: boolean;
  /** Melt order while melting: -1 = stays, 0..1 = 1 goes first. */
  k: number;
}

export type Rng = () => number;

export function createRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DEG = Math.PI / 180;
const CELL = 3;
const TIP_W = 0.32;
/** Longest side branch per generation (before scale). */
const CHILD_CAP = [52, 18, 7];
const CHILD_RATIO = [0.5, 0.5, 0.45];

export const smoothstep = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function inside(r: Rect, x: number, y: number, soft: number): number {
  const dx = Math.max(r.left - x, 0, x - (r.left + r.width));
  const dy = Math.max(r.top - y, 0, y - (r.top + r.height));
  return 1 - smoothstep(0, soft, Math.hypot(dx, dy));
}

export interface StemOptions {
  pointer?: boolean;
  /** Seconds the stem should take (sets its speed); default from its length. */
  duration?: number;
  width?: number;
  spacing?: number;
  maxGen?: number;
}

export class FrostSim {
  readonly field: Field;
  segs: Seg[] = [];
  branches: Branch[] = [];
  pointerSegs = 0;
  melting = false;
  private grid: Int32Array;
  private cols: number;
  private rows: number;
  private rng: Rng;
  private nextRoot = 0;

  constructor(field: Field, rng: Rng) {
    this.field = field;
    this.rng = rng;
    this.cols = Math.ceil(field.width / CELL) + 1;
    this.rows = Math.ceil(field.height / CELL) + 1;
    this.grid = new Int32Array(this.cols * this.rows);
    this.markZones();
  }

  private markZones(): void {
    this.grid.fill(0);
    for (const r of this.field.blocked) {
      const c0 = Math.max(0, Math.floor(r.left / CELL));
      const c1 = Math.min(this.cols - 1, Math.floor((r.left + r.width) / CELL));
      const r0 = Math.max(0, Math.floor(r.top / CELL));
      const r1 = Math.min(this.rows - 1, Math.floor((r.top + r.height) / CELL));
      for (let y = r0; y <= r1; y++) for (let x = c0; x <= c1; x++) this.grid[y * this.cols + x] = -1;
    }
  }

  /** Owner of the cell at (x, y): -1 blocked or out of bounds, 0 free, else branch id + 1. */
  owner(x: number, y: number): number {
    const f = this.field;
    if (x < 0 || y < f.yMin || y >= f.yMax || x >= f.width) return -1;
    return this.grid[Math.floor(y / CELL) * this.cols + Math.floor(x / CELL)] ?? -1;
  }

  private mark(x: number, y: number, id: number): void {
    if (x < 0 || y < 0 || x >= this.field.width || y >= this.field.height) return;
    const i = Math.floor(y / CELL) * this.cols + Math.floor(x / CELL);
    if (this.grid[i] === 0) this.grid[i] = id + 1;
  }

  /** True when `owner` is free, the branch itself or one of its ancestors. */
  private kin(owner: number, b: Branch): boolean {
    if (owner === 0) return true;
    if (owner < 0) return false;
    // Frost the visitor makes grows over the frost already there (it only meets its own kind).
    if (b.pointer && !this.branches[owner - 1]?.pointer) return true;
    let id = b.id;
    for (let k = 0; k < 4 && id >= 0; k++) {
      if (owner === id + 1) return true;
      id = this.branches[id]?.parent ?? -1;
    }
    return false;
  }

  alphaAt(x: number, y: number): number {
    let a = 1;
    for (const t of this.field.thin) a *= 1 - (1 - t.k) * inside(t.rect, x, y, 14);
    return a;
  }

  /** Free to grow (or seed) at (x, y)? */
  free(x: number, y: number): boolean {
    return x < this.field.xMax && this.owner(x, y) !== -1;
  }

  active(): boolean {
    return this.branches.some((b) => b.active && !b.dead);
  }

  addStem(seed: StemSeed, opts: StemOptions = {}): Branch {
    const sc = this.field.scale;
    const root = this.nextRoot++;
    const duration = opts.duration ?? Math.max(1.2, seed.L / (140 * sc));
    const b: Branch = {
      id: this.branches.length,
      parent: -1,
      root,
      gen: 0,
      maxGen: opts.maxGen ?? 2,
      ox: seed.x,
      oy: seed.y,
      oang: seed.ang,
      x: seed.x,
      y: seed.y,
      ang: seed.ang,
      curv: (this.rng() - 0.5) * 0.0024,
      len: 0,
      L: seed.L,
      speed: (seed.L / duration) * 1.45,
      w0: opts.width ?? 2.3 * Math.min(1.15, Math.max(0.75, sc)),
      spacing: opts.spacing ?? 15 * sc,
      nextSpawn: 6 * sc + this.rng() * 4,
      side: this.rng() < 0.5 ? -1 : 1,
      depth0: 0,
      step: opts.pointer ? 1.5 : 2,
      xCap: this.field.xMax * (0.86 + this.rng() * 0.14),
      pointer: opts.pointer ?? false,
      active: true,
      stop: null,
      age: 0,
      pending: 0,
      crowd: 1,
      slow: 0,
      dead: false,
    };
    this.branches.push(b);
    return b;
  }

  /** A crystal from one point: a few irregular stems (not a symmetric star). */
  seedCrystal(x: number, y: number, radius: number, duration: number): void {
    if (!this.free(x, y)) return;
    const n = radius > 30 * this.field.scale ? 4 : 3;
    let ang = this.rng() * Math.PI * 2;
    for (let i = 0; i < n; i++) {
      this.addStem(
        { x, y, ang, L: radius * (0.72 + this.rng() * 0.33) },
        { pointer: true, duration, width: radius > 30 ? 1.6 : 1.2, spacing: Math.max(5, Math.min(11, radius * 0.24)) }
      );
      ang += ((Math.PI * 2) / n) * (0.7 + this.rng() * 0.6);
    }
  }

  /** A slow pointer's trail: a short spine along the path whose ribs spread sideways behind it. */
  trail(x0: number, y0: number, x1: number, y1: number): void {
    if (!this.free(x0, y0) || !this.free(x1, y1)) return;
    const L = Math.hypot(x1 - x0, y1 - y0);
    if (L < 3) return;
    this.addStem(
      { x: x0, y: y0, ang: Math.atan2(y1 - y0, x1 - x0), L: L * 1.6 },
      { pointer: true, duration: 0.5, width: 1.1, spacing: 7, maxGen: 2 }
    );
  }

  private width(b: Branch, s: number): number {
    return TIP_W + (b.w0 - TIP_W) * Math.pow(Math.max(0, 1 - s / Math.max(1, b.L)), 0.8);
  }

  private crowdTarget(b: Branch): number {
    const c = Math.cos(b.ang);
    const s = Math.sin(b.ang);
    let n = 0;
    for (const d of [4, 8, 12]) {
      for (const lat of [-3, 0, 3]) {
        const o = this.owner(b.x + c * d - s * lat, b.y + s * d + c * lat);
        if (!this.kin(o, b)) n++;
      }
    }
    return Math.min(1, Math.max(0.06, 1 - n / 6));
  }

  private spawn(b: Branch): void {
    const sc = this.field.scale;
    const rem = b.L - b.len;
    const g = b.gen;
    const Lc = Math.min((CHILD_CAP[g] ?? 6) * sc * (b.pointer ? 0.5 : 1), rem * (CHILD_RATIO[g] ?? 0.45)) * (0.6 + this.rng() * 0.8);
    const side = b.side;
    b.side = -b.side;
    // Real frost is irregular: now and then a rib is missing.
    if (Lc < 3 || this.rng() < 0.12) return;
    const w = this.width(b, b.len);
    const ang = b.ang + side * (60 + (this.rng() - 0.5) * 22) * DEG;
    this.branches.push({
      id: this.branches.length,
      parent: b.id,
      root: b.root,
      gen: g + 1,
      maxGen: b.maxGen,
      ox: b.x,
      oy: b.y,
      oang: ang,
      x: b.x,
      y: b.y,
      ang,
      curv: (this.rng() - 0.5) * 0.006,
      len: 0,
      L: Lc,
      speed: b.speed * 0.5,
      w0: Math.max(TIP_W + 0.2, w * 0.55),
      spacing: Math.max(4, b.spacing * 0.5),
      nextSpawn: 2.5 + this.rng() * 2,
      side: this.rng() < 0.5 ? -1 : 1,
      depth0: b.depth0 + b.len,
      step: b.step,
      xCap: b.xCap,
      pointer: b.pointer,
      active: true,
      stop: null,
      age: 0,
      pending: 0,
      crowd: 1,
      slow: 0,
      dead: false,
    });
  }

  private halt(b: Branch, why: StopReason): void {
    b.active = false;
    b.stop = why;
  }

  private emit(b: Branch): void {
    b.ang += b.curv * b.step + (this.rng() - 0.5) * 0.03;
    const c = Math.cos(b.ang);
    const s = Math.sin(b.ang);
    const nx = b.x + c * b.step;
    const ny = b.y + s * b.step;
    if (nx >= b.xCap) return this.halt(b, "edge");
    if (b.len > 4) {
      const o = this.owner(nx + c * 1.5, ny + s * 1.5);
      if (o === -1) return this.halt(b, "edge");
      if (!this.kin(o, b)) return this.halt(b, "crowd");
    } else if (this.owner(nx, ny) === -1) {
      return this.halt(b, "edge");
    }
    const mid = b.len + b.step / 2;
    this.segs.push({
      x0: b.x,
      y0: b.y,
      x1: nx,
      y1: ny,
      w: this.width(b, mid),
      a: this.alphaAt((b.x + nx) / 2, (b.y + ny) / 2),
      depth: b.depth0 + b.len + b.step,
      s: b.len + b.step,
      b: b.id,
      root: b.root,
      pointer: b.pointer,
      k: -1,
    });
    if (b.pointer) this.pointerSegs++;
    this.mark(nx, ny, b.id);
    this.mark((b.x + nx) / 2, (b.y + ny) / 2, b.id);
    b.x = nx;
    b.y = ny;
    b.len += b.step;
    while (b.gen < b.maxGen && b.len >= b.nextSpawn) {
      this.spawn(b);
      b.nextSpawn += b.spacing * 0.5 * (0.75 + this.rng() * 0.5);
    }
    if (b.len >= b.L) this.halt(b, "budget");
  }

  /** Advance every tip by `dt` seconds. Returns the index of the first new segment. */
  step(dt: number): number {
    const from = this.segs.length;
    const n = this.branches.length;
    for (let i = 0; i < n; i++) {
      const b = this.branches[i];
      if (!b || !b.active || b.dead) continue;
      b.age += dt;
      if (b.age < 0) continue; // a staggered start
      b.crowd += (this.crowdTarget(b) - b.crowd) * Math.min(1, dt * 8);
      const rem = b.L - b.len;
      const fIn = 0.2 + 0.8 * smoothstep(0, 0.35, b.age);
      const fEnd = Math.pow(Math.min(1, Math.max(0.1, rem / (0.3 * b.L))), 0.7);
      const fEdge = Math.cos(b.ang) > 0 ? Math.min(1, Math.max(0.12, (b.xCap - b.x) / 26)) : 1;
      const v = b.speed * fIn * fEnd * b.crowd * fEdge;
      if (v < 1.2 && b.age > 0.4) {
        b.slow += dt;
        if (b.slow > 0.5) {
          this.halt(b, "crowd");
          continue;
        }
      } else b.slow = 0;
      b.pending += v * dt;
      while (b.active && b.pending >= b.step) {
        b.pending -= b.step;
        this.emit(b);
      }
    }
    return from;
  }

  /** Run until every tip has stopped (for the still). */
  complete(maxSteps = 900): void {
    for (let i = 0; i < maxSteps && this.active(); i++) this.step(1 / 30);
  }

  /** Scrolling cools the hero: a few stopped tips creep a little further. */
  creep(count: number): number {
    const idle = this.branches.filter((b) => !b.dead && !b.pointer && !b.active && b.stop === "budget" && b.gen <= 1);
    let n = 0;
    for (let i = 0; i < count && idle.length; i++) {
      const j = Math.floor(this.rng() * idle.length);
      const b = idle.splice(j, 1)[0];
      if (!b) continue;
      b.L += (10 + this.rng() * 14) * this.field.scale;
      b.active = true;
      b.stop = null;
      b.age = 0.3;
      b.slow = 0;
      n++;
    }
    return n;
  }

  /** Marks the outer part of each fern (and all pointer frost) to melt. Returns how many segments melt. */
  beginMelt(thr: number): number {
    const max = new Map<number, number>();
    for (const s of this.segs) max.set(s.root, Math.max(max.get(s.root) ?? 0, s.depth));
    let n = 0;
    for (const s of this.segs) {
      const norm = s.depth / Math.max(1, max.get(s.root) ?? 1);
      s.k = s.pointer ? norm : norm > thr ? (norm - thr) / (1 - thr) : -1;
      if (s.k >= 0) n++;
    }
    this.melting = true;
    return n;
  }

  /** Removes what melted, truncates the branches it cut, and sets them growing again. */
  endMelt(): void {
    const kept = new Map<number, Seg>();
    const cut = new Set<number>();
    const segs: Seg[] = [];
    for (const s of this.segs) {
      if (s.k >= 0) {
        cut.add(s.b);
        continue;
      }
      segs.push(s);
      const prev = kept.get(s.b);
      if (!prev || s.s > prev.s) kept.set(s.b, s);
    }
    for (const b of this.branches) {
      if (b.dead || !cut.has(b.id)) continue;
      const last = kept.get(b.id);
      if (b.pointer || (!last && b.gen > 0)) {
        b.dead = true;
        continue;
      }
      // Regrow from the cut, along a slightly different line.
      b.len = last ? last.s : 0;
      b.x = last ? last.x1 : b.ox;
      b.y = last ? last.y1 : b.oy;
      const base = last ? Math.atan2(last.y1 - last.y0, last.x1 - last.x0) : b.oang;
      b.ang = base + (this.rng() - 0.5) * 9 * DEG;
      b.curv = (this.rng() - 0.5) * (b.gen ? 0.006 : 0.0026);
      b.L *= 0.92 + this.rng() * 0.16;
      b.nextSpawn = b.len + b.spacing * 0.5 * (0.4 + this.rng() * 0.6);
      b.active = b.len < b.L;
      b.stop = b.active ? null : "budget";
      b.age = 0;
      b.pending = 0;
      b.slow = 0;
      b.crowd = 1;
    }
    // A child whose parent died goes too (it would float).
    for (const b of this.branches) if (!b.dead && b.parent >= 0 && this.branches[b.parent]?.dead) b.dead = true;
    this.segs = segs.filter((s) => !this.branches[s.b]?.dead);
    this.compact();
    this.melting = false;
  }

  /** Drops dead branches, renumbers, and rebuilds the occupancy grid. */
  private compact(): void {
    const map = new Map<number, number>();
    const next: Branch[] = [];
    for (const b of this.branches) {
      if (b.dead) continue;
      map.set(b.id, next.length);
      next.push(b);
    }
    for (const b of next) {
      b.id = map.get(b.id) ?? -1;
      b.parent = b.parent >= 0 ? (map.get(b.parent) ?? -1) : -1;
    }
    this.branches = next;
    this.markZones();
    this.pointerSegs = 0;
    for (const s of this.segs) {
      s.b = map.get(s.b) ?? -1;
      s.k = -1;
      if (s.pointer) this.pointerSegs++;
      this.mark(s.x1, s.y1, s.b);
      this.mark((s.x0 + s.x1) / 2, (s.y0 + s.y1) / 2, s.b);
    }
  }
}
