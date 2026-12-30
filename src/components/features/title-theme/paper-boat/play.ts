/** The evening: when a boat comes, when the rain thickens, what a hand does. Pure: the runner feeds it time and gestures and draws what it holds. */
import { afloat, createBoat, enter, HALF_LONG, shoulder, soak, stepBoat, surfaceAt, touches, type Boat, type Water } from "./boat";
import { bankY, ground, laneAt, project, type Brook } from "./brook";
import { createCurrent, flowAt, stepCurrent, stir, type Flow, type Leg } from "./current";
import { PAPERS } from "./papers";
import { PAGE_FALL, pageFall } from "./pose";
import { CALM, createPool, press, standIn, stepPool } from "./waves";
import { between, clamp, lerp, type Rng } from "../kit";

export interface Leaf {
  x: number;
  d: number;
  turn: number;
  spin: number;
  size: number;
  curl: number;
  tone: number;
}
export interface Bubble {
  x: number;
  d: number;
  r: number;
  age: number;
  life: number;
}
/** Splashed drops, 8 numbers each (x, h, d, born; vx, vh, vd, size): the shader flies them. */
export interface Spray {
  data: Float32Array;
  next: number;
  /** Changed since it was last sent. */
  fresh: boolean;
  until: number;
}
export const MOST_DROPS = 192;

export interface Play {
  water: Water;
  boats: Boat[];
  leaves: Leaf[];
  bubbles: Bubble[];
  spray: Spray;
  /** 0..1, where it goes, how fast, and when it turns again. */
  rain: { now: number; to: number; pace: number; next: number };
  /** Seconds till a boat comes by itself, once none is in sight. */
  nextBoat: number;
  /** What the visitor started so far. */
  goes: number;
  coming: { at: number; paper: number; size: number; d: number }[];
  held: Boat | null;
  rng: Rng;
  dripAt: number;
  /** Time the surface still has to catch up. */
  owed: number;
}

const SOAK = 27;
const SURFACE_STEP = 1 / 30;
const flow: Flow = { x: 0, d: 0 };

export function createPlay(brook: Brook, legs: readonly Leg[], rng: Rng): Play {
  const left = ground(brook, -brook.unit * 1.6, brook.foot).x;
  const nearest = ground(brook, 0, brook.bank.end).d;
  const back = brook.far * 0.62;
  const wide = ground(brook, brook.width, project(brook, 0, 0, back).y);
  const pool = createPool({ x0: left, x1: Math.max(wide.x, brook.width) + brook.unit * 0.3, d0: back, d1: nearest + brook.unit * 0.25 }, brook.phone ? 3600 : 6400);
  standIn(pool, legs);
  const water: Water = { brook, pool, current: createCurrent(brook, legs), time: 20 };
  const p: Play = {
    water, boats: [], leaves: [], bubbles: [], held: null, rng, goes: 0, coming: [], dripAt: 0, owed: 0,
    spray: { data: new Float32Array(MOST_DROPS * 8).fill(-1e4), next: 0, fresh: true, until: 0 },
    rain: { now: 0.62, to: 0.62, pace: 0.2, next: between(rng, 5, 9) },
    nextBoat: 0,
  };
  for (let i = 0; i < 90; i++) stepCurrent(water.current, brook, 1 / 15, rng);
  const [from, to] = [0, brook.width];
  for (let i = 0; i < (brook.phone ? 4 : 8); i++) p.leaves.push(newLeaf(p, between(rng, from, to)));
  // The first is on its way already.
  const right = brook.ink.left + brook.ink.width;
  const x = right + brook.unit * (brook.phone ? 0.2 : 0.75);
  p.boats.push(createBoat({ x, d: laneAt(brook, x) + brook.unit * 0.1, unit: brook.unit, yaw: 0.22, vx: brook.speed * 0.8, wet: 0.16 }));
  return p;
}

