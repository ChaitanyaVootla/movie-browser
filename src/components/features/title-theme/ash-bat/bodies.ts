/** The letters as things: they hop when the bat knocks, go out over the trees, come down again. */
import { clamp, lerp, smoothstep, stepSpring, type Circle, type Rect, type Rng, type Spring } from "../kit";
import { behind, project, type Camera, type V3 } from "./layout";
import type { Boards, Tint } from "./boards";
import type { Letter } from "./letters";

type Way =
  | { kind: "home" }
  | { kind: "away"; t: number; T: number; to: V3; lob: number; spin: V3 }
  | { kind: "gone"; t: number }
  | { kind: "fall"; t: number; from: number; T: number; drift: number; tilt: number; turns: number }
  | { kind: "toss"; t: number; T: number; x0: number; high: number; turns: number }
  | { kind: "coin"; t: number; T: number; high: number; near: number; side: number; turns: number; lean: number };

export interface Body {
  l: Letter;
  /** Its middle at home, and its size. */
  x: number;
  y: number;
  w: number;
  h: number;
  way: Way;
  /** Hop above its place (px, up is negative) and its speed. */
  hop: number;
  speed: number;
  tilt: Spring;
  /** 1 = in two halves lying apart. */
  broken: number;
  /** When it comes down again (seconds from now), if it is away. */
  due: number;
}

export function placeBodies(letters: readonly Letter[], logo: Rect): Body[] {
  return letters.map((l) => ({
    l, x: logo.left + (l.x + l.w / 2) * logo.width, y: logo.top + (l.y + l.h / 2) * logo.height, w: l.w * logo.width, h: l.h * logo.height,
    way: { kind: "home" }, hop: 0, speed: 0, tilt: { x: 0, v: 0 }, broken: 0, due: 0,
  }));
}

const GRAVITY = 4300;
export const resting = (b: Body): boolean => b.way.kind === "home" && b.hop === 0 && b.speed === 0 && Math.abs(b.tilt.x) < 0.0015 && Math.abs(b.tilt.v) < 0.03 && b.broken === 0;

/** Something hit the title at (x, y): what is near jumps. */
export function thump(bodies: readonly Body[], x: number, y: number, power: number, reach: number, rng: Rng): void {
  for (const b of bodies) {
    if (b.way.kind !== "home") continue;
    const near = Math.exp(-((Math.hypot(b.x - x, (b.y - y) * 1.6) / reach) ** 1.3));
    if (near < 0.05) continue;
    b.speed -= power * near * (400 + 150 * rng()) * (b.l.row ? 0.62 : 1);
    b.tilt = { x: b.tilt.x, v: b.tilt.v + power * near * (b.x < x ? -1 : 1) * (2.2 + 2.6 * rng()) };
  }
}

export interface Sky {
  camera: Camera;
  hero: Rect;
  /** Screen points far off where they go down. */
  gaps: readonly V3[];
  faces: readonly Circle[];
  /** Faces hang over the title (phones): how low they come. Everything then keeps below that. */
  low: number | null;
  /** Trees beside the faces, if any show. */
  beside: V3 | null;
}
/** Nobody's face is straight above it. */
const openAbove = (b: Body, sky: Sky): boolean => sky.faces.every((f) => Math.abs(b.x - f.x) > f.r + b.w / 2 || f.y - f.r > b.y);

/** The whole title over the trees: what is nearest to the sweet spot goes first and furthest. Lower line comes back first. */
export function driveOut(bodies: readonly Body[], sky: Sky, power: number, rng: Rng): void {
  const rows = [bodies.filter((b) => !b.l.row).length, bodies.filter((b) => b.l.row).length];
  let [i0, i1] = [0, 0];
  bodies.forEach((b, i) => {
    const gap = sky.gaps[i % 3 !== 1 && sky.gaps.length > 1 ? 1 : 0];
    const s = lerp(0.1, 0.17, rng());
    const to = behind(sky.camera, gap[0] + (rng() - 0.5) * 2 * gap[2], gap[1] + (rng() - 0.6) * 2 * gap[2], s);
    const T = (0.7 + 0.16 * rng()) / Math.sqrt(power);
    b.hop = b.speed = 0;
    b.tilt = { x: 0, v: 0 };
    const start = rng() * 0.035;
    b.way = { kind: "away", t: -start, T, to, lob: sky.hero.height * (0.05 + 0.4 * rng()), spin: [(rng() < 0.5 ? -1 : 1) * (5 + 6 * rng()), (rng() - 0.5) * 9, (rng() - 0.5) * 8] };
    if (sky.low !== null) flat(b, sky, power, rng);
    const order = b.l.row ? i1++ / rows[1] : i0++ / rows[0];
    b.due = b.l.row ? 0.98 + 0.18 * order + 0.06 * rng() : 1.18 + 0.26 * order + 0.06 * rng();
  });
}

