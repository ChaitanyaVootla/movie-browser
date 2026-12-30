/** Where the knives hang, and how each turns its point to what it suspects (pure). */
import { clamp, createRng, type Point } from "../kit";
import type { SurfaceScene } from "../kit/surface/measure";
import { STAGE } from "./blades";

export interface Knife {
  kind: number;
  /** Where it steps back to while they all turn on one. */
  back: Point;
  /** Its place on the wall, how far it hangs off it, its length. */
  home: { x: number; y: number; z: number };
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  long: number;
  /** In the wall's plane, and the point out of it towards us. */
  turn: number;
  lift: number;
  wt: number;
  wl: number;
  roll: number;
  seed: number;
  /** 0 = in full light, 1 = behind the title. */
  dim: number;
  /** Carried by something else than its pin: no springs. */
  held: boolean;
}

const wrap = (a: number) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));

export interface Room {
  /** Left, top, right, bottom of the wall they may hang on. */
  box: readonly [number, number, number, number];
  floor: number;
  long: readonly [number, number];
  most: number;
}
export function roomOf(s: SurfaceScene): Room {
  const them = Math.min(s.width, ...s.people.filter((p) => p.y < s.still.top + s.still.height * 0.7).map((p) => p.x));
  // Where the family stands close to the title the knives are smaller, so that there are many all the same.
  const k = clamp(s.height / 540, 0.85, 1.35) * clamp((them - s.ink.left - s.ink.width) / 420, 0.6, 1);
  return s.phone
    ? { box: [6, 10, s.width - 8, s.ink.top + s.ink.height + 4], floor: s.ink.top + s.ink.height + 6, long: [66, 96], most: 17 }
    : { box: [18, 26, them - 26, s.height * 0.8], floor: s.height * 0.86, long: [146 * k, 222 * k], most: 27 };
}

/** The same field every time for a size of the hero: a good one, not a lucky one. `at` is whom they point at first. */
export function hang(s: SurfaceScene, room: Room, at: Point): Knife[] {
  const rng = createRng(20191127);
  const out: Knife[] = [];
  const [l, t, r, b] = room.box;
  const them = Math.min(...s.people.map((p) => p.x), s.width);
  const rect = (x: number, y: number, q: { left: number; top: number; width: number; height: number }) =>
    Math.hypot(Math.max(q.left - x, 0, x - q.left - q.width), Math.max(q.top - y, 0, y - q.top - q.height));
  const add = (kind: number, x: number, y: number, long: number, dim: number) =>
    out.push({ kind, home: { x, y, z: 24 + rng() * 24 }, x, y, z: 0, vx: 0, vy: 0, vz: 0, long, turn: 0, lift: 0, wt: 0, wl: 0, roll: (rng() - 0.5) * 0.7, seed: rng() * 50, dim, held: false, back: { x: 0, y: 0 } });
  /** How far two are from lying across each other when they point there; 1 = side by side. */
  const apart = (o: Knife, x: number, y: number, long: number) => {
    const [px, py] = [(o.home.x + x) / 2, (o.home.y + y) / 2];
    const n = Math.hypot(at.x - px, at.y - py) || 1;
    const [cx, cy] = [(at.x - px) / n, (at.y - py) / n];
    const [dx, dy] = [x - o.home.x, y - o.home.y];
    const mean = (o.long + long) / 2;
    return Math.hypot((dx * cx + dy * cy) / (mean * 1.02), (dx * cy - dy * cx) / (mean * 0.29));
  };
  // The one they will all turn on hangs in the middle of the free wall.
  const right = s.phone ? (s.ink.left + s.ink.width + s.width) / 2 : (s.ink.left + s.ink.width + them) / 2;
  add(STAGE, right - (s.phone ? 0 : 28), s.phone ? s.ink.top + s.ink.height * 0.2 : t + (b - t) * 0.42, room.long[1] * (s.phone ? 0.82 : 0.92), 0);
  const kinds = [1, 0, 7, 3, 2, 4, 6, 5];
  while (out.length < room.most) {
    let best: { x: number; y: number; long: number; dim: number; far: number } | null = null;
    for (let i = 0; i < 140; i++) {
      const [x, y] = [l + (r - l) * rng(), t + (b - t) * rng()];
      const long = room.long[0] + (room.long[1] - room.long[0]) * rng();
      if (s.texts.some((q) => rect(x, y, q) < long * 0.6)) continue;
      if (s.phone ? s.people.length > 0 && x > them - 24 && y < s.ink.top - 24 : x + long * 0.6 > them + 6) continue;
      const dim = rect(x, y, s.ink) < long * 0.36 ? 1 : 0;
      const far = Math.min(...out.map((o) => apart(o, x, y, long)));
      // As close as they may hang, so that many find room; on a phone spread over the little there is.
      if (far > (s.phone ? 0.86 : 1) && (!best || (s.phone ? far > best.far : far < best.far))) best = { x, y, long, dim, far };
    }
    if (!best) break;
    add(kinds[(out.length - 1) % kinds.length], best.x, best.y, best.long * (best.dim ? 0.92 : 1), best.dim);
  }
  for (const o of out) o.z = o.home.z;
  return out;
}

