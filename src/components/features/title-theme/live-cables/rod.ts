/**
 * How a thick cable moves: a chain with mass, held at the top, that wants to keep the curve it was
 * coiled in. Bending costs force (a rope has none), so it swings slowly, kicks and comes to rest in
 * its own shape. The shape it is given IS its rest under gravity: the bends it "remembers" are worked
 * out from that. Movement towards the viewer and round its own axis are two plain springs on top.
 */
import type { Point } from "../kit";

export const NODES = 14;
const STEP = 1 / 480;
const GRAVITY = 1050;
/** Bending stiffness over (mass x segment length squared), 1/s^2; explicit steps stay stable below 57600. */
const STIFF = 26000;
const AIR = 1.15;
const INNER = 34;

export interface Rod {
  n: number;
  /** Node positions and velocities, x and y in turn (px, px/s). */
  p: Float64Array;
  v: Float64Array;
  /** Distance between two nodes. */
  seg: number;
  /** The bends it remembers. */
  rest: Float64Array;
  /** Where it hangs, the way it comes in, and how much more of it was pulled out (px). */
  top: Point;
  way: Point;
  fed: number;
  /** The end's way towards the viewer (px) and its turn (rad), with their speeds. */
  z: number;
  vz: number;
  turn: number;
  vturn: number;
  /** The node in the visitor's hand and where the hand is. */
  held: { node: number; x: number; y: number } | null;
  /** For how long nothing of it has moved (s): a swing stops for a moment at its far end too. */
  calm: number;
  /** Its fastest part (px/s). */
  pace: number;
}

const bend = (p: Float64Array, i: number): number => {
  const [ax, ay, bx, by] = [p[i * 2] - p[i * 2 - 2], p[i * 2 + 1] - p[i * 2 - 1], p[i * 2 + 2] - p[i * 2], p[i * 2 + 3] - p[i * 2 + 1]];
  return Math.atan2(ax * by - ay * bx, ax * bx + ay * by);
};

/** Points at even distances along a cubic curve. */
export function alongCurve([a, b, c, d]: readonly [Point, Point, Point, Point], n: number): { p: Float64Array; seg: number } {
  const fine: Point[] = [];
  for (let i = 0; i <= 240; i++) {
    const t = i / 240;
    const u = 1 - t;
    const [k0, k1, k2, k3] = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
    fine.push({ x: a.x * k0 + b.x * k1 + c.x * k2 + d.x * k3, y: a.y * k0 + b.y * k1 + c.y * k2 + d.y * k3 });
  }
  const run = [0];
  for (let i = 1; i < fine.length; i++) run.push(run[i - 1] + Math.hypot(fine[i].x - fine[i - 1].x, fine[i].y - fine[i - 1].y));
  const seg = run[run.length - 1] / (n - 1);
  const p = new Float64Array(n * 2);
  let k = 0;
  for (let i = 0; i < n; i++) {
    while (k < run.length - 2 && run[k + 1] < i * seg) k++;
    const f = Math.min(1, (i * seg - run[k]) / Math.max(1e-6, run[k + 1] - run[k]));
    p[i * 2] = fine[k].x + (fine[k + 1].x - fine[k].x) * f;
    p[i * 2 + 1] = fine[k].y + (fine[k + 1].y - fine[k].y) * f;
  }
  return { p, seg };
}

export function newRod(curve: readonly [Point, Point, Point, Point]): Rod {
  const { p, seg } = alongCurve(curve, NODES);
  // Equal steps along the curve are a little shorter in a straight line.
  let mean = 0;
  for (let i = 1; i < NODES; i++) mean += Math.hypot(p[i * 2] - p[i * 2 - 2], p[i * 2 + 1] - p[i * 2 - 1]) / (NODES - 1);
  const k = STIFF * seg * seg;
  const rest = new Float64Array(NODES);
  for (let i = 1; i < NODES - 1; i++) {
    let moment = 0;
    for (let j = i + 1; j < NODES; j++) moment += (p[j * 2] - p[i * 2]) * GRAVITY;
    rest[i] = bend(p, i) - moment / k;
  }
  const way = { x: (p[2] - p[0]) / seg, y: (p[3] - p[1]) / seg };
  return { n: NODES, p, v: new Float64Array(NODES * 2), seg: mean, rest, top: { x: p[0], y: p[1] }, way, fed: 0, z: 0, vz: 0, turn: 0, vturn: 0, held: null, calm: 0, pace: 0 };
}

/** How far the visitor can pull more cable out of whatever it hangs from (px). */
export const MAX_FED = 280;

const force = new Float64Array(NODES * 2);