/** Under the faces: out past us to the right, or into the trees beside them. */
function flat(b: Body, sky: Sky, power: number, rng: Rng): void {
  if (b.way.kind !== "away" || sky.low === null) return;
  const [k, start] = [sky.beside, b.way.t];
  if (k && openAbove(b, sky) && sky.faces.every((f) => f.x > b.x)) {
    b.way = { ...b.way, to: behind(sky.camera, k[0] + (rng() - 0.5) * k[2], k[1] + (rng() - 0.5) * k[2], lerp(0.1, 0.16, rng())), lob: 0 };
    return;
  }
  const s = lerp(1, 1.45, rng());
  const top = sky.low + b.h * 0.85 * s;
  const y = lerp(Math.min(top, b.y), b.y, rng());
  b.way = {
    kind: "away", t: start, T: (0.36 + 0.16 * rng()) / Math.sqrt(power), to: behind(sky.camera, sky.hero.left + sky.hero.width + b.w * 2 * s, y, s), lob: Math.max(0, Math.min(b.h * 0.5, y - top)),
    spin: [(rng() - 0.5) * 9, (rng() - 0.5) * 7, 5 + 8 * rng()],
  };
}

/** One letter only, straight into the wood. */
export function pocket(b: Body, sky: Sky, back: number): void {
  const gap = (sky.low === null ? null : sky.beside) ?? sky.gaps[sky.gaps.length - 1];
  const s = 0.09;
  b.hop = b.speed = 0;
  b.way = { kind: "away", t: 0, T: 0.7, to: behind(sky.camera, gap[0], gap[1], s), lob: sky.hero.height * (sky.low === null ? 0.35 : 0.05), spin: [3, 17, 2] };
  b.due = back;
}

/** Hit from above at x: they jump off the page towards us and turn over like coins. */
export function flipUp(bodies: readonly Body[], x: number, sky: Sky, power: number, rng: Rng): Body | null {
  let hit: Body | null = null;
  for (const b of bodies) if (!b.l.row && (!hit || Math.abs(b.x - x) < Math.abs(hit.x - x))) hit = b;
  const wide = sky.hero.width * 0.34;
  for (const b of bodies) {
    const near = Math.exp(-(((b.x - x) / Math.max(wide, 90)) ** 2));
    const high = (0.32 + 0.68 * near) * (0.75 + 0.35 * rng()) * power;
    b.hop = b.speed = 0;
    b.tilt = { x: 0, v: 0 };
    b.way = {
      kind: "coin", t: -(Math.abs(b.x - x) / Math.max(wide, 90)) * 0.07 - rng() * 0.03, T: (b.l.row ? 0.6 : 0.72) + 0.2 * high, high: Math.min(b.y - (sky.low ?? sky.hero.top) - b.h * 0.9, b.h * 2.3 * high), near: sky.camera.f * (0.08 + 0.13 * high) * (b.l.row ? 1.3 : 1),
      side: (b.x - x) * 0.16 * near, turns: (rng() < 0.7 ? 1 : 2) * (b === hit ? 1 : -1), lean: (rng() - 0.5) * 0.9,
    };
  }
  if (hit) hit.broken = 1;
  return hit;
}

export interface Landing {
  x: number;
  y: number;
  power: number;
  wide: number;
}