export interface Aim extends Point {
  z: number;
}

/** The turn and the lift that point it there. */
export function aimOf(o: Knife, at: Aim): readonly [turn: number, lift: number] {
  const [dx, dy, dz] = [at.x - o.x, at.y - o.y, at.z - o.z];
  return [Math.atan2(dy, dx), clamp(Math.atan2(dz, Math.hypot(dx, dy) + o.long * 0.3), -0.2, 0.85)];
}

/** One step of a pinned knife. `hard` 1 = as usual; `shiver` in radians. True while it moves. */
export function step(o: Knife, at: Aim, dt: number, now: number, hard: number, shiver: number): boolean {
  if (o.held) return true;
  const own = (168 / o.long) ** 0.7 * (0.8 + 0.4 * ((o.seed * 7.3) % 1));
  const [turn, lift] = aimOf(o, at);
  const off = wrap(turn - o.turn) + (shiver ? shiver * Math.sin(now * (52 + (o.seed % 17)) + o.seed) : 0);
  const [k, brake] = [46 * own * own * hard, 4.6 * own * Math.sqrt(hard)];
  // Beyond a quarter turn the pull does not grow: a knife that spins runs on.
  o.wt = clamp((o.wt + clamp(off, -1.1, 1.1) * k * dt) * Math.exp(-brake * dt), -34, 34);
  o.wl = clamp((o.wl + (lift - o.lift) * 60 * own * dt) * Math.exp(-6 * dt), -14, 14);
  o.turn += o.wt * dt;
  o.lift = clamp(o.lift + o.wl * dt, -0.35, 1.05);
  const back = Math.exp(-7 * dt);
  o.vx = (o.vx - (o.x - o.home.x - o.back.x) * 170 * dt) * back;
  o.vy = (o.vy - (o.y - o.home.y - o.back.y) * 170 * dt) * back;
  o.vz = (o.vz - (o.z - o.home.z) * 170 * dt) * back;
  o.x += o.vx * dt;
  o.y += o.vy * dt;
  o.z = Math.max(6, o.z + o.vz * dt);
  const rest = Math.abs(off) < 0.004 && Math.abs(o.wt) < 0.02 && Math.abs(o.wl) < 0.02 && Math.abs(lift - o.lift) < 0.004 && Math.abs(o.x - o.home.x - o.back.x) + Math.abs(o.y - o.home.y - o.back.y) + Math.abs(o.z - o.home.z) < 0.1;
  return !rest || shiver > 0;
}

/** Where its point is (or, with `end`, its pommel); `share` in shares of its length from the pin. */
export function endOf(o: Pick<Knife, "x" | "y" | "z" | "turn" | "lift" | "long">, share: number): readonly [number, number, number] {
  const c = Math.cos(o.lift) * o.long * share;
  return [o.x + Math.cos(o.turn) * c, o.y + Math.sin(o.turn) * c, o.z + Math.sin(o.lift) * o.long * share];
}
