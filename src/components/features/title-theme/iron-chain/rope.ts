/**
 * Iron in motion. Everything is a rope of rigid pieces: the chain, a torn length of it, one link alone, the shackle.
 * Nodes are the points where two pieces touch (verlet, 3D); a piece also has a face that rolls about its length. Pure.
 */
import type { V } from "./view";

export interface Node extends V {
  px: number;
  py: number;
  pz: number;
  /** Goes where it is put. */
  pin: boolean;
  /** Pulled to this point with strength 0..1 per pass (0 = free). */
  ax: number;
  ay: number;
  az: number;
  hold: number;
  /** Lies on the ground. */
  down: boolean;
  /** Has been above the ground: only then the ground holds it (on phones the title hangs below the picture's field). */
  clear: boolean;
}
export interface Piece {
  shackle: boolean;
  length: number;
  /** Its face: the normal of the oval's plane. */
  nx: number;
  ny: number;
  nz: number;
  /** Roll about its length, rad/s. */
  roll: number;
  /** The weld: 0 shut, 1 torn open. */
  open: number;
  heat: number;
  snow: number;
  seed: number;
}
export interface Rope {
  nodes: Node[];
  pieces: Piece[];
  /** 0 = part of the title's chain; loose iron collides with the ground. */
  loose: boolean;
  /** Seconds with nothing moving. */
  still: number;
  /** Seconds until a knock is heard again. */
  rest?: number;
  /** Flies past the lens: no ground for it. */
  lens?: boolean;
  /** Sinks away at the end, 1 = all there. */
  shown: number;
}

export const node = (x: number, y: number, z: number): Node => ({ x, y, z, px: x, py: y, pz: z, pin: false, ax: x, ay: y, az: z, hold: 0, down: false, clear: false });
export const push = (n: Node, vx: number, vy: number, vz: number, h: number): void => {
  n.px -= vx * h;
  n.py -= vy * h;
  n.pz -= vz * h;
};

export interface World {
  gravity: number;
  /** Air drag, 1/s. */
  drag: number;
  passes: number;
  /** Height of the ground under a point (y), or null for none. */
  ground: ((x: number, z: number) => number) | null;
  /** Half a bar: how far a node stays off the ground. */
  bar: number;
  /** Nothing goes further back than this. */
  back: number;
  wind: (x: number, y: number) => number;
}

/** The fixed step everything is tuned for. */
export const STEP = 1 / 90;

/** One step of `STEP`. Returns the hardest knock on the ground, px/s. */
export function stepRope(rope: Rope, w: World): number {
  const { nodes, pieces } = rope;
  const h = STEP;
  const keep = Math.exp(-w.drag * h);
  let knock = 0;
  for (const n of nodes) {
    if (n.pin) {
      n.px = n.x;
      n.py = n.y;
      n.pz = n.z;
      continue;
    }
    const vx = (n.x - n.px) * keep;
    const vy = (n.y - n.py) * keep;
    const vz = (n.z - n.pz) * keep;
    n.px = n.x;
    n.py = n.y;
    n.pz = n.z;
    n.x += vx + (n.hold ? 0 : w.wind(n.x, n.y) * h * h);
    n.y += vy + w.gravity * h * h;
    n.z += vz;
  }
  // A short piece is stiff after a few passes; only the bound chain needs them all.
  const passes = Math.min(w.passes, 4 + 2 * pieces.length);
  for (let k = 0; k < passes; k++) {
    for (let i = 0; i < pieces.length; i++) {
      const a = nodes[i];
      const b = nodes[i + 1];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dz = b.z - a.z;
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
      const f = (d - pieces[i].length) / d;
      const wa = a.pin ? 0 : b.pin ? 1 : 0.5;
      const wb = b.pin ? 0 : a.pin ? 1 : 0.5;
      a.x += dx * f * wa;
      a.y += dy * f * wa;
      a.z += dz * f * wa;
      b.x -= dx * f * wb;
      b.y -= dy * f * wb;
      b.z -= dz * f * wb;
    }
    for (const n of nodes) {
      if (n.pin || !n.hold) continue;
      n.x += (n.ax - n.x) * n.hold;
      n.y += (n.ay - n.y) * n.hold;
      n.z += (n.az - n.z) * n.hold;
    }
  }
  if (rope.loose && w.ground && !rope.lens) {
    for (const n of nodes) {
      n.down = false;
      if (n.pin) continue;
      if (n.z < w.back) {
        n.z = w.back;
        n.pz = n.z + (n.z - n.pz) * -0.2;
      }
      const floor = w.ground(n.x, n.z) - w.bar;
      if (n.y < floor) n.clear = true;
      if (n.y < floor || !n.clear) continue;
      const fall = (n.y - n.py) / h;
      knock = Math.max(knock, fall);
      const vx = n.x - n.px;
      const vz = n.z - n.pz;
      n.y = floor;
      // Heavy iron in grass: one low bounce, then it bites.
      n.py = n.y + (fall > 90 ? (fall * h) * 0.34 : 0);
      const grip = fall > 90 ? 0.72 : 0.55;
      n.px = n.x - vx * grip;
      n.pz = n.z - vz * grip;
      n.down = true;
    }
  }
  return knock;
}