const lineAcross = (b: Brook, rng: Rng, X: number) => laneAt(b, X) + (rng() + rng() - 1) * b.unit * (b.phone ? 0.7 : 1.05);
const newLeaf = (p: Play, x: number): Leaf => {
  const b = p.water.brook;
  return { x, d: lineAcross(b, p.rng, x), turn: p.rng() * 6.28, spin: 0, size: b.unit * between(p.rng, 0.09, 0.16), curl: between(p.rng, 0.4, 1.3), tone: p.rng() };
};

/** The last screen x where a boat is in plain sight: what stands in the picture hides it further on. */
export const lastSeen = (b: Brook): number => (b.picture && !b.phone ? Math.max(b.drop.to + b.unit * 0.9, b.width * 0.42) : b.width);
export const inSight = (p: Play, b: Boat): boolean => {
  const at = project(p.water.brook, b.x, 0, b.d);
  return at.x > -b.unit * 0.4 && at.x < lastSeen(p.water.brook);
};

function launch(p: Play, paper: number, size: number, d: number, wet: number): void {
  const b = p.water.brook;
  const unit = b.unit * size;
  const x = ground(b, 0, project(b, 0, 0, d).y).x - unit * (HALF_LONG + 0.12);
  p.boats.push(createBoat({ x, d, unit, paper, wet, yaw: between(p.rng, -0.35, 0.35), vx: b.speed * 0.8, wy: between(p.rng, -0.3, 0.3) }));
}

/** A new page out of the dark over the water, down to where it folds itself. */
export function newPage(p: Play, screenX: number): Boat {
  const b = p.water.brook;
  // Where the hand is, unless a boat will be there by the time it lands.
  const { from, to } = b.drop;
  const room = (x: number) => Math.min(...p.boats.map((o) => Math.abs(project(b, o.x + b.speed * 3.2, 0, o.d).x - x)), b.unit * 2.2);
  const x0 = [clamp(screenX, from, to), from, lerp(from, to, 0.35), lerp(from, to, 0.7), to].reduce((best, x) => (room(x) > room(best) + 1 ? x : best));
  let d = laneAt(b, x0);
  const X = b.cam.x + ((x0 - b.cam.x) * (b.cam.reach - d)) / b.cam.reach;
  d = laneAt(b, X);
  // No room anywhere: behind the boat that is in the way.
  const inWay = p.boats.find((o) => Math.abs(o.x + b.speed * 3.2 - X) < b.unit * 1.5 && Math.abs(o.d - d) < b.unit * 0.6);
  if (inWay) d = inWay.d - b.unit * 0.65;
  const h = b.unit * 1.32;
  const boat = createBoat({ x: X, d, unit: b.unit, paper: 0, mode: "falling-page", yaw: 0.12, h: 0 });
  // From over the top edge, whatever the hero's height.
  const top = b.cam.rise - (-1.3 * b.unit - b.cam.y) / project(b, X, 0, d).s;
  // On its way down `hand.d` holds the height it came from.
  boat.hand = { x: X, d: top, h };
  boat.h = top;
  p.boats.push(boat);
  return boat;
}

/** `wide` = how far round the middle the drops start, units: a hull throws them from its sides. */
export function splash(p: Play, x: number, d: number, hard: number, wide = 0.08): void {
  const { brook, pool, current } = p.water;
  const u = brook.unit;
  press(pool, x, d, u * 0.24, -560 * hard * (u / 104));
  stir(current, { x, d, vx: 0, vd: 0, out: brook.speed * 1.9 * hard, r: u * 1.15 });
  const n = Math.round(10 + 22 * hard);
  for (let i = 0; i < n; i++) {
    const a = ((i + p.rng()) / n) * 6.283;
    const out = u * between(p.rng, 0.25, 1.1) * hard;
    throwDrop(p, x + Math.cos(a) * u * wide * 1.6, 1, d + Math.sin(a) * u * wide, Math.cos(a) * out, u * between(p.rng, 1.1, 3.6) * (0.45 + 0.55 * hard), Math.sin(a) * out * 0.8, between(p.rng, 0.5, 1.5) ** 1.4);
  }
  for (let i = 0; i < 3; i++) if (p.bubbles.length < 14) p.bubbles.push({ x: x + between(p.rng, -0.2, 0.2) * u, d: d + between(p.rng, -0.15, 0.15) * u, r: u * between(p.rng, 0.014, 0.034), age: -between(p.rng, 0.1, 0.4), life: between(p.rng, 1.2, 3.6) });
}

