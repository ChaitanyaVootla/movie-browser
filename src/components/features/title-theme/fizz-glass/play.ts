/** The glass in the hand: where it is, how the water swings in it, what the tablets do, what boils over. Pure: units of the glass, seconds. */
import { clamp, createRng, smoothstep, stepSpring, type Rng, type Spring } from "../kit";
import { bubble, createBeads, drop, type Beads } from "./beads";
import { FLOOR, HEIGHT, LEVEL, inner } from "./shape";
import { createHeap, hop, left, rollIn, stepAir, stepRoll, stepWater, type Tablet, type Vec } from "./tablets";

/** How long the great boil lasts, from the first froth to clear water. */
export const BOIL = 7.6;
const WAVE = 1.95;

export interface Setup {
  side: -1 | 1;
  /** How far it may be carried left and right. */
  reach: [number, number];
  phone: boolean;
  /** Units of counter beside the glass for the tablets. */
  room: number;
  every: number;
}

export interface Play {
  s: Setup;
  random: Rng;
  time: number;
  x: Spring;
  lift: Spring;
  lean: Spring;
  /** The water's slope to the right and to the visitor, and its bend. */
  swing: Spring;
  roll: Spring;
  bend: Spring;
  level: number;
  /** Rings on the water. */
  ripple: number;
  milk: number;
  /** 0..1 how hard it fizzes now, and how much of that is still to be seen. */
  fizz: number;
  raft: number;
  head: number;
  tablets: Tablet[];
  beads: Beads;
  held: { x: number; y: number } | null;
  hand: { x: number; y: number };
  touched: number;
  goes: number;
  started: boolean;
  nextStir: number;
  /** When the great boil began; -1 = not now. */
  boil: number;
  spat: number;
  /** The gold ring at the bottom: 0 not there, 1 there. */
  ring: number;
  debt: number;
  mist: number;
  wasX: number;
}

export function createPlay(s: Setup, seed: number): Play {
  const random = createRng(seed);
  const spring = (): Spring => ({ x: 0, v: 0 });
  return {
    s, random, time: 0, x: spring(), lift: spring(), lean: spring(), swing: spring(), roll: spring(), bend: spring(), level: LEVEL, ripple: 0, milk: 0, fizz: 0, raft: 0.16, head: 0,
    tablets: createHeap(s.side, random, s.room), beads: createBeads(s.phone ? 1300 : 3600, random), held: null, hand: { x: 0, y: 0 }, touched: -99, goes: 0, started: false,
    nextStir: 0, boil: -1, spat: 0, ring: 0, debt: 0, mist: 0, wasX: 0,
  };
}

const lying = (p: Play) => p.tablets.filter((t) => t.mode === "lie").sort((a, b) => b.p[1] - a.p[1] || Math.abs(a.p[0]) - Math.abs(b.p[0]));
const at = (p: Play, v: Vec): Vec => [v[0] + p.x.x, v[1] + p.lift.x, v[2]];

/** One more of the visitor's goes: one tablet, then one that meets the rim and one after it, then all of them. */
export function go(p: Play): boolean {
  if (p.boil >= 0 || p.tablets.some((t) => t.mode === "roll")) return stir(p, 0.05);
  const heap = lying(p);
  if (!heap.length) return stir(p, 0.05);
  p.touched = p.time;
  p.started = true;
  const step = p.goes % 3;
  p.goes++;
  if (step === 0) hop(heap[0], 0, { slot: [0.16 * p.s.side, 0, 0.2], life: 8.5 }, p.random);
  if (step === 1) {
    hop(heap[0], 0, { rim: true, slot: [-0.24, 0, 0.1], life: 8 }, p.random);
    if (heap[1]) hop(heap[1], 0.62, { slot: [0.3, 0, -0.12], life: 7 }, p.random);
  }
  if (step === 2) {
    heap.forEach((t, i) => {
      const a = i * 2.4;
      const r = i === 0 ? 0 : 0.34;
      hop(t, i * 0.075 + 0.05 * p.random(), { slot: [Math.cos(a) * r, Math.floor(i / 4) * 0.17, Math.sin(a) * r], life: 4.6 + p.random() * 1.6 }, p.random);
    });
    p.boil = p.time + 1.75;
    p.spat = 0;
  }
  return true;
}

/** A thump somewhere in the house: rings on the water, a few bubbles let go. */
export function stir(p: Play, strength = 0.03): boolean {
  p.ripple = Math.max(p.ripple, strength);
  const n = Math.round(6 + 200 * strength);
  for (let i = 0; i < n; i++) {
    const a = p.random() * Math.PI * 2;
    const y = FLOOR + 0.05 + p.random() ** 2 * 1.2;
    const r = inner(y) * (0.35 + 0.6 * p.random());
    bubble(p.beads, p.time + p.random() * 0.9, [Math.cos(a) * r, y, Math.sin(a) * r], 0.02, p.random, 1.1);
  }
  return true;
}

