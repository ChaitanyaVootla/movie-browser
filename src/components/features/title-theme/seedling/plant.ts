/**
 * The seedling as a small pure model: a stem that leans toward the light and
 * leaves that turn their faces to it, on soft springs (a second or so to
 * follow, a little overshoot at the tip), a breath of wind now and then, and
 * growth: a new leaf unrolls at the tip and the stem lengthens under it.
 *
 * Units: lengths in stem units (1 = the first stem's length); angles in rad,
 * 0 = straight up, + = leaning right.
 */

export const MAX_LEAVES = 9;
export const START_LEAVES = 3;
/** ms for a new leaf to unroll. */
export const GROW_MS = 1300;

export interface Leaf {
  /** Where on the stem it sits, as a share of the stem's length when it was the tip leaf. */
  at: number;
  /** -1 = left, 1 = right, 0 = the tip leaf. */
  side: -1 | 0 | 1;
  /** Its length, stem units. */
  size: number;
  /** 0..1 unrolled. */
  grown: number;
  /** Its swing about its resting angle (rad) and that swing's speed. */
  swing: number;
  vel: number;
  /** A personal phase, so they do not move as one. */
  phase: number;
}

export interface Plant {
  leaves: Leaf[];
  /** Stem length now, and where it is growing to. */
  length: number;
  lengthGoal: number;
  /** Lean of the tip, rad, and its speed. */
  lean: number;
  leanVel: number;
  /** Where the light is, as the plant sees it: the lean it asks for, and how high it is (0..1). */
  lightLean: number;
  lightHigh: number;
  /** A gust in progress: strength (rad/s²) and ms left. */
  gust: number;
  gustLeft: number;
}

function leaf(at: number, side: -1 | 0 | 1, size: number, grown: number, i: number): Leaf {
  return { at, side, size, grown, swing: 0, vel: 0, phase: i * 2.4 };
}

export function createPlant(leaves = START_LEAVES): Plant {
  const p: Plant = {
    leaves: [leaf(0.5, -1, 0.56, 1, 0), leaf(0.74, 1, 0.5, 1, 1), leaf(1, 0, 0.44, 1, 2)],
    length: 1,
    lengthGoal: 1,
    lean: 0.06,
    leanVel: 0,
    lightLean: 0.06,
    lightHigh: 0.7,
    gust: 0,
    gustLeft: 0,
  };
  for (let i = START_LEAVES; i < leaves; i++) {
    addLeaf(p, 1);
    p.length = p.lengthGoal;
  }
  return p;
}

/** The stem's length with n leaves (it grows a little with each). */
export function stemLength(leaves: number, maxLength: number): number {
  return Math.min(maxLength, 1 + (leaves - START_LEAVES) * 0.1);
}

/**
 * One more leaf at the tip (the old tip leaf becomes a side leaf where it
 * is). Returns false at the maximum: the plant only shivers. `grown` = 1 adds
 * it fully open (a restored state).
 */
export function addLeaf(p: Plant, grown = 0, maxLength = 1.6): boolean {
  if (p.leaves.length >= MAX_LEAVES) {
    p.leanVel += 1.6 * (p.lean >= 0 ? -1 : 1);
    for (const l of p.leaves) l.vel += 2.4 * Math.sin(l.phase * 3.1);
    return false;
  }
  const n = p.leaves.length;
  const old = p.leaves[n - 1];
  // The old tip leaf settles to the side opposite the leaf under it.
  const under = p.leaves[n - 2];
  old.side = under && under.side === 1 ? -1 : 1;
  const before = p.lengthGoal;
  p.lengthGoal = stemLength(n + 1, maxLength);
  // Leaves keep their absolute place on the stem as it grows past them.
  const k = before / p.lengthGoal;
  for (const l of p.leaves) l.at *= k;
  p.leaves.push(leaf(1, 0, 0.4 + 0.01 * n, grown, n));
  return true;
}

/** Tells the plant where the light is: (dx, dy) from the plant's foot, stem units (dy + = down). */
export function setLight(p: Plant, dx: number, dy: number): void {
  // Light low and to the side pulls it over; light overhead leaves it nearly upright.
  const reach = Math.max(-1, Math.min(1, dx / 4.5));
  const high = Math.max(0, Math.min(1, -dy / 4));
  p.lightLean = reach * (0.62 - 0.2 * high);
  p.lightHigh = 0.35 + 0.65 * high;
}

/** No pointer: the dusk sky, up and a little to the picture's side. */
export function restLight(p: Plant): void {
  p.lightLean = 0.07;
  p.lightHigh = 0.7;
}

/** A breath of wind (strength + = to the right). */
export function gust(p: Plant, strength: number, ms = 900): void {
  p.gust = strength;
  p.gustLeft = ms;
}

/** Scrolling bows it: a push proportional to the scroll, capped. */
export function scrollPush(p: Plant, deltaY: number): void {
  p.leanVel += Math.max(-1.1, Math.min(1.1, deltaY * 0.012));
  for (const l of p.leaves) l.vel += Math.max(-1.5, Math.min(1.5, deltaY * 0.02)) * (0.6 + 0.4 * Math.sin(l.phase));
}