function throwDrop(p: Play, x: number, h: number, d: number, vx: number, vh: number, vd: number, size: number): void {
  const s = p.spray;
  s.data.set([x, h, d, p.water.time, vx, vh, vd, size * Math.max(0.6, p.water.brook.unit / 104)], s.next * 8);
  s.next = (s.next + 1) % MOST_DROPS;
  s.fresh = true;
  s.until = p.water.time + 2;
}

/** The water a point of the screen means (a little over the far edge still counts). */
export function waterAt(p: Play, x: number, y: number): { x: number; d: number } | null {
  const b = p.water.brook;
  const far = project(b, 0, 0, b.far * 0.4).y;
  if (y < b.cam.y - (b.phone ? 24 : 30) || y > bankY(b, x) + 4) return null;
  return ground(b, x, Math.max(y, far));
}
export const boatAt = (p: Play, x: number, y: number, more: number): Boat | null => p.boats.find((b) => (b.mode === "afloat" || b.mode === "held") && touches(b, p.water.brook, { x, y }, more)) ?? null;

/** A click or tap. False when it was not on the water. */
export function touchWater(p: Play, x: number, y: number): boolean {
  const at = waterAt(p, x, y);
  if (!at) return false;
  p.goes++;
  splash(p, at.x, at.d, 1);
  for (const b of p.boats) if (b.mode === "afloat" && Math.hypot(b.x - at.x, b.d - at.d) < b.unit * 1.4) b.wet = Math.min(1, b.wet + 0.14);
  const turn = p.goes % 3;
  if (turn === 0) callFleet(p);
  else if (turn === 2 || !p.boats.some((b) => inSight(p, b))) {
    if (!p.boats.some((b) => b.mode === "falling-page" || b.mode === "folding")) newPage(p, x);
  }
  return true;
}

/** A whole class's boats, each from its own paper. */
export function callFleet(p: Play): void {
  if (p.coming.length) return;
  const b = p.water.brook;
  const n = b.phone ? 6 : 8;
  let at = 0.1;
  for (let i = 0; i < n; i++) {
    const d = b.lane.a + (((i * 5) % n) / (n - 1) - 0.82) * b.unit * 1.45;
    p.coming.push({ at, paper: i % PAPERS.length, size: between(p.rng, 0.58, 0.74), d });
    // About a hull and a half apart at the pace of the stream.
    at += (between(p.rng, 0.75, 1.35) * b.unit) / b.speed;
  }
  Object.assign(p.rain, { to: 1, pace: 0.5, next: 11 });
}

export function lift(p: Play, b: Boat, x: number, y: number): void {
  if (b.mode === "held") return;
  p.held = b;
  enter(b, "held");
  drag(p, x, y, 0);
  b.hand = { x: b.x, d: b.d, h: b.unit * 0.34 };
}

/** The hand moves over the water; the boat hangs under it. `up` = how high it is held, units. */
export function drag(p: Play, x: number, y: number, up = 0.42): void {
  const b = p.held;
  if (!b) return;
  const brook = p.water.brook;
  const lifted = b.unit * up;
  const nearest = ground(brook, x, bankY(brook, x) - b.unit * 0.12).d;
  const farthest = brook.far * 0.36;
  const spot = ground(brook, x, y + b.unit * 0.2, lifted);
  const d = clamp(spot.d, farthest, nearest);
  const s = brook.cam.reach / (brook.cam.reach - d);
  // Past the far or near end of the water it goes on rising with the hand.
  const h = clamp(brook.cam.rise - (y + b.unit * 0.2 - brook.cam.y) / s, b.unit * 0.12, b.unit * 2.2);
  b.hand = { x: brook.cam.x + (x - brook.cam.x) / s, d, h };
}

