/**
 * The bracelet: a closed loop of beads that leans back beside the title, seen from a little above and
 * to one side, so its ring shape shows. Pure; px, y down (z towards the viewer).
 */
import { type Point, type Rect } from "../kit";

export const COUNT = 14;
/** Leans back, turned, tipped: rad. */
const LEAN = 0.76;
const TURN = 0.44;
const TIP = -0.1;
/** How far the eye is, in ring radii. */
const EYE = 5;

export interface Bead extends Point {
  /** As seen: nearer ones are larger. */
  r: number;
  z: number;
  /** Direction of the cord through it on screen, and how much it points at the viewer (rad). */
  cord: number;
  dip: number;
  /** 0 = the farthest, 1 = the nearest. */
  near: number;
}
export interface Ring {
  /** The loop in its own plane, in bead radii, centre 0. */
  loop: readonly Point[];
  /** px per bead radius, and where the loop's middle is on screen. */
  unit: number;
  centre: Point;
  /** Rocking about its foot and leaning further: angle and speed. */
  rock: number;
  rockV: number;
  lean: number;
  leanV: number;
}
/** Beads that touch along a loop that is not quite round: a thing taken off a wrist, not a drawn circle. */
export function looseLoop(count = COUNT): Point[] {
  const STEPS = 720;
  const pts = Array.from({ length: STEPS + 1 }, (_, i) => {
    const a = (i / STEPS) * Math.PI * 2;
    const r = 1 + 0.05 * Math.cos(2 * a + 0.9) + 0.022 * Math.cos(3 * a - 0.6);
    return { x: Math.cos(a) * r, y: Math.sin(a) * r };
  });
  const run = [0];
  for (let i = 1; i <= STEPS; i++) run.push(run[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  // A chord is shorter than its arc: the loop is a little larger than count * 2 radii.
  const scale = (count * 2 * (Math.PI / count / Math.sin(Math.PI / count))) / run[STEPS];
  let k = 0;
  return Array.from({ length: count }, (_, i) => {
    const want = (i / count) * run[STEPS];
    while (run[k + 1] < want) k++;
    return { x: pts[k].x * scale, y: pts[k].y * scale };
  });
}

function seen(ring: Ring): Bead[] {
  const { loop, unit, centre } = ring;
  const span = loop.length / Math.PI;
  const [cl, sl, ct, st] = [Math.cos(LEAN + ring.lean), Math.sin(LEAN + ring.lean), Math.cos(TURN), Math.sin(TURN)];
  const [cr, sr] = [Math.cos(TIP + ring.rock), Math.sin(TIP + ring.rock)];
  const at = loop.map((p) => {
    const [y, z] = [p.y * cl, -p.y * sl];
    const x = p.x * ct + z * st;
    const depth = z * ct - p.x * st;
    // It rocks about its foot, not its middle.
    const foot = span * cl;
    return { x: x * cr - (y + foot) * sr, y: x * sr + (y + foot) * cr - foot, z: depth };
  });
  return at.map((p, i) => {
    const k = (EYE * span) / (EYE * span - p.z);
    const [a, b] = [at[(i + at.length - 1) % at.length], at[(i + 1) % at.length]];
    const [dx, dy, dz] = [b.x - a.x, b.y - a.y, b.z - a.z];
    return {
      x: centre.x + p.x * k * unit,
      y: centre.y - p.y * k * unit,
      r: k * unit,
      z: p.z,
      cord: Math.atan2(-dy, dx),
      dip: Math.asin(Math.max(-1, Math.min(1, dz / (Math.hypot(dx, dy, dz) || 1)))),
      near: Math.max(0, Math.min(1, (p.z / span + 0.85) / 1.7)),
    };
  });
}
export function boundsOf(beads: readonly Bead[]): Rect {
  const left = Math.min(...beads.map((b) => b.x - b.r));
  const top = Math.min(...beads.map((b) => b.y - b.r));
  return { left, top, width: Math.max(...beads.map((b) => b.x + b.r)) - left, height: Math.max(...beads.map((b) => b.y + b.r)) - top };
}
/** Width over height of the bracelet at rest. */
export const ASPECT = (() => {
  const b = boundsOf(seen({ loop: looseLoop(), unit: 1, centre: { x: 0, y: 0 }, rock: 0, rockV: 0, lean: 0, leanV: 0 }));
  return b.width / b.height;
})();

/** `height` tall, its left end at `left`, standing on `floor`. */
export function createRing(left: number, floor: number, height: number): Ring {
  const ring: Ring = { loop: looseLoop(), unit: 1, centre: { x: 0, y: 0 }, rock: 0, rockV: 0, lean: 0, leanV: 0 };
  ring.unit = height / boundsOf(seen(ring)).height;
  const b = boundsOf(seen(ring));
  ring.centre = { x: left - b.left, y: floor - b.top - b.height };
  return ring;
}
export const beadsOf = (ring: Ring): Bead[] => seen(ring);

/** One step; returns how lively it still is (rad/s). */
export function stepRing(ring: Ring, dt: number): number {
  ring.rockV += (-ring.rock * 95 - ring.rockV * 4.6) * dt;
  ring.leanV += (-ring.lean * 70 - ring.leanV * 5.2) * dt;
  ring.rock += ring.rockV * dt;
  ring.lean += ring.leanV * dt;
  return Math.max(Math.abs(ring.rockV), Math.abs(ring.leanV), Math.abs(ring.rock) * 8, Math.abs(ring.lean) * 8);
}
const LIMIT = 1.1;
export function nudge(ring: Ring, rock: number, lean: number): void {
  ring.rockV = Math.max(-LIMIT, Math.min(LIMIT, ring.rockV + rock));
  ring.leanV = Math.max(-LIMIT, Math.min(LIMIT, ring.leanV + lean));
}
export function nearest(beads: readonly Point[], x: number, y: number): { i: number; d: number } {
  let best = { i: 0, d: Infinity };
  beads.forEach((b, i) => {
    const d = Math.hypot(b.x - x, b.y - y);
    if (d < best.d) best = { i, d };
  });
  return best;
}
