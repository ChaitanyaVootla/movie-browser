/** The trail of fuel under the title and on into the picture: where it lies, and how fire runs along it. Pure. */
import { clamp, inflateRect, rectContains, smoothstep, type Point, type Rect, type Rng } from "../kit";

export interface FuelLine {
  /** x, y per node, about SEG px apart. */
  at: Float32Array;
  n: number;
  /** The node where the bat catches. */
  gate: number;
  /** The bat's door in layer px. */
  door: Point;
  /** How much fuel lies there, 0.25..1.3: puddles and thin places. */
  wet: Float32Array;
  /** When each node caught fire (Infinity = not yet), and how long it burns. */
  lit: Float32Array;
  life: Float32Array;
}

export interface LinePlan {
  ink: Rect;
  /** Text the trail must not cross. */
  text: readonly Rect[];
  doors: readonly Point[];
  hero: { width: number; height: number };
  phone: boolean;
  /** Where the drops of the flare land: the trail reaches at least there. */
  dropX: number;
}

const SEG = 5;

const bezier = (a: Point, c: Point, b: Point, t: number): Point => {
  const u = 1 - t;
  return { x: u * u * a.x + 2 * u * t * c.x + t * t * b.x, y: u * u * a.y + 2 * u * t * c.y + t * t * b.y };
};

/** The way from an end of the underline to a door: it leaves sideways, then bends. */
function branch(end: Point, door: Point, side: 1 | -1): Point[] {
  const span = Math.hypot(door.x - end.x, door.y - end.y);
  const c = { x: end.x + side * Math.max(14, span * 0.42), y: end.y + (door.y - end.y) * 0.12 };
  const n = Math.max(3, Math.ceil(span / SEG));
  return Array.from({ length: n }, (_, i) => bezier(end, c, door, (i + 1) / n));
}

export function layLine(plan: LinePlan, rng: Rng): FuelLine | null {
  const { ink, hero, phone } = plan;
  const y = ink.top + ink.height + (phone ? 5 : 11);
  const left = { x: ink.left + (phone ? -4 : 2), y };
  const right = { x: Math.max(ink.left + ink.width + (phone ? 4 : 8), plan.dropX + 3), y };
  const letters = inflateRect(ink, 2);
  const text = plan.text.map((r) => inflateRect(r, phone ? 3 : 7));
  const free = (p: Point) => p.x > 6 && p.x < hero.width - 6 && p.y > 4 && p.y < hero.height - 8 && !text.some((r) => rectContains(r, p.x, p.y));
  let best: { cost: number; way: Point[]; side: 1 | -1; door: Point } | null = null;
  let crossing: Point | null = null;
  for (const door of plan.doors) {
    if (!free(door)) continue;
    if (Math.abs(door.y - y) < 9 && door.x > left.x && door.x < right.x) crossing = !crossing || door.x > crossing.x ? door : crossing;
    if (rectContains(letters, door.x, door.y)) continue;
    for (const side of [1, -1] as const) {
      const way = branch(side > 0 ? right : left, door, side);
      if (!way.every((p) => free(p) && !rectContains(letters, p.x, p.y))) continue;
      const cost = way.length * SEG;
      if (!best || cost < best.cost) best = { cost, way, side, door };
    }
  }
  if (!best && !crossing) return null;
  const under: Point[] = [];
  const n = Math.ceil((right.x - left.x) / SEG);
  const [p1, p2] = [rng() * 9, rng() * 9];
  // A hand poured it: it wanders a little.
  for (let i = 0; i <= n; i++) under.push({ x: left.x + ((right.x - left.x) * i) / n, y: y + (phone ? 0.9 : 1.8) * (Math.sin(i * 0.11 + p1) + 0.6 * Math.sin(i * 0.27 + p2)) });
  let nodes = under;
  let gate = 0;
  let door = crossing ?? { x: 0, y: 0 };
  if (crossing && (!best || best.cost > 70)) {
    gate = under.reduce((b, p, i) => (Math.abs(p.x - door.x) < Math.abs(under[b].x - door.x) ? i : b), 0);
  } else if (best) {
    nodes = [...(best.side > 0 ? under : under.reverse()), ...best.way];
    gate = nodes.length - 1;
    door = best.door;
  }
  const at = new Float32Array(nodes.flatMap((p) => [p.x, p.y]));
  const wet = new Float32Array(nodes.length);
  let run = 0.8;
  for (let i = 0; i < wet.length; i++) {
    run = clamp(run + (rng() - 0.5) * 0.5, 0.25, 1.15);
    wet[i] = run + (rng() < 0.05 ? 0.35 : 0);
  }
  const line: FuelLine = { at, n: nodes.length, gate, door, wet, lit: new Float32Array(nodes.length), life: new Float32Array(nodes.length) };
  refill(line, rng);
  return line;
}

export function refill(line: FuelLine, rng: Rng): void {
  line.lit.fill(Infinity);
  for (let i = 0; i < line.n; i++) line.life[i] = 0.75 + 0.75 * line.wet[i] + (rng() < 0.08 ? 1.3 : 0);
}

export function nearestNode(line: FuelLine, x: number, y: number): { i: number; far: number } {
  let i = 0;
  let far = Infinity;
  for (let k = 0; k < line.n; k++) {
    const d = Math.hypot(line.at[k * 2] - x, line.at[k * 2 + 1] - y);
    if (d < far) [i, far] = [k, d];
  }
  return { i, far };
}

/** Fire touches node `from`: it runs both ways, unevenly. Returns when it reaches the bat. */
export function setFire(line: FuelLine, from: number, t: number, rng: Rng, reachIn = 0.7): number {
  const toGate = Math.max(1, Math.abs(line.gate - from));
  // Short ways are not over before anybody saw them, long ones do not drag.
  const slow = clamp(reachIn / toGate, 0.007, 0.034);
  const quick = clamp(0.95 / line.n, 0.005, 0.014);
  for (const dir of [1, -1]) {
    let when = t;
    for (let i = from; i >= 0 && i < line.n; i += dir) {
      line.lit[i] = Math.min(line.lit[i], when);
      const towards = dir > 0 ? i < line.gate : i > line.gate;
      when += (towards ? slow : quick) * (0.45 + 1.1 * rng());
    }
  }
  return line.lit[line.gate];
}

/** How hard node `i` burns at `t`, 0..1.3. */
export function burning(line: FuelLine, i: number, t: number): number {
  const age = t - line.lit[i];
  if (!(age > 0) || age > line.life[i] + 0.5) return 0;
  const life = line.life[i];
  return smoothstep(0, 0.07, age) * (1 - smoothstep(life * 0.55, life + 0.4, age)) * (0.45 + 0.7 * line.wet[i]);
}

export const lineBusy = (line: FuelLine, t: number): boolean => line.lit.some((at, i) => Number.isFinite(at) && t < at + line.life[i] + 0.5);

/** A spark that only gets a little way: node, direction, start, how many nodes. */
export interface Runner {
  from: number;
  dir: 1 | -1;
  at: number;
  reach: number;
}
const STEP = 0.021;
export const runnerDone = (r: Runner, t: number): boolean => t - r.at > r.reach * STEP + 0.5;

/** Its small flame on node `i`: a bright head and a tail that starves. */
export function runnerAt(r: Runner, i: number, t: number): number {
  const k = (i - r.from) * r.dir;
  if (k < 0 || k > r.reach) return 0;
  const age = t - r.at - k * STEP;
  if (age < 0 || age > 0.42) return 0;
  return (1 - age / 0.42) ** 1.4 * (0.62 - 0.4 * (k / r.reach));
}