export function letGo(p: Play): void {
  const b = p.held;
  p.held = null;
  if (!b) return;
  enter(b, "afloat");
  b.vx = clamp(b.vx, -520, 520);
  b.vd = clamp(b.vd, -260, 260);
}

/** A finger in the water, px and px/s on the screen. */
export function wade(p: Play, x: number, y: number, vx: number, vy: number, dt: number): boolean {
  const at = waterAt(p, x, y);
  const speed = Math.hypot(vx, vy);
  if (!at || speed < 12) return false;
  const b = p.water.brook;
  const s = b.cam.reach / (b.cam.reach - at.d);
  const k = Math.min(1, 420 / speed);
  const [wx, wd] = [(vx * k) / s, (vy * k * 1.8) / s];
  const u = b.unit;
  const l = Math.hypot(wx, wd) || 1;
  const push = Math.min(speed, 420) * dt * 4.4;
  press(p.water.pool, at.x + (wx / l) * u * 0.1, at.d + (wd / l) * u * 0.1, u * 0.12, push);
  press(p.water.pool, at.x - (wx / l) * u * 0.12, at.d - (wd / l) * u * 0.12, u * 0.12, -push);
  const last = p.water.current.stirs.at(-1);
  if (last && last.out === 0 && last.left > 0.9) Object.assign(last, { x: at.x, d: at.d, vx: lerp(last.vx, wx * 0.8, 0.4), vd: lerp(last.vd, wd * 0.8, 0.4), left: 1 });
  else stir(p.water.current, { x: at.x, d: at.d, vx: wx * 0.8, vd: wd * 0.8, out: 0, r: u * 0.62 });
  return true;
}

function drip(p: Play, b: Boat): void {
  const t = b.t;
  if (t > 3 || p.water.time < p.dripAt) return;
  p.dripAt = p.water.time + 0.02 + t * t * 0.09;
  const at = between(p.rng, -0.45, 0.45) * b.unit;
  throwDrop(p, b.x + Math.cos(b.yaw) * at, b.h - b.unit * 0.05, b.d + Math.sin(b.yaw) * at, b.vx * 0.5, Math.min(0, b.vh * 0.5), b.vd * 0.5, between(p.rng, 0.8, 1.7));
}