/** One step. Returns the letters that came down in it. */
export function stepBodies(bodies: readonly Body[], dt: number, sky: Sky, rng: Rng): Landing[] {
  const down: Landing[] = [];
  const land = (b: Body, v: number, tilt: number) => {
    b.way = { kind: "home" };
    b.hop = 0;
    b.speed = -v * (0.16 + 0.07 * rng());
    b.tilt = { x: tilt, v: (rng() - 0.5) * 4 };
    down.push({ x: b.x, y: b.y + b.h * 0.5, power: v / 1800, wide: b.w });
  };
  for (const b of bodies) {
    const w = b.way;
    if (w.kind === "home") {
      if (b.hop < 0 || b.speed !== 0) {
        b.speed += GRAVITY * 0.72 * dt;
        b.hop += b.speed * dt;
        if (b.hop >= 0) {
          b.hop = 0;
          b.speed = b.speed > 150 ? -b.speed * 0.3 : 0;
        }
      }
      b.tilt = stepSpring(b.tilt, 0, dt, 7.5, 0.2);
      if (Math.abs(b.tilt.x) < 0.0012 && Math.abs(b.tilt.v) < 0.04) b.tilt = { x: 0, v: 0 };
      if (b.broken > 0 && b.broken < 1) b.broken = Math.max(0, b.broken - dt * 5.5);
      else if (b.broken === 1 && b.hop === 0 && b.speed === 0) b.broken = 0.999;
      continue;
    }
    w.t += dt;
    if (w.kind === "away" || w.kind === "gone") {
      b.due -= dt;
      if (w.kind === "away" && w.t >= w.T) b.way = { kind: "gone", t: 0 };
      const high = b.y - sky.hero.top + b.h * 1.4;
      if (!openAbove(b, sky)) {
        // Thrown back in from the side, rolling, and never higher than the faces allow.
        const T = 0.52;
        const right = sky.low !== null;
        if (b.due <= T) b.way = { kind: "toss", t: 0, T, x0: right ? sky.hero.left + sky.hero.width + b.w * 1.5 : sky.hero.left - b.w * 1.5, high: Math.max(b.h * 0.8, Math.min(b.h * (1.5 + 1.2 * rng()), b.y - (sky.low ?? b.y) - b.h * 0.8)), turns: right ? -1 : 1 };
        continue;
      }
      const T = Math.sqrt((2 * high) / GRAVITY);
      if (b.due <= T) b.way = { kind: "fall", t: 0, from: high, T, drift: (rng() - 0.5) * (sky.low === null ? 60 : 12), tilt: (rng() - 0.5) * 0.22, turns: rng() < 0.4 ? (rng() < 0.5 ? -1 : 1) : 0 };
    } else if (w.kind === "fall" && w.t >= w.T) land(b, GRAVITY * w.T, w.tilt);
    else if (w.kind === "toss" && w.t >= w.T) land(b, (4 * w.high) / w.T, w.turns * -0.12);
    else if (w.kind === "coin" && w.t >= w.T) land(b, (4 * w.high) / w.T, (rng() - 0.5) * 0.24);
  }
  return down;
}

const LAYERS = 8;
const LIGHT: V3 = [0.25, -0.78, 0.57];

/** Its middle, its turn and how much it looks like a slab (0 at home: then it is the printed title). */
function stateOf(b: Body): { at: V3; turn: V3; slab: number; alpha: number } | null {
  const w = b.way;
  if (w.kind === "gone") return null;
  if (w.kind === "home") return { at: [b.x, b.y + b.hop, 0], turn: [0, 0, b.tilt.x], slab: smoothstep(0, 14, -b.hop), alpha: 1 };
  const u = clamp(w.t / w.T, 0, 1);
  if (w.kind === "away") {
    const e = u * (0.42 + 0.58 * u);
    const p = (k: 0 | 1 | 2) => lerp(k === 0 ? b.x : k === 1 ? b.y : 0, w.to[k], e);
    return { at: [p(0), p(1) - w.lob * 4 * e * (1 - e), p(2)], turn: [w.spin[0] * w.t, w.spin[1] * w.t, w.spin[2] * w.t].map((v) => (w.t < 0 ? 0 : v)) as unknown as V3, slab: smoothstep(0, 0.05, u), alpha: smoothstep(1, 0.86, u) };
  }
  const calm = 1 - u;
  if (w.kind === "fall") return { at: [b.x + w.drift * calm, b.y - w.from * (1 - u * u), 0], turn: [w.turns * Math.PI * 2 * calm * calm, 0, w.tilt * (1 + 3 * calm)], slab: smoothstep(1, 0.8, u), alpha: 1 };
  const up = 4 * u * (1 - u);
  if (w.kind === "toss") return { at: [lerp(b.x, w.x0, calm ** 1.5), b.y - w.high * up, b.h * 0.8 * up], turn: [0.5 * up, 0.4 * up, w.turns * Math.PI * 2 * calm ** 1.4], slab: smoothstep(1, 0.85, u), alpha: 1 };
  return { at: [b.x + w.side * up, b.y - w.high * up, w.near * up], turn: [w.turns * Math.PI * 2 * u, 0, w.lean * up], slab: smoothstep(0, 0.12, up), alpha: 1 };
}