export function press(p: Play, x: number, y: number): void {
  p.held = { x: x - p.x.x, y: y - p.lift.x };
  p.hand = { x, y };
  p.touched = p.time;
  p.started = true;
}
export function drag(p: Play, x: number, y: number): void {
  p.hand = { x, y };
  p.touched = p.time;
}
/** Let go: it keeps what the hand gave it (units per second). */
export function letGo(p: Play, vx: number): void {
  if (!p.held) return;
  p.held = null;
  p.touched = p.time;
  p.x.v = clamp(p.x.v * 0.4 + vx * 0.7, -16, 16);
}
/** A quick stroke of the bare pointer over it: a shove. */
export function shove(p: Play, vx: number): void {
  p.x.v = clamp(p.x.v + vx, -5, 5);
  p.touched = p.time;
}

/** Soft ends: past them the arm grows heavy. */
const soft = (v: number, low: number, high: number) => (v > high ? high + 0.22 * (1 - Math.exp(-(v - high) * 1.6)) : v < low ? low - 0.22 * (1 - Math.exp((v - low) * 1.6)) : v);

function stepGlass(p: Play, dt: number): void {
  const before = p.x.v;
  const away = Math.abs(p.x.x);
  if (p.held) {
    const [low, high] = p.s.reach;
    stepSpring(p.x, soft(p.hand.x - p.held.x, low, high), dt, 2.9, 0.62);
    stepSpring(p.lift, 0.36 + clamp(p.hand.y - p.held.y, 0, 0.5), dt, 2.6, 0.75);
  } else {
    stepSpring(p.x, 0, dt, away > 0.3 || p.lift.x > 0.05 ? 1.25 : 1.7, 0.78);
    const over = away > 0.24 ? Math.min(0.36, p.lift.x + 0.02) : 0;
    if (away > 0.24 && p.lift.x > 0.02) stepSpring(p.lift, over, dt, 2, 0.9);
    else if (p.lift.x > 0 || p.lift.v > 0) {
      p.lift.v -= 13 * dt;
      p.lift.x += p.lift.v * dt;
      if (p.lift.x <= 0) {
        // Down on the counter: glass on stone.
        const hit = -p.lift.v;
        p.lift.x = 0;
        p.lift.v = hit > 1.4 ? hit * 0.16 : 0;
        if (hit > 0.5) {
          p.ripple = Math.max(p.ripple, Math.min(0.11, hit * 0.035));
          p.bend.v += hit * 0.35;
          p.lean.v += (p.random() - 0.5) * hit * 0.25;
        }
      }
    } else p.lift.v = 0;
  }
  // Never through what lies beside it.
  if (p.lift.x < 0.2) p.x.x = clamp(p.x.x, -0.26, 0.26);
  const push = clamp((p.x.v - before) / Math.max(dt, 1e-3), -90, 90);
  const up = p.lift.x > 0.03 ? 1 : 0;
  stepSpring(p.lean, up * clamp(-p.x.v * 0.05, -0.27, 0.27), dt, 2.1, 0.42);
  if (!up) p.lean.x = clamp(p.lean.x, -0.05, 0.05);
  // The water stays where it was, then it comes back.
  stepSpring(p.swing, clamp(-push / 30, -1.35, 1.35) - Math.tan(p.lean.x), dt, WAVE, 0.05);
  stepSpring(p.roll, p.lean.v * 0.03 * Math.sin(p.time * 3), dt, WAVE * 1.03, 0.055);
  stepSpring(p.bend, 0, dt, 3.1, 0.09);
  p.bend.v += Math.abs(push) * dt * 0.02 * Math.sign(p.swing.x || 1);
  p.swing.x = clamp(p.swing.x, -1.2, 1.2);
  p.bend.x = clamp(p.bend.x, -0.3, 0.3);
  // Over the rim.
  const wall = inner(HEIGHT);
  const high = p.level + Math.abs(p.swing.x) * wall + Math.max(0, p.bend.x);
  if (high > HEIGHT - 0.12) {
    const n = Math.min(9, 2 + Math.round((high - HEIGHT + 0.12) * 26));
    const s = Math.sign(p.swing.x);
    for (let i = 0; i < n; i++) {
      const a = (p.random() - 0.5) * 1.5;
      const q = at(p, [s * Math.cos(a) * wall, HEIGHT + 0.05, Math.sin(a) * wall]);
      drop(p.beads, p.time, q, [p.x.v * 0.35 + s * (0.8 + 2.6 * p.random()), 1.4 + 4.4 * p.random(), Math.sin(a) * 1.6], 0.012 + 0.045 * p.random() ** 2, p.random);
    }
    p.level = Math.max(LEVEL - 0.35, p.level - 0.006 * n);
  }
}