/** Rolls every face about its piece: towards `face(i)` with a springy hand, or free. */
export function rollPieces(rope: Rope, dt: number, face: (i: number, tx: number, ty: number, tz: number) => { x: number; y: number; z: number; k: number; c: number } | null): void {
  const { nodes, pieces } = rope;
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i];
    const a = nodes[i];
    const b = nodes[i + 1];
    let tx = b.x - a.x;
    let ty = b.y - a.y;
    let tz = b.z - a.z;
    const l = Math.sqrt(tx * tx + ty * ty + tz * tz) || 1;
    tx /= l;
    ty /= l;
    tz /= l;
    const along = p.nx * tx + p.ny * ty + p.nz * tz;
    let nx = p.nx - tx * along;
    let ny = p.ny - ty * along;
    let nz = p.nz - tz * along;
    let m = Math.sqrt(nx * nx + ny * ny + nz * nz);
    if (m < 0.05) {
      // It turned end over end through its own face: any side will do.
      [nx, ny, nz] = Math.abs(ty) < 0.9 ? [-ty * tx, 1 - ty * ty, -ty * tz] : [1 - tx * tx, -tx * ty, -tx * tz];
      m = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
    }
    nx /= m;
    ny /= m;
    nz /= m;
    const ux = ty * nz - tz * ny;
    const uy = tz * nx - tx * nz;
    const uz = tx * ny - ty * nx;
    const want = face(i, tx, ty, tz);
    if (want) {
      const c = nx * want.x + ny * want.y + nz * want.z;
      const s = ux * want.x + uy * want.y + uz * want.z;
      // A link looks the same from both sides.
      const off = Math.hypot(c, s) < 0.08 ? 0 : Math.atan2(c < 0 ? -s : s, Math.abs(c));
      p.roll += (want.k * off - want.c * p.roll) * Math.min(dt, 1 / 30);
    } else p.roll *= Math.exp(-0.5 * dt);
    const turn = p.roll * dt;
    const c = Math.cos(turn);
    const s = Math.sin(turn);
    p.nx = nx * c + ux * s;
    p.ny = ny * c + uy * s;
    p.nz = nz * c + uz * s;
  }
}

/** The faces of the bound chain: each link a quarter turn from the last; the shackle lies over the stroke it clasps. */
export function face(i: number, tx: number, ty: number, tz: number): { x: number; y: number; z: number; k: number; c: number } {
  const a = i === 0 ? 0.72 : 0.62 + (i % 2) * (Math.PI / 2);
  // Across the chain: towards us, and downwards.
  const along = tz;
  let [zx, zy, zz] = [-tx * along, -ty * along, 1 - tz * along];
  const m = Math.hypot(zx, zy, zz) || 1;
  zx /= m;
  zy /= m;
  zz /= m;
  const [dx, dy, dz] = [zy * tz - zz * ty, zz * tx - zx * tz, zx * ty - zy * tx];
  const s = Math.sin(a) * (dy < 0 ? -1 : 1);
  const c = Math.cos(a);
  return { x: zx * c + dx * s, y: zy * c + dy * s, z: zz * c + dz * s, k: 900, c: 34 };
}

/** Fastest free node, px/s. */
export function speedOf(rope: Rope): number {
  let v = 0;
  for (const n of rope.nodes) if (!n.pin) v = Math.max(v, Math.abs(n.x - n.px) + Math.abs(n.y - n.py) + Math.abs(n.z - n.pz));
  return v / STEP;
}

/** Cuts pieces from..to (inclusive) out as a rope of their own; nodes are copied, so both sides keep their speed. */
export function cutOut(rope: Rope, from: number, to: number): Rope {
  return {
    nodes: rope.nodes.slice(from, to + 2).map((n) => ({ ...n, pin: false, hold: 0 })),
    pieces: rope.pieces.slice(from, to + 1).map((p) => ({ ...p })),
    loose: true,
    still: 0,
    shown: 1,
  };
}

/** The node nearest to a point on screen, within `reach` px: over every rope, the nearest to the eye wins ties. */
export function nearestNode(ropes: readonly Rope[], see: (n: Node) => { x: number; y: number }, x: number, y: number, reach: number): { rope: Rope; index: number; distance: number } | null {
  let best: { rope: Rope; index: number; distance: number } | null = null;
  for (const rope of ropes)
    for (let i = 0; i < rope.nodes.length - 1; i++) {
      // Distance to the piece, not only to its ends.
      const a = see(rope.nodes[i]);
      const b = see(rope.nodes[i + 1]);
      const [dx, dy] = [b.x - a.x, b.y - a.y];
      const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1)));
      const distance = Math.hypot(x - a.x - dx * t, y - a.y - dy * t);
      if (distance < reach && (!best || distance < best.distance)) best = { rope, index: t < 0.5 ? i : i + 1, distance };
    }
  return best;
}