/** Where its middle is, or null while it is out of sight. */
export const middleOf = (b: Body): V3 | null => stateOf(b)?.at ?? null;

/** Columns right, down, out for turns about x, y and z. */
export function basis([a, b, c]: V3): [V3, V3, V3] {
  const [ca, sa, cb, sb, cc, sc] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b), Math.cos(c), Math.sin(c)];
  return [
    [cb * cc, sa * sb * cc + ca * sc, -ca * sb * cc + sa * sc],
    [-cb * sc, -sa * sb * sc + ca * cc, ca * sb * sc + sa * cc],
    [sb, -sa * cb, ca * cb],
  ];
}

export function drawBodies(bodies: readonly Body[], boards: Boards, c: Camera, pick: (b: Body) => boolean): void {
  const list = bodies.filter(pick).map((b) => ({ b, s: stateOf(b) }));
  list.sort((p, q) => (p.s?.at[2] ?? 0) - (q.s?.at[2] ?? 0));
  boards.use("logo");
  for (const { b, s } of list) {
    if (!s) continue;
    const parts = b.broken > 0 ? [-1, 1] : [0];
    for (const part of parts) drawOne(b, s, part, boards, c);
  }
}

/** The cut runs from here on the top edge to there on the bottom edge. */
const CUT = [0.6, 0.42] as const;

function drawOne(b: Body, s: { at: V3; turn: V3; slab: number; alpha: number }, part: number, boards: Boards, c: Camera): void {
  // Halves lie a little apart and lean outwards until they click together.
  const air = b.way.kind === "home" ? 0 : s.slab;
  const open = b.broken * b.broken * (3 - 2 * b.broken);
  const at: V3 = part ? [s.at[0] + part * (open * 5 + air * b.w * 0.34), s.at[1] - (part > 0 ? air * b.h * 0.22 : 0), s.at[2]] : s.at;
  const turn: V3 = part ? [s.turn[0], s.turn[1] + part * air * 0.5, s.turn[2] + part * (open * 0.1 + air * 0.55)] : s.turn;
  const [r, d, o] = basis(turn);
  const eye: V3 = [c.x - at[0], c.y - at[1], c.f - at[2]];
  const front = o[0] * eye[0] + o[1] * eye[1] + o[2] * eye[2] >= 0;
  const lit = Math.abs(o[0] * LIGHT[0] + o[1] * LIGHT[1] + o[2] * LIGHT[2]);
  const face = lerp(1, clamp(0.5 + 0.75 * lit, 0.45, 1.05), s.slab);
  const side = clamp(0.1 + 0.2 * Math.abs(d[1] * LIGHT[1] + d[2] * LIGHT[2]), 0.1, 0.3);
  const thick = b.h * 0.22 * s.slab;
  const n = s.slab > 0.02 ? LAYERS : 0;
  const far = project(c, at)[2] < 0.8 ? 1 : 0;
  const ends = part < 0 ? ([0, CUT[0], CUT[1], 0] as const) : part > 0 ? ([CUT[0], 1, 1, CUT[1]] as const) : ([0, 1, 1, 0] as const);
  const corner = (u: number, v: number, z: number): V3 => {
    const [x, y] = [(u - 0.5) * b.w, (v - 0.5) * b.h];
    return [at[0] + r[0] * x + d[0] * y + o[0] * z, at[1] + r[1] * x + d[1] * y + o[1] * z, at[2] + r[2] * x + d[2] * y + o[2] * z];
  };
  for (let i = n; i >= 0; i--) {
    const k = front ? i : n - i;
    const z = n ? -thick * (k / n) : 0;
    const outer = i === 0;
    const t = outer ? face : side * (0.8 + 0.35 * (1 - i / Math.max(1, n)));
    const tint: Tint = outer ? [t, t, t * 0.985, s.alpha] : [t, t * 0.99, t * 0.92, s.alpha];
    boards.quad(corner(ends[0], 0, z), corner(ends[1], 0, z), corner(ends[2], 1, z), corner(ends[3], 1, z), [b.l.u, b.l.v, b.l.uw, b.l.vh], tint, far, ends);
  }
}
