/** The web it spins across the corner of the title: where every thread goes and when. Pure; hero px, y down. */
import { clamp, lerp, type Point } from "../kit";
import { knot, stepNet, type Net } from "./net";

export interface OrbPlan {
  hub: Point;
  /** Where its long threads are made fast: letters and glass, in order round the hub. */
  moorings: readonly Point[];
}
export interface OrbThread {
  thread: number;
  /** Seconds after the start; `takes` = how long it takes to cross. */
  born: number;
  takes: number;
  kind: "mooring" | "frame" | "spoke" | "spiral" | "late";
}
interface Bead {
  thread: number;
  /** Place along the thread. */
  t: number;
  size: number;
  born: number;
  /** Shaken off. */
  gone: boolean;
}
export interface Drip {
  x: number;
  y: number;
  vy: number;
  size: number;
  age: number;
}
export interface Orb {
  net: Net;
  threads: OrbThread[];
  beads: Bead[];
  drips: Drip[];
  spokes: number;
  rings: number;
  hub: Point;
  radius: number;
  age: number;
  /** The spider's way along the spiral, outside in, and when it is where. */
  way: { x: number; y: number; at: number }[];
  /** Everything is spun; the dew comes after. */
  spun: number;
  /** Seconds since it began to come apart, or -1. */
  falling: number;
  speed: number;
  /** Kept for the threads that let go one after another. */
  order: number[];
}
const SPOKES = 17;
/** Turns of the spiral; the spider lays every other one, the rest shows when the dew comes. */
const RINGS = 9;
const LEAP = 0.45;
const SPOKE_TIME = 1.05;

const cross = (ax: number, ay: number, bx: number, by: number) => ax * by - ay * bx;
/** How far the frame lies from the hub in this direction. */
function frameAt(hub: Point, corners: readonly Point[], angle: number): number {
  const [dx, dy] = [Math.cos(angle), Math.sin(angle)];
  let best = Infinity;
  corners.forEach((a, i) => {
    const b = corners[(i + 1) % corners.length];
    const [ex, ey] = [b.x - a.x, b.y - a.y];
    const den = cross(dx, dy, ex, ey);
    if (Math.abs(den) < 1e-6) return;
    const t = cross(a.x - hub.x, a.y - hub.y, ex, ey) / den;
    const u = cross(a.x - hub.x, a.y - hub.y, dx, dy) / den;
    if (t > 0 && u >= -0.001 && u <= 1.001 && t < best) best = t;
  });
  return best;
}

