/** Small, frame-rate independent motion helpers shared by props: springs, a pendulum and a rope. Pure. */

export interface Spring {
  x: number;
  v: number;
}

/** Steps a damped spring toward `target` (exact enough at any dt: sub-steps of at most 1/120 s). `hz` = natural frequency, `zeta` = damping (1 = no overshoot). */
export function stepSpring(s: Spring, target: number, dt: number, hz: number, zeta: number): Spring {
  const w = 2 * Math.PI * hz;
  let left = Math.min(Math.max(dt, 0), 0.25);
  while (left > 0) {
    const h = Math.min(left, 1 / 120);
    s.v += (w * w * (target - s.x) - 2 * zeta * w * s.v) * h;
    s.x += s.v * h;
    left -= h;
  }
  return s;
}

export const springAtRest = (s: Spring, target: number, eps = 0.001): boolean =>
  Math.abs(s.x - target) < eps && Math.abs(s.v) < eps * 10;

/** Steps a pendulum angle (radians, 0 = hanging down). `length` px, `gravity` px/s^2, `drag` 1/s, `push` = extra angular acceleration. */
export function stepPendulum(p: Spring, dt: number, length: number, gravity = 2600, drag = 0.6, push = 0): Spring {
  let left = Math.min(Math.max(dt, 0), 0.25);
  while (left > 0) {
    const h = Math.min(left, 1 / 120);
    p.v += (-(gravity / Math.max(1, length)) * Math.sin(p.x) - drag * p.v + push) * h;
    p.x += p.v * h;
    left -= h;
  }
  return p;
}

export interface RopeNode {
  x: number;
  y: number;
  px: number;
  py: number;
  /** A pinned node goes where you put it. */
  pin: boolean;
}

export function createRope(x0: number, y0: number, x1: number, y1: number, segments: number): RopeNode[] {
  return Array.from({ length: segments + 1 }, (_, i) => {
    const t = i / segments;
    const x = x0 + (x1 - x0) * t;
    const y = y0 + (y1 - y0) * t;
    return { x, y, px: x, py: y, pin: false };
  });
}

/**
 * Verlet rope: gravity + drag, then `iterations` passes that restore the segment
 * length. `floorY` keeps it on a surface; `bend` (0..1) resists folding.
 */
export function stepRope(
  rope: RopeNode[],
  dt: number,
  o: { segment: number; gravity?: number; drag?: number; iterations?: number; floorY?: number; bend?: number }
): void {
  const h = Math.min(Math.max(dt, 0), 1 / 30);
  const g = (o.gravity ?? 1800) * h * h;
  const keep = Math.exp(-(o.drag ?? 1.2) * h);
  for (const n of rope) {
    if (n.pin) {
      n.px = n.x;
      n.py = n.y;
      continue;
    }
    const vx = (n.x - n.px) * keep;
    const vy = (n.y - n.py) * keep;
    n.px = n.x;
    n.py = n.y;
    n.x += vx;
    n.y += vy + g;
  }
  const join = (a: RopeNode, b: RopeNode, len: number, k: number) => {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const d = Math.hypot(dx, dy) || 1e-6;
    const f = ((d - len) / d) * k;
    const wa = a.pin ? 0 : b.pin ? 1 : 0.5;
    const wb = b.pin ? 0 : a.pin ? 1 : 0.5;
    a.x += dx * f * wa;
    a.y += dy * f * wa;
    b.x -= dx * f * wb;
    b.y -= dy * f * wb;
  };
  for (let k = 0; k < (o.iterations ?? 12); k++) {
    for (let i = 1; i < rope.length; i++) join(rope[i - 1], rope[i], o.segment, 1);
    if (o.bend) for (let i = 2; i < rope.length; i++) join(rope[i - 2], rope[i], o.segment * 2, o.bend * 0.5);
    if (o.floorY !== undefined) for (const n of rope) if (!n.pin && n.y > o.floorY) n.y = o.floorY;
  }
}

/** Mean speed of the free nodes, px/s: below ~2 the rope can sleep. */
export function ropeSpeed(rope: RopeNode[], dt: number): number {
  const free = rope.filter((n) => !n.pin);
  if (!free.length || dt <= 0) return 0;
  return free.reduce((s, n) => s + Math.hypot(n.x - n.px, n.y - n.py), 0) / free.length / dt;
}