function splash(p: Play, t: Tablet, strength: number): void {
  p.ripple = Math.max(p.ripple, 0.10 * strength);
  p.bend.v += 1.1 * strength;
  p.swing.v += -t.v[0] * 0.35;
  const y = p.level + p.swing.x * t.p[0];
  const n = Math.round(30 * strength);
  for (let i = 0; i < n; i++) {
    const a = p.random() * Math.PI * 2;
    const out = 0.3 + 1.1 * p.random();
    drop(p.beads, p.time, at(p, [t.p[0] + Math.cos(a) * 0.3, y + 0.04, t.p[2] + Math.sin(a) * 0.2]), [Math.cos(a) * out, 3.4 + 5.2 * p.random() ** 1.6, Math.sin(a) * out * 0.8], 0.009 + 0.034 * p.random() ** 2.4, p.random);
  }
  for (let i = 0; i < 46 * strength; i++) bubble(p.beads, p.time + 0.12 * p.random(), [t.p[0] + (p.random() - 0.5) * 0.6, y - 0.1 - 0.7 * p.random(), t.p[2] + (p.random() - 0.5) * 0.5], 0.05, p.random, 1.35);
}

function stepFizz(p: Play, dt: number): void {
  let amount = 0;
  let rate = 0;
  for (const t of p.tablets) {
    if (t.mode !== "water") continue;
    const k = left(t);
    amount += k;
    rate += 400 * k + 60;
  }
  p.debt += dt * Math.min(rate, 1000) * (p.s.phone ? 0.5 : 1);
  const wet = p.tablets.filter((t) => t.mode === "water");
  for (; p.debt > 1; p.debt--) {
    const t = wet[Math.floor(p.random() * wet.length)];
    if (!t) {
      p.debt = 0;
      break;
    }
    const a = p.random() * Math.PI * 2;
    const r = t.r * Math.sqrt(0.25 + 0.75 * p.random());
    bubble(p.beads, p.time, [t.p[0] + Math.cos(a) * r, t.p[1] + t.h * 0.6, t.p[2] + Math.sin(a) * r * 0.9], 0.03 + 0.13 * p.random(), p.random);
  }
  const f = Math.min(1, amount * 0.62);
  p.fizz += (f - p.fizz) * Math.min(1, dt * (f > p.fizz ? 2.4 : 1.1));
  p.raft += (0.16 + 0.84 * Math.min(1, amount * 0.9) - p.raft) * Math.min(1, dt * (amount > 0 ? 0.9 : 0.75));
  p.milk += ((amount > 0 ? Math.min(0.34, 0.09 + amount * 0.055) : 0) - p.milk) * Math.min(1, dt * (amount > 0 ? 0.35 : 0.6));
  // The fine spray over the water that catches the light.
  p.mist += dt * p.fizz * (p.s.phone ? 26 : 52);
  for (; p.mist > 1; p.mist--) {
    const a = p.random() * Math.PI * 2;
    const r = inner(p.level) * 0.85 * Math.sqrt(p.random());
    const x = Math.cos(a) * r;
    drop(p.beads, p.time, at(p, [x, p.level + p.swing.x * x + p.head, Math.sin(a) * r]), [(p.random() - 0.5) * 0.9, 2.2 + 4.6 * p.random() ** 1.7, (p.random() - 0.5) * 0.7], 0.0045 + 0.007 * p.random(), p.random);
  }
}

/** The great boil at `t` seconds: how thick the head in the glass is, how far it stands over the rim, how far it ran down, how much of it is not broken open yet. */
export function boilAt(t: number): { head: number; over: number; run: number; level: number; whole: number } {
  if (t < 0 || t > BOIL) return { head: 0, over: 0, run: 0, level: 0, whole: 1 };
  const up = smoothstep(0, 0.85, t);
  const down = 1 - smoothstep(3.5, 6.1, t);
  const over = smoothstep(0.6, 1.5, t) * (1 - 0.9 * smoothstep(3.0, 5.4, t)) * (1 - smoothstep(5.4, 5.8, t)) * (1 + 0.10 * Math.sin(t * 7) * (1 - smoothstep(2.4, 3.4, t)));
  return { head: 1.35 * up * down, over: Math.max(0, over), run: smoothstep(0.95, 3.1, t) * 1.15 * (1 - 0.25 * smoothstep(4, 5.4, t)), level: -0.34 * smoothstep(1, 3, t) * (1 - smoothstep(5.4, BOIL, t)), whole: 1 - smoothstep(3.3, 5.75, t) };
}