/** `pace` = px/s the spider runs along the spiral. */
export function spinOrb(plan: OrbPlan, pace: number, rnd: () => number): Orb {
  const { hub, moorings } = plan;
  const corners = moorings.map((m) => ({ x: lerp(hub.x, m.x, 0.8), y: lerp(hub.y, m.y, 0.8) }));
  const angleOf = (p: Point) => Math.atan2(p.y - hub.y, p.x - hub.x);
  const start = angleOf(corners[0]);
  const spokes = Array.from({ length: SPOKES }, (_, i) => start + ((i + (i ? (rnd() - 0.5) * 0.42 : 0)) / SPOKES) * Math.PI * 2);
  // A spoke goes to every corner of the frame.
  const cornerOf = new Map<number, number>();
  corners.forEach((c, m) => {
    const goal = angleOf(c);
    let best = 0;
    spokes.forEach((a, i) => {
      if (Math.abs(Math.sin((a - goal) / 2)) < Math.abs(Math.sin((spokes[best] - goal) / 2))) best = i;
    });
    spokes[best] = goal;
    cornerOf.set(best, m);
  });
  const reach = spokes.map((a, i) => {
    const m = cornerOf.get(i);
    return m === undefined ? Math.min(frameAt(hub, corners, a), 1e4) : Math.hypot(corners[m].x - hub.x, corners[m].y - hub.y);
  });
  const radius = reach.reduce((s, v) => s + v, 0) / reach.length;

  const net: Net = { knots: [knot(hub.x, hub.y)], threads: [], gravity: 34, drag: 1.7, spare: 0 };
  const at = (j: number, k: number) => 1 + j * (RINGS + 1) + k;
  spokes.forEach((a, j) => {
    for (let k = 0; k <= RINGS; k++) {
      const share = k === RINGS ? 1 : lerp(0.3, 0.93, (k + j / SPOKES) / RINGS) * (1 + (rnd() - 0.5) * 0.018);
      net.knots.push(knot(hub.x + Math.cos(a) * reach[j] * share, hub.y + Math.sin(a) * reach[j] * share));
    }
  });
  const threads: OrbThread[] = [];
  const tie = (a: number, b: number, slack: number, kind: OrbThread["kind"], born: number, takes: number) => {
    const [p, q] = [net.knots[a], net.knots[b]];
    net.threads.push({ a, b, rest: Math.hypot(p.x - q.x, p.y - q.y) * slack, cut: false });
    threads.push({ thread: net.threads.length - 1, born, takes, kind });
  };
  moorings.forEach((m, i) => {
    net.knots.push(knot(m.x, m.y, true));
    const [spoke] = [...cornerOf].find(([, c]) => c === i) ?? [0];
    tie(net.knots.length - 1, at(spoke, RINGS), 0.99, "mooring", 0.04 + i * 0.07, 0.16);
  });
  for (let j = 0; j < SPOKES; j++) tie(at(j, RINGS), at((j + 1) % SPOKES, RINGS), 0.995, "frame", 0.3 + j * 0.022, 0.09);
  // Real spiders set the spokes crosswise, so that the hub stays put.
  const turnOf = spokes.map((_, j) => (j % 2 ? (j + SPOKES - 1) / 2 : j / 2)).map((v) => Math.floor(v) % SPOKES);
  for (let j = 0; j < SPOKES; j++) {
    const born = LEAP + 0.1 + (turnOf[j] / SPOKES) * SPOKE_TIME;
    tie(0, at(j, 0), 0.99, "spoke", born, 0.04);
    for (let k = 0; k < RINGS; k++) tie(at(j, k), at(j, k + 1), 0.99, "spoke", born + 0.04 + k * 0.012, 0.03);
  }
  const ready = LEAP + 0.25 + SPOKE_TIME;
  // The spiral from outside in; odd turns are the ones it runs, two spokes' width apart.
  const way: Orb["way"] = [];
  let run = 0;
  for (let k = RINGS - 1; k >= 0; k -= 2) for (let j = SPOKES - 1; j >= 0; j--) {
    // Between two laid turns it moves inwards a little with every spoke.
    const inward = k > 1 ? (SPOKES - 1 - j) / SPOKES : 0;
    const [p, q] = [net.knots[at(j, k)], net.knots[at(j, Math.max(0, k - 1))]];
    const here = { x: lerp(p.x, q.x, inward), y: lerp(p.y, q.y, inward) };
    const last = way[way.length - 1];
    if (last) run += Math.hypot(here.x - last.x, here.y - last.y);
    way.push({ ...here, at: ready + run / pace });
  }
  const spun = ready + run / pace;
  for (let k = 0; k < RINGS; k++) for (let j = 0; j < SPOKES; j++) {
    const end = j === SPOKES - 1;
    if (end && k === RINGS - 1) continue;
    const laid = (RINGS - 1 - k) % 2 === 0;
    const place = ((RINGS - 1 - k) / 2) * SPOKES + (SPOKES - 1 - j);
    const born = laid ? (way[Math.min(way.length - 1, place)]?.at ?? spun) + 0.05 : spun + 0.25 + rnd() * 1.3;
    // Sticky thread hangs through a little between its spokes.
    tie(at(j, k), end ? at(0, k + 1) : at(j + 1, k), 1.012, laid ? "spiral" : "late", born, laid ? 0.05 : 0.5);
  }
  const beads: Bead[] = [];
  for (const t of threads) {
    if (t.kind === "mooring" && rnd() < 0.3) continue;
    const { a, b } = net.threads[t.thread];
    const long = Math.hypot(net.knots[a].x - net.knots[b].x, net.knots[a].y - net.knots[b].y);
    const sticky = t.kind === "spiral" || t.kind === "late";
    const gap = sticky ? 5.4 : 13;
    for (let d = gap * rnd(); d < long; d += gap * (0.65 + rnd() * 0.7)) {
      const big = rnd() ** 3;
      beads.push({ thread: t.thread, t: d / long, size: (sticky ? 0.85 : 0.7) + big * (sticky ? 1.5 : 0.9), born: spun + 0.4 + rnd() * 1.7, gone: false });
    }
  }
  const order = threads.filter((t) => t.kind === "mooring").map((t) => t.thread).sort(() => rnd() - 0.5);
  return { net, threads, beads, drips: [], spokes: SPOKES, rings: RINGS, hub, radius, age: 0, way, spun, falling: -1, speed: 0, order };
}