/** Advances by dt seconds. Returns true while anything is still moving. */
export function stepPlant(p: Plant, dt: number): boolean {
  let moving = false;
  // The stem: slow and soft (about a second to follow), a little overshoot.
  const W = 2.6;
  const Z = 0.62;
  let force = W * W * (p.lightLean - p.lean) - 2 * Z * W * p.leanVel;
  if (p.gustLeft > 0) {
    const k = Math.sin(Math.PI * Math.min(1, p.gustLeft / 900));
    force += p.gust * k;
    p.gustLeft -= dt * 1000;
    moving = true;
  }
  p.leanVel += force * dt;
  p.lean += p.leanVel * dt;
  if (Math.abs(p.leanVel) > 0.004 || Math.abs(p.lightLean - p.lean) > 0.002) moving = true;
  // Growth.
  if (Math.abs(p.lengthGoal - p.length) > 0.0005) {
    p.length += (p.lengthGoal - p.length) * (1 - Math.exp(-dt * 2.6));
    moving = true;
  } else p.length = p.lengthGoal;
  for (const l of p.leaves) {
    if (l.grown < 1) {
      l.grown = Math.min(1, l.grown + (dt * 1000) / GROW_MS);
      moving = true;
    }
    // Each leaf hangs on its own lighter, livelier spring and is dragged by the stem's motion.
    const w = 5.2;
    const z = 0.38;
    l.vel += (-w * w * l.swing - 2 * z * w * l.vel - p.leanVel * 2.2 * (0.7 + 0.3 * Math.sin(l.phase))) * dt;
    l.swing += l.vel * dt;
    if (Math.abs(l.vel) > 0.01 || Math.abs(l.swing) > 0.004) moving = true;
  }
  return moving;
}

export interface StemPoint {
  x: number;
  y: number;
  /** The stem's direction here, rad from straight up. */
  angle: number;
}

/**
 * The stem as points from the foot (0, 0) to the tip, y up negative, in stem
 * units. It bends more toward the tip (the base is stiff).
 */
export function stemPoints(p: Plant, n = 14): StemPoint[] {
  const pts: StemPoint[] = [{ x: 0, y: 0, angle: 0 }];
  let x = 0;
  let y = 0;
  const step = p.length / n;
  for (let i = 1; i <= n; i++) {
    const t = (i - 0.5) / n;
    const a = p.lean * Math.pow(t, 1.5) * 1.6;
    x += Math.sin(a) * step;
    y -= Math.cos(a) * step;
    pts.push({ x, y, angle: p.lean * Math.pow(i / n, 1.5) * 1.6 });
  }
  return pts;
}

/** A point on the stem at share t (0..1) of its length. */
export function stemAt(pts: readonly StemPoint[], t: number): StemPoint {
  const f = Math.max(0, Math.min(1, t)) * (pts.length - 1);
  const i = Math.min(pts.length - 2, Math.floor(f));
  const k = f - i;
  const a = pts[i];
  const b = pts[i + 1];
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, angle: a.angle + (b.angle - a.angle) * k };
}

export interface LeafPose {
  x: number;
  y: number;
  /** Direction the leaf points, rad from straight up (+ = right). */
  angle: number;
  /** Length, stem units (already scaled by growth). */
  length: number;
  /** 0..1: how much of its face we see (it turns its face to the light). */
  face: number;
  /** 0..1 unrolled. */
  grown: number;
  side: -1 | 0 | 1;
}

/** Where each leaf is and how it is turned. */
export function leafPoses(p: Plant, pts: readonly StemPoint[]): LeafPose[] {
  return p.leaves.map((l) => {
    // `at` is a share of the full-grown stem; while the stem is still growing the leaf rides its tip.
    const s = stemAt(pts, l.side === 0 ? 1 : Math.min(1, (l.at * p.lengthGoal) / Math.max(0.01, p.length)));
    const g = l.grown * l.grown * (3 - 2 * l.grown);
    // Resting angle: side leaves stand out from the stem and lift toward a high light;
    // every leaf then turns part of the way toward where the light is.
    const open = l.side === 0 ? 0 : l.side * (1.25 - 0.45 * p.lightHigh);
    const toLight = p.lightLean * 1.5;
    const rest = s.angle + open + (toLight - (s.angle + open)) * (l.side === 0 ? 0.5 : 0.24);
    // Unrolling: it starts folded up along the stem and swings out to its place.
    const angle = s.angle + (rest - s.angle) * g + l.swing;
    // A leaf pointing at the light shows it its edge; one across the light shows its face.
    const across = Math.abs(Math.sin(angle - toLight));
    return { x: s.x, y: s.y, angle, length: l.size * (0.25 + 0.75 * g), face: (0.5 + 0.5 * across) * (0.3 + 0.7 * g), grown: l.grown, side: l.side };
  });
}
