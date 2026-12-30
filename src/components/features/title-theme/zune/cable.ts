/** The cloth cable in zero gravity: a rope that keeps a lazy curl, forks, and ends in two buds. Layer px. */
import { stepRope, type RopeNode } from "../kit";

export interface Cable {
  main: RopeNode[];
  forks: [RopeNode[], RopeNode[]];
  /** Rest curve per node, in body heights from the plug (same order as the nodes). */
  home: { main: Spot[]; forks: [Spot[], Spot[]] };
  /** Segment length in body heights. */
  segment: number;
}
interface Spot {
  x: number;
  y: number;
}
const MAIN: Spot[] = [[0, 0], [0.015, -0.13], [0.17, -0.27], [0.4, -0.22], [0.55, -0.02], [0.53, 0.2], [0.44, 0.38], [0.5, 0.56], [0.64, 0.64]].map(([x, y]) => ({ x, y }));
const FORKS: [Spot[], Spot[]] = [
  [[0.64, 0.64], [0.75, 0.62], [0.82, 0.52], [0.79, 0.4]].map(([x, y]) => ({ x, y })),
  [[0.64, 0.64], [0.7, 0.74], [0.68, 0.86], [0.78, 0.94]].map(([x, y]) => ({ x, y })),
];

/** How far right of the plug the buds reach, body heights. */
export const REACH = 0.92;

/** Even points on a smooth curve through `pts`, `step` apart. */
export function resample(pts: Spot[], step: number): Spot[] {
  const dense: Spot[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b, c, d] = [pts[Math.max(0, i - 1)], pts[i], pts[i + 1], pts[Math.min(pts.length - 1, i + 2)]];
    for (let k = 0; k < 24; k++) {
      const t = k / 24;
      const f = (p: number, q: number, r: number, s: number) => 0.5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - s) * t * t + (3 * q - p - 3 * r + s) * t ** 3);
      dense.push({ x: f(a.x, b.x, c.x, d.x), y: f(a.y, b.y, c.y, d.y) });
    }
  }
  dense.push(pts[pts.length - 1]);
  const out = [dense[0]];
  let left = step;
  for (let i = 1; i < dense.length; i++) {
    let from = dense[i - 1];
    let len = Math.hypot(dense[i].x - from.x, dense[i].y - from.y);
    while (len >= left) {
      const t = left / len;
      from = { x: from.x + (dense[i].x - from.x) * t, y: from.y + (dense[i].y - from.y) * t };
      out.push(from);
      len -= left;
      left = step;
    }
    left -= len;
  }
  return out;
}

const toNodes = (spots: Spot[], x: number, y: number, h: number): RopeNode[] =>
  spots.map((s) => ({ x: x + s.x * h, y: y + s.y * h, px: x + s.x * h, py: y + s.y * h, pin: false }));

/** The cable at rest with its plug at (x, y); `h` = body height, px. `room` = px to its right: the curl is drawn in to fit (phones). */
export function createCable(x: number, y: number, h: number, room = Infinity): Cable {
  const segment = 0.052;
  const fit = Math.max(0.45, Math.min(1, room / (REACH * h)));
  const lay = (pts: Spot[]) => resample(pts.map((p) => ({ x: p.x * fit, y: p.y })), segment);
  const home: Cable["home"] = { main: lay(MAIN), forks: [lay(FORKS[0]), lay(FORKS[1])] };
  const last = home.main[home.main.length - 1];
  for (const f of home.forks) f[0] = last;
  return { main: toNodes(home.main, x, y, h), forks: [toNodes(home.forks[0], x, y, h), toNodes(home.forks[1], x, y, h)], home, segment };
}

/** One step: the plug is carried to (x, y) and turned by `roll`; the rest trails and slowly finds its curl again. Returns the fastest node, px/s. */
export function stepCable(c: Cable, dt: number, x: number, y: number, h: number, roll: number): number {
  const [cos, sin] = [Math.cos(roll * 0.6), Math.sin(roll * 0.6)];
  const ease = 1 - Math.exp(-dt * 2.2);
  const pull = (nodes: RopeNode[], spots: Spot[]) => {
    for (let i = 1; i < nodes.length; i++) {
      const s = spots[i];
      nodes[i].x += (x + (s.x * cos - s.y * sin) * h - nodes[i].x) * ease;
      nodes[i].y += (y + (s.x * sin + s.y * cos) * h - nodes[i].y) * ease;
    }
  };
  const all = [...c.main, ...c.forks[0], ...c.forks[1]];
  const before = all.map((n) => ({ x: n.x, y: n.y })); // net travel: at rest the curl and the length still push against each other
  const first = c.main[0];
  Object.assign(first, { x, y, pin: true });
  const o = { segment: c.segment * h, gravity: 0, drag: 1.7, iterations: 8, bend: 0.35 };
  pull(c.main, c.home.main);
  stepRope(c.main, dt, o);
  const end = c.main[c.main.length - 1];
  c.forks.forEach((f, i) => {
    Object.assign(f[0], { x: end.x, y: end.y, pin: true });
    pull(f, c.home.forks[i]);
    stepRope(f, dt, o);
  });
  if (dt <= 0) return 0;
  let fastest = 0;
  all.forEach((n, i) => {
    if (!n.pin) fastest = Math.max(fastest, Math.hypot(n.x - before[i].x, n.y - before[i].y) / dt);
  });
  return fastest;
}

/** A shove on a node (verlet: move its past). */
export function shove(n: RopeNode, vx: number, vy: number, dt = 1 / 60): void {
  n.px -= vx * dt;
  n.py -= vy * dt;
}