/** When the spider reaches the hub, and when it starts on the spiral. */
export const ORB_TIMES = { hub: LEAP, spiral: LEAP + 0.25 + SPOKE_TIME } as const;

/** Where on the spiral it is at `age`; null when the spiral is done. */
export function onSpiral(o: Orb, age: number): Point | null {
  if (age >= o.spun) return null;
  const i = o.way.findIndex((p) => p.at > age);
  if (i <= 0) return o.way[0];
  const [a, b] = [o.way[i - 1], o.way[i]];
  const t = clamp((age - a.at) / Math.max(1e-6, b.at - a.at), 0, 1);
  return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) };
}
export function fell(o: Orb): void {
  if (o.falling < 0) o.falling = 0;
}
/** True while any of it is left. */
export function stepOrb(o: Orb, dt: number, held: { knot: number; at: Point } | null, rnd: () => number): boolean {
  o.age += dt;
  if (o.falling >= 0) {
    // One long thread after another lets go; what is left sags, swings and drifts down.
    o.falling += dt;
    o.net.gravity = 34 + 300 * clamp(o.falling, 0, 1);
    const cut = Math.floor(o.falling / 0.34);
    o.order.forEach((t, i) => {
      if (i < cut) o.net.threads[t].cut = true;
    });
  }
  o.speed = o.age < ORB_TIMES.hub ? 0 : stepNet(o.net, dt, 4, held);
  const wild = o.speed > 210 || o.falling >= 0;
  if (wild && o.age > o.spun) for (const b of o.beads) {
    if (b.gone || o.age < b.born + 0.5) continue;
    const { a, b: c } = o.net.threads[b.thread];
    const k = o.net.knots[a];
    const fast = (Math.abs(k.x - k.px) + Math.abs(k.y - k.py)) * 150;
    if (rnd() > (fast - 130) * dt * 0.012 * b.size) continue;
    b.gone = true;
    const q = o.net.knots[c];
    if (o.drips.length < 90) o.drips.push({ x: lerp(k.x, q.x, b.t), y: lerp(k.y, q.y, b.t), vy: 0, size: b.size, age: 0 });
  }
  for (const d of o.drips) {
    d.age += dt;
    d.vy += 1100 * dt;
    d.y += d.vy * dt;
  }
  o.drips = o.drips.filter((d) => d.age < 0.55);
  return o.falling < 2.9;
}
export const orbFade = (o: Orb): number => (o.falling < 0 ? 1 : 1 - clamp((o.falling - 0.9) / 1.9, 0, 1));
/** Nearest place on a thread it can stand on. */
export function holdOnOrb(o: Orb, x: number, y: number, r: number): Point | null {
  let best: Point | null = null;
  let near = r;
  for (const t of o.threads) {
    if (o.age < t.born || o.net.threads[t.thread].cut) continue;
    const [a, b] = [o.net.knots[o.net.threads[t.thread].a], o.net.knots[o.net.threads[t.thread].b]];
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const s = clamp(((x - a.x) * dx + (y - a.y) * dy) / Math.max(1e-6, dx * dx + dy * dy), 0, 1);
    const p = { x: a.x + dx * s, y: a.y + dy * s };
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < near) {
      near = d;
      best = p;
    }
  }
  return best;
}