function substep(r: Rod): void {
  const { p, v, n, seg, rest } = r;
  // The last small swings die sooner: rubber against rubber.
  const air = AIR + 1.6 * Math.exp(-r.pace / 30);
  const k = STIFF * seg * seg;
  for (let i = 0; i < n; i++) {
    force[i * 2] = -air * v[i * 2];
    force[i * 2 + 1] = GRAVITY - air * v[i * 2 + 1];
  }
  for (let i = 1; i < n - 1; i++) {
    const [ax, ay, bx, by] = [p[i * 2] - p[i * 2 - 2], p[i * 2 + 1] - p[i * 2 - 1], p[i * 2 + 2] - p[i * 2], p[i * 2 + 3] - p[i * 2 + 1]];
    const now = Math.atan2(ax * by - ay * bx, ax * bx + ay * by);
    const l2 = seg * seg;
    // How fast it bends, for the losses inside the rubber.
    const wa = (ax * (v[i * 2 + 1] - v[i * 2 - 1]) - ay * (v[i * 2] - v[i * 2 - 2])) / l2;
    const wb = (bx * (v[i * 2 + 3] - v[i * 2 + 1]) - by * (v[i * 2 + 2] - v[i * 2])) / l2;
    let d = now - rest[i];
    if (d > Math.PI) d -= 2 * Math.PI;
    if (d < -Math.PI) d += 2 * Math.PI;
    // It refuses to fold: much stiffer past a tight bend.
    const t = -k * d * (1 + 2.2 * Math.min(1, Math.max(0, Math.abs(now) - 0.55)));
    const q = (t - INNER * l2 * (wb - wa)) / l2;
    const [fx0, fy0, fx2, fy2] = [-ay * q, ax * q, -by * q, bx * q];
    force[i * 2 - 2] += fx0;
    force[i * 2 - 1] += fy0;
    force[i * 2 + 2] += fx2;
    force[i * 2 + 3] += fy2;
    force[i * 2] -= fx0 + fx2;
    force[i * 2 + 1] -= fy0 + fy2;
  }
  const h = r.held;
  if (h) {
    // The hand pulls through a stiff spring: the mass of the cable is felt.
    const i = h.node;
    let [fx, fy] = [(h.x - p[i * 2]) * 5200 - v[i * 2] * 110, (h.y - p[i * 2 + 1]) * 5200 - v[i * 2 + 1] * 110];
    const big = Math.hypot(fx, fy);
    if (big > 420000) [fx, fy] = [(fx * 420000) / big, (fy * 420000) / big];
    force[i * 2] += fx;
    force[i * 2 + 1] += fy;
  }
  const was = substep.was;
  was.set(p);
  for (let i = 2; i < n; i++) {
    for (const c of [0, 1]) {
      const a = i * 2 + c;
      const speed = v[a] + force[a] * STEP;
      p[a] += Math.max(-4200, Math.min(4200, speed)) * STEP;
    }
  }
  p[0] = r.top.x + r.way.x * r.fed;
  p[1] = r.top.y + r.way.y * r.fed;
  p[2] = p[0] + r.way.x * seg;
  p[3] = p[1] + r.way.y * seg;
  for (let round = 0; round < 5; round++) {
    for (let i = 2; i < n; i++) {
      const [dx, dy] = [p[i * 2] - p[i * 2 - 2], p[i * 2 + 1] - p[i * 2 - 1]];
      const far = Math.hypot(dx, dy) || 1;
      const off = (far - seg) / far;
      // The first two nodes do not give way.
      const share = i === 2 ? 0 : 0.5;
      p[i * 2 - 2] += dx * off * share;
      p[i * 2 - 1] += dy * off * share;
      p[i * 2] -= dx * off * (1 - share);
      p[i * 2 + 1] -= dy * off * (1 - share);
    }
  }
  for (let i = 0; i < n * 2; i++) v[i] = (p[i] - was[i]) / STEP;
}
substep.was = new Float64Array(NODES * 2);

/** Moves it on by `dt` seconds; false once it hangs still. */
export function stepRod(r: Rod, dt: number): boolean {
  r.pace = speedOf(r);
  const steps = Math.max(1, Math.min(24, Math.round(dt / STEP)));
  for (let s = 0; s < steps; s++) {
    const h = r.held;
    // Pulled further than it reaches: more of it comes out above; let go and it slides back.
    let want = 0;
    if (h) {
      const reach = r.seg * h.node * 0.985;
      want = Math.min(MAX_FED, Math.max(0, Math.hypot(h.x - r.top.x, h.y - r.top.y) - reach));
    }
    r.fed += (want - r.fed) * (1 - Math.exp(-STEP * (h ? 9 : 3.2)));
    substep(r);
    r.vz += (-r.z * 21 - r.vz * 1.9) * STEP;
    r.z += r.vz * STEP;
    r.vturn += (-r.turn * 27 - r.vturn * 2.1) * STEP;
    r.turn += r.vturn * STEP;
  }
  const moves = r.held !== null || speedOf(r) > 2.5 || r.fed > 0.4 || Math.abs(r.vz) + Math.abs(r.z) > 1.2 || Math.abs(r.vturn) + Math.abs(r.turn) > 0.012;
  r.calm = moves ? 0 : r.calm + dt;
  return r.calm < 0.22;
}

export function speedOf(r: Rod): number {
  let most = 0;
  for (let i = 0; i < r.n * 2; i++) most = Math.max(most, Math.abs(r.v[i]));
  return most;
}

/** A blow on the end (px/s), felt less and less further up. */
export function kick(r: Rod, x: number, y: number, z = 0, turn = 0): void {
  for (let i = 2; i < r.n; i++) {
    const f = (i / (r.n - 1)) ** 2.4;
    r.v[i * 2] += x * f;
    r.v[i * 2 + 1] += y * f;
  }
  r.vz += z;
  r.vturn += turn;
}

/** The nearest node to a point, and how far the cable is from it. */
export function nearestOn(r: Rod, x: number, y: number): { node: number; far: number } {
  let best = { node: 2, far: Infinity };
  for (let i = 1; i < r.n; i++) {
    const [ax, ay] = [r.p[i * 2 - 2], r.p[i * 2 - 1]];
    const [dx, dy] = [r.p[i * 2] - ax, r.p[i * 2 + 1] - ay];
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    const far = Math.hypot(x - ax - dx * t, y - ay - dy * t);
    if (far < best.far) best = { node: Math.max(2, t > 0.5 ? i : i - 1), far };
  }
  return best;
}