function stepBoil(p: Play, dt: number): void {
  if (p.boil < 0) {
    p.head += (0.055 * p.fizz * smoothstep(0.35, 1, p.fizz) - p.head) * Math.min(1, dt * 1.6);
    return;
  }
  const t = p.time - p.boil;
  const b = boilAt(t);
  p.head = Math.max(b.head, p.head - dt * 0.4);
  // The fountain: three pushes, the second the highest.
  const jet = Math.max(smoothstep(0.55, 0.75, t) * (1 - smoothstep(0.95, 1.2, t)) * 0.6, smoothstep(1.25, 1.45, t) * (1 - smoothstep(1.9, 2.25, t)), smoothstep(2.4, 2.55, t) * (1 - smoothstep(2.7, 3, t)) * 0.5);
  p.spat += dt * jet * (p.s.phone ? 260 : 620);
  for (; p.spat > 1; p.spat--) {
    const a = p.random() * Math.PI * 2;
    const r = 0.5 * Math.sqrt(p.random());
    const out = 0.2 + 1.5 * p.random() ** 1.5;
    drop(p.beads, p.time + dt * p.random(), at(p, [Math.cos(a) * r, HEIGHT + 0.2 + 0.7 * b.over, Math.sin(a) * r]), [Math.cos(a) * out, (4.5 + 4.2 * p.random()) * (0.55 + 0.5 * jet), Math.sin(a) * out], 0.008 + 0.036 * p.random() ** 3.2, p.random);
  }
  if (t > 2.6) p.ring = 1;
  if (t > BOIL) {
    p.boil = -1;
    p.tablets.forEach((q, i) => rollIn(q, 0.35 + i * 0.16, p.s.side * (6.5 + (i % 3) * 0.4)));
  }
}

export function stepPlay(p: Play, dt: number): void {
  p.time += dt;
  if (!p.started && p.time > 1.15) {
    p.started = true;
    const [first] = lying(p);
    if (first) hop(first, 0, { slot: [0.16 * p.s.side, 0, 0.2], life: 8.5 }, p.random);
    p.nextStir = p.time + p.s.every;
  }
  stepGlass(p, dt);
  const slope = p.swing.x;
  for (const t of p.tablets) {
    if (t.mode === "ready" || t.mode === "air") {
      const was = t.v[1];
      const what = stepAir(t, dt, { x: p.x.x, lift: p.lift.x }, p.level + p.head);
      if (what === "splash") {
        t.v[1] = was * 0.3;
        splash(p, t, p.boil >= 0 ? 0.45 : 1);
      }
      if (what === "rim") {
        p.lean.v += 0.7 * p.s.side;
        p.ripple = Math.max(p.ripple, 0.05);
      }
    } else if (t.mode === "water") stepWater(t, dt, p.time, slope, p.level + slope * t.p[0], p.tablets);
    else if (t.mode === "roll") stepRoll(t, dt);
  }
  stepFizz(p, dt);
  stepBoil(p, dt);
  p.level += (LEVEL + (p.boil >= 0 ? boilAt(p.time - p.boil).level : 0) - p.level) * Math.min(1, dt * 0.8);
  p.ripple *= Math.exp(-dt * 1.7);
  if (p.ripple < 0.0006) p.ripple = 0;
  // With nothing left of the heap the next round comes by itself.
  if (p.boil < 0 && p.tablets.every((t) => t.mode === "gone")) p.tablets.forEach((q, i) => rollIn(q, 0.2 + i * 0.16, p.s.side * (6.5 + (i % 3) * 0.4)));
  if (p.started && !p.held && p.time > p.nextStir) {
    if (!busy(p)) stir(p, 0.022);
    p.nextStir = p.time + p.s.every * (0.8 + 0.7 * p.random());
  }
}

const calm = (s: Spring, a: number, b: number) => Math.abs(s.x) < a && Math.abs(s.v) < b;

/** Whether anything still moves. */
export function busy(p: Play): boolean {
  return (
    p.held !== null || p.boil >= 0 || p.time < p.beads.until || p.ripple > 0 || p.milk > 0.004 || p.fizz > 0.004 || Math.abs(p.raft - 0.16) > 0.012 || p.head > 0.002 ||
    p.tablets.some((t) => t.mode !== "lie" && t.mode !== "gone") || !calm(p.x, 0.002, 0.01) || p.lift.x > 0 || !calm(p.lean, 0.001, 0.01) || !calm(p.swing, 0.0025, 0.03) || !calm(p.bend, 0.002, 0.03) || Math.abs(p.level - LEVEL) > 0.004
  );
}

/** Seconds until something happens by itself. */
export const quietFor = (p: Play): number => Math.max(0.05, (p.started ? p.nextStir : 1.15) - p.time);