/** One step of `dt` (1/60 s or less). */
export function stepPlay(p: Play, dt: number): void {
  const { water, rng, rain } = p;
  const { brook, current, pool } = water;
  water.time += dt;
  if ((rain.next -= dt) < 0) Object.assign(rain, { to: rain.to > 0.6 ? between(rng, 0.22, 0.5) : between(rng, 0.7, 1), pace: between(rng, 0.12, 0.4), next: between(rng, 5, 15) });
  rain.now += clamp(rain.to - rain.now, -rain.pace * dt, rain.pace * dt);
  stepCurrent(current, brook, dt, rng);

  for (const c of p.coming) c.at -= dt;
  while (p.coming.length && p.coming[0].at <= 0) {
    const c = p.coming.shift();
    if (c) launch(p, c.paper, c.size, c.d, between(rng, 0, 0.35));
  }
  if (p.coming.length === 0 && !p.boats.some((b) => b.mode !== "page" && inSight(p, b)) && (p.nextBoat -= dt) < 0) {
    p.nextBoat = between(rng, 2, 8);
    // Some have come a long way already.
    launch(p, 0, 1, brook.lane.a + between(rng, 0.1, 0.55) * brook.unit * (rng() < 0.3 ? -1 : 1), rng() < 0.45 ? between(rng, 0.46, 0.64) : between(rng, 0.04, 0.2));
  }

  for (const b of p.boats) {
    if (b.mode === "falling-page") {
      const before = b.h;
      b.t += dt;
      b.h = b.hand.h + (b.hand.d - b.hand.h) * pageFall(b.t).up;
      b.vh = (b.h - before) / dt;
      if (b.t >= PAGE_FALL) {
        enter(b, "folding");
        b.hand.h = brook.unit * 0.98;
      }
      continue;
    }
    stepBoat(b, water, dt);
    if (b.mode === "held") drip(p, b);
    soak(b, dt, rain.now, SOAK);
    if (b.hit > 90) {
      splash(p, b.x, b.d, clamp(b.hit / 520, 0.25, 1) * (b.unit / brook.unit), 0.34);
      b.wet = Math.min(1, b.wet + 0.05);
    }
    // It holds till it is past the letters, where there is room for a sheet.
    if (b.mode === "afloat" && b.wet >= 1 && b.h < 4 && b.t > 1 && b.x > brook.ink.left + brook.ink.width + brook.unit * 0.8) enter(b, "opening");
    if (project(brook, b.x, 0, b.d).x > brook.width + b.unit * (b.mode === "page" ? 2.4 : 1.8)) b.gone = true;
  }
  for (let i = 0; i < p.boats.length; i++) for (let j = i + 1; j < p.boats.length; j++) if (afloat(p.boats[i]) && afloat(p.boats[j])) shoulder(p.boats[i], p.boats[j]);
  if (p.boats.some((b) => b.gone)) p.boats = p.boats.filter((b) => !b.gone);

  for (const l of p.leaves) {
    flowAt(current, brook, l.x, l.d, flow);
    const [vx, vd] = [flow.x, flow.d];
    l.x += vx * dt;
    l.d += vd * dt;
    // The water beside it runs at another speed: that is what turns it.
    flowAt(current, brook, l.x, l.d + 6, flow);
    l.spin += ((vx - flow.x) / 12 - l.spin) * dt * 1.6;
    l.turn += l.spin * dt;
    for (const b of p.boats) {
      if (!afloat(b)) continue;
      const [dx, dd] = [l.x - b.x, l.d - b.d];
      const [along, across] = [dx * Math.cos(b.yaw) + dd * Math.sin(b.yaw), -dx * Math.sin(b.yaw) + dd * Math.cos(b.yaw)];
      const half = b.unit * 0.34 * (1 - Math.min(1, Math.abs(along) / (b.unit * 0.95))) + l.size * 0.5;
      if (Math.abs(across) < half && Math.abs(along) < b.unit) {
        const k = (half - Math.abs(across)) * Math.min(1, dt * 9) * Math.sign(across || 1);
        l.x -= Math.sin(b.yaw) * k;
        l.d += Math.cos(b.yaw) * k;
      }
    }
    if (project(brook, l.x, 0, l.d).x > brook.width + 40) Object.assign(l, newLeaf(p, ground(brook, -30, brook.foot).x));
  }
  for (const b of p.bubbles) {
    b.age += dt;
    flowAt(current, brook, b.x, b.d, flow);
    b.x += flow.x * dt;
    b.d += flow.d * dt;
  }
  if (p.bubbles.some((b) => b.age > b.life)) p.bubbles = p.bubbles.filter((b) => b.age <= b.life);
  if (p.bubbles.length < 10 && rng() < dt * 1.6 * rain.now) {
    const leg = current.legs[Math.floor(rng() * current.legs.length)];
    const x = leg ? leg.x + leg.r * 1.6 : between(rng, 0, brook.width * 0.5);
    p.bubbles.push({ x, d: between(rng, -0.12, 0.12) * brook.unit, r: brook.unit * between(rng, 0.014, 0.036), age: 0, life: between(rng, 1.4, 4.4) });
  }
  // The surface moves at half the pace of the boats: they ride it on springs, so it does not show.
  p.owed = pool.stir > CALM ? p.owed + dt : 0;
  if (p.owed >= SURFACE_STEP * 0.99) {
    p.owed = 0;
    stepPool(pool, SURFACE_STEP, brook.unit * 1.15, brook.speed * 0.72);
  }
}

/** The height of the water under a leaf or a bubble. */
export const floatAt = (p: Play, x: number, d: number): number => surfaceAt(p.water, x, d);
