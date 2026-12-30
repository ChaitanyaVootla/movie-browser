/** Cables that hang in front of the wall (pure): ropes one can catch on, pull and let go, and the strip the GPU draws. */
import { clamp, createRope, ropeSpeed, stepRope, type Point, type RopeNode } from "../kit";
import type { CablePlan } from "./layout";

const NODES = 15;
/** Strip corners a rope is drawn with, along its length. */
const STEPS = 52;

export interface Cable {
  plan: CablePlan;
  nodes: RopeNode[];
  segment: number;
  /** Its own length per segment; pulled, more of it comes out of the ceiling. */
  own: number;
  /** Caught by the hand at this node, or -1. */
  hook: number;
  asleep: boolean;
}

export function createCable(plan: CablePlan): Cable {
  const end = plan.to ?? { x: plan.from.x, y: plan.from.y + plan.length };
  const nodes = createRope(plan.from.x, plan.from.y, end.x, end.y, NODES);
  nodes[0].pin = true;
  if (plan.to) nodes[NODES].pin = true;
  const c: Cable = { plan, nodes, segment: plan.length / NODES, own: plan.length / NODES, hook: -1, asleep: false };
  // Hangs as it would after a long quiet time.
  if (plan.to) nodes.forEach((n, i) => (n.y = n.py = n.y + Math.sin((Math.PI * i) / NODES) * plan.length * 0.32));
  for (let i = 0; i < 260; i++) stepRope(nodes, 1 / 60, { segment: c.segment, gravity: 1500, drag: 4, iterations: 10, bend: plan.kind === 0 ? 0.25 : 0.08 });
  c.asleep = true;
  return c;
}

/** A push on everything within `reach` of a place. */
export function shove(c: Cable, x: number, y: number, vx: number, vy: number, reach: number, dt = 1 / 60): number {
  let most = 0;
  for (const n of c.nodes) {
    if (n.pin) continue;
    const k = Math.exp(-((n.x - x) ** 2 + (n.y - y) ** 2) / (reach * reach));
    if (k < 0.02) continue;
    n.px -= vx * k * dt;
    n.py -= vy * k * dt;
    most = Math.max(most, k);
  }
  if (most > 0.05) c.asleep = false;
  return most;
}

/** The nearest free node to the way from a to b, and how far. */
export function nearest(c: Cable, a: Point, b: Point): { node: number; far: number } {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const l2 = dx * dx + dy * dy || 1;
  let best = { node: -1, far: Infinity };
  c.nodes.forEach((n, i) => {
    if (n.pin) return;
    const t = clamp(((n.x - a.x) * dx + (n.y - a.y) * dy) / l2, 0, 1);
    const far = Math.hypot(n.x - a.x - dx * t, n.y - a.y - dy * t);
    if (far < best.far) best = { node: i, far };
  });
  return best;
}

export function hookOn(c: Cable, node: number): void {
  c.hook = node;
  c.nodes[node].pin = true;
  c.asleep = false;
}

/** Lets go; what was pulled swings back. */
export function letGo(c: Cable): void {
  if (c.hook < 0) return;
  c.nodes[c.hook].pin = false;
  c.hook = -1;
}

/** How much a cable gives before it slips out of the hand. */
const GIVES = 1.5;

/** Moves the caught node after the hand, the cable giving way; false when it slips off because it is at its end. */
export function pull(c: Cable, to: Point, dt: number): boolean {
  const n = c.nodes[c.hook];
  const need = (end: RopeNode, count: number) => Math.hypot(to.x - end.x, to.y - end.y) / Math.max(1, count);
  const most = Math.max(need(c.nodes[0], c.hook), c.plan.to ? need(c.nodes[NODES], NODES - c.hook) : 0);
  if (most > c.own * GIVES) return false;
  c.segment = Math.max(c.segment, most, c.own);
  const k = 1 - Math.exp(-dt * 22);
  n.x += (to.x - n.x) * k;
  n.y += (to.y - n.y) * k;
  return true;
}

/** One step. Returns whether it still swings. */
export function stepCable(c: Cable, dt: number): boolean {
  if (c.asleep || dt <= 0) return false;
  if (c.hook < 0) c.segment = c.own + (c.segment - c.own) * Math.exp(-dt / 0.3);
  stepRope(c.nodes, dt, { segment: c.segment, gravity: 1500, drag: c.hook >= 0 ? 5 : 1.25, iterations: 12, bend: c.plan.kind === 0 ? 0.25 : 0.08 });
  if (c.hook < 0 && ropeSpeed(c.nodes, dt) < 2.2) c.asleep = true;
  return !c.asleep;
}

/** Where water gathers: the lowest point. */
export function lowest(c: Cable): Point {
  let low = c.nodes[1];
  for (const n of c.nodes) if (n.y > low.y) low = n;
  return { x: low.x, y: low.y + c.plan.radius };
}

/** The cables as one strip (x, y, side, way; direction, radius, kind). Returns how many corners. */
export function writeCables(cables: readonly Cable[], out: Float32Array): number {
  let n = 0;
  const put = (x: number, y: number, s: number, way: number, dx: number, dy: number, r: number, kind: number) => {
    if ((n + 1) * 8 > out.length) return;
    out.set([x, y, s, way, dx, dy, r, kind], n * 8);
    n++;
  };
  for (const c of cables) {
    const p = c.nodes;
    const last = p.length - 1;
    let way = 0;
    let [ox, oy] = [p[0].x, p[0].y];
    for (let i = 0; i <= STEPS; i++) {
      const t = (i / STEPS) * last;
      const k = Math.min(last - 1, Math.floor(t));
      const u = t - k;
      const [a, b, d, e] = [p[Math.max(0, k - 1)], p[k], p[k + 1], p[Math.min(last, k + 2)]];
      const at = (q0: number, q1: number, q2: number, q3: number) => 0.5 * (2 * q1 + (q2 - q0) * u + (2 * q0 - 5 * q1 + 4 * q2 - q3) * u * u + (3 * q1 - q0 - 3 * q2 + q3) * u * u * u);
      const slope = (q0: number, q1: number, q2: number, q3: number) => 0.5 * (q2 - q0 + 2 * (2 * q0 - 5 * q1 + 4 * q2 - q3) * u + 3 * (3 * q1 - q0 - 3 * q2 + q3) * u * u);
      const [x, y] = [at(a.x, b.x, d.x, e.x), at(a.y, b.y, d.y, e.y)];
      let [dx, dy] = [slope(a.x, b.x, d.x, e.x), slope(a.y, b.y, d.y, e.y)];
      const l = Math.hypot(dx, dy) || 1;
      [dx, dy] = [dx / l, dy / l];
      way += Math.hypot(x - ox, y - oy);
      [ox, oy] = [x, y];
      const { radius: r, kind } = c.plan;
      if (i === 0) put(x, y, -1, way, dx, dy, r, kind);
      put(x, y, -1, way, dx, dy, r, kind);
      put(x, y, 1, way, dx, dy, r, kind);
      if (i === STEPS) put(x, y, 1, way, dx, dy, r, kind);
    }
  }
  return n;
}
