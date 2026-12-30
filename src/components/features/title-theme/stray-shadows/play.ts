/** What happens: draughts, a hand, knocks on the wood and what comes back from the other side. Pure state, seconds and css px. */
import { between, clamp, smoothstep, type Point, type Rng } from "../kit";
import { shed, stepDust, trickle, type Mote } from "./dust";
import type { Scene } from "./layout";
import { allWrong, caught, createStrays, hold, order, plot, stepStrays, stirOne, type Light, type Strays } from "./stray";
import { createSwing, nudge, stepSwing, widthOf, wireOf, type Swing } from "./swing";

export interface Knock {
  x: number;
  y: number;
  age: number;
  /** Above 0 from our side, below 0 from the other. */
  force: number;
}
interface Due {
  at: number;
  act: () => void;
}
export interface Play {
  scene: Scene;
  rng: Rng;
  time: number;
  swing: Swing;
  strays: Strays;
  knocks: Knock[];
  motes: Mote[];
  due: Due[];
  /** Pointer over the wall: its own shadow fades in. */
  hand: { x: number; y: number; on: boolean; seen: number };
  goes: number;
  /** An answer is still to come: more knocks are only knocks. */
  waiting: boolean;
  /** The wire's glow and where it is going, 1 = as always. */
  power: number;
  powerTo: number;
  /** Per second. */
  powerBy: number;
  /** Daylight on the picture's wood, 1 = as in the picture. */
  day: number;
  /** All the shadows stand on the wrong side until somebody moves. */
  wrong: boolean;
  jolt: { x: number; v: number };
  nextPush: number;
  nextStir: number;
  held: boolean;
  every: number;
  sway: number;
  basic: number;
}

export function createPlay(scene: Scene, middles: readonly Point[], rng: Rng, o: { every: number; sway: number; stray: number }): Play {
  return {
    scene, rng, time: 0, swing: createSwing(scene.lamp), strays: createStrays(middles, o.stray), knocks: [], motes: [], due: [],
    hand: { x: 0, y: 0, on: false, seen: 0 }, goes: 0, waiting: false, power: 1, powerTo: 1, powerBy: 1, day: 1, wrong: false,
    jolt: { x: 0, v: 0 }, nextPush: 0.5, nextStir: 1e9, held: false, every: o.every, sway: o.sway, basic: o.stray,
  };
}

const later = (p: Play, seconds: number, act: () => void) => p.due.push({ at: p.time + seconds, act });
const unit = (p: Play) => p.scene.lamp.size / 45;

/** Air comes along the wall and takes the lamp with it. */
export function draught(p: Play, much = 1): void {
  const side = p.rng() < 0.5 ? -1 : 1;
  nudge(p.swing, side * p.sway * p.scene.lamp.size * much * between(p.rng, 0.8, 1.1), between(p.rng, 0.1, 0.2) * (p.rng() < 0.5 ? -1 : 1));
  plot(p.strays, p.rng, p.time, 14);
  if (p.rng() < 0.55 + p.strays.unrest) later(p, between(p.rng, 2.2, 4.5), () => hold(p.strays, p.rng, p.time, wireOf(p.swing)));
  p.nextPush = p.time + 14 + p.every * between(p.rng, 0.7, 1.4);
  p.nextStir = 1e9;
}

/** A knock at (x, y); from the other side when `inner`. Lamp, dust and letters feel it. */
export function knock(p: Play, x: number, y: number, hard: number, inner: boolean): void {
  p.knocks.unshift({ x, y, age: 0, force: inner ? -hard : hard });
  p.knocks.length = Math.min(p.knocks.length, 4);
  const lamp = wireOf(p.swing);
  const far = Math.hypot(x - lamp.x, y - lamp.y) / p.scene.lamp.size;
  const felt = hard / (1 + far * 0.16);
  const way = lamp.x >= x ? 1 : -1;
  p.swing.vx += way * 42 * unit(p) * felt;
  p.swing.vz += (inner ? 60 : 26) * unit(p) * felt;
  p.swing.bow.v += way * 60 * unit(p) * felt;
  p.swing.roll.v -= way * 0.5 * felt;
  p.swing.still = false;
  p.jolt.v += (inner ? 170 : 130) * felt * Math.min(1, unit(p) * 1.3);
  shed(p.motes, p.rng, x, y, hard * (inner ? 0.85 : 0.6), unit(p));
  // The nearest edge above lets its old dust go, a little later.
  const drop = x + between(p.rng, -40, 40) * unit(p);
  later(p, 0.12, () => trickle(p.motes, p.rng, drop, Math.max(4, y - between(p.rng, 26, 60) * unit(p)), unit(p)));
}

/** A place on the lit wood away from `from`. */
export function elsewhere(p: Play, from: Point): Point {
  const { ink, lamp, pic, phone } = p.scene;
  const right = pic.left + 0.3 * pic.width;
  const top = Math.max(phone ? 40 : 84, ink.top - (phone ? 120 : 130));
  const low = ink.top + ink.height * 0.4;
  let best: Point = { x: lamp.x, y: lamp.y };
  let far = -1;
  for (let i = 0; i < 9; i++) {
    const at = { x: between(p.rng, ink.left * 0.7, Math.max(ink.left + 60, right)), y: between(p.rng, top, low) };
    // Not too far from the lamp, or nobody sees it.
    const d = Math.hypot(at.x - from.x, at.y - from.y) - 0.75 * Math.max(0, Math.hypot(at.x - lamp.x, at.y - lamp.y) - lamp.size * 4.2);
    if (d > far) [best, far] = [at, d];
  }
  return best;
}

const bolder = (p: Play) => (p.strays.unrest = clamp(p.basic + 0.2 * p.goes, 0, 1));

/** Somebody knocks on the wood. What answers depends on how often they did. */
export function knockOn(p: Play, x: number, y: number): void {
  relent(p);
  knock(p, x, y, 1, false);
  if (p.waiting) return;
  p.waiting = true;
  const go = p.goes++;
  bolder(p);
  const over = (s: number) => later(p, s, () => (p.waiting = false));
  const here = () => (p.hand.on ? { x: p.hand.x, y: p.hand.y } : { x, y });
  if (go % 3 === 0) {
    const at = elsewhere(p, { x, y });
    const wait = between(p.rng, 1.15, 1.5);
    later(p, wait, () => knock(p, at.x, at.y, 0.8, true));
    later(p, wait + 0.36, () => knock(p, at.x + 3, at.y + 2, 1, true));
    over(wait + 1.3);
  } else if (go % 3 === 1) {
    // Something walks along behind the wall and stops where you are.
    const [a, b] = [elsewhere(p, { x, y }), here()];
    const wait = between(p.rng, 1.5, 1.9);
    [0, 0.5, 1].forEach((f, i) =>
      later(p, wait + i * 0.62, () => {
        const c = i === 2 ? here() : { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
        knock(p, c.x, c.y, 0.55 + 0.25 * i, true);
        if (i < 2) return;
        for (const s of p.strays.shades) order(s, { kind: "look", at: c }, p.time + between(p.rng, 1.5, 2.1), between(p.rng, 0.05, 0.3));
      }),
    );
    over(wait + 3.4);
  } else {
    // Nothing answers. The wire goes red and it is dark but for the light round him; then the light comes back.
    later(p, 0.9, () => glow(p, 0.035, 0.75));
    later(p, 3.7, () => {
      p.wrong = true;
      p.swing.vx *= 0.1;
      allWrong(p.strays, p.time, 30, p.scene.ink.height * 1.5);
    });
    later(p, 4, () => glow(p, 1, 0.4));
    later(p, 13, () => relent(p));
    over(7);
  }
}

function glow(p: Play, to: number, by: number): void {
  p.powerTo = to;
  p.powerBy = by;
}

/** Somebody moved: every shadow is where it belongs before one can be sure. */
export function relent(p: Play): void {
  // Not before there is light enough to have seen them.
  if (p.wrong && p.power < 0.72) return;
  if (caught(p.strays, p.rng)) p.nextStir = p.time + between(p.rng, 5, 9);
  if (p.wrong) {
    p.wrong = false;
    later(p, 0.5, () => draught(p, 0.6));
  }
}

export function handAt(p: Play, x: number, y: number, on: boolean): void {
  const far = Math.hypot(x - p.hand.x, y - p.hand.y);
  if (on && (!p.hand.on || far > 3)) relent(p);
  Object.assign(p.hand, { x, y, on });
  // The lamp leans away from who comes near.
  const { swing, scene } = p;
  const [dx, dy] = [swing.hang.x + swing.x - x, swing.hang.y + swing.y + scene.lamp.size * 0.6 - y];
  const near = on && !p.held ? smoothstep(3.4, 1.1, Math.hypot(dx, dy) / scene.lamp.size) : 0;
  swing.push.x = near * Math.sign(dx || 1) * swing.g * 0.055;
  swing.push.z = -near * swing.g * 0.02;
  if (near) swing.still = false;
}

export function grab(p: Play, x: number, y: number): void {
  p.held = true;
  p.swing.push = { x: 0, z: 0 };
  relent(p);
  pull(p, x, y);
}

export function pull(p: Play, x: number, y: number): void {
  const { reach, lamp } = p.scene;
  const [hx, hy] = [clamp(x, reach.left, reach.left + reach.width) - lamp.x, clamp(y, reach.top, reach.top + reach.height) - lamp.size * 0.62 - lamp.y];
  // As far as the cord goes.
  const r = Math.hypot(hx, hy + lamp.cord);
  const k = r > lamp.cord ? lamp.cord / r : 1;
  p.swing.hand = { x: hx * k, y: (hy + lamp.cord) * k - lamp.cord };
  p.swing.still = false;
}

export function letGo(p: Play): void {
  if (!p.held) return;
  p.held = false;
  p.swing.hand = null;
  const far = widthOf(p.swing);
  p.goes++;
  bolder(p);
  p.swing.vz += far * 0.32 * (p.rng() < 0.5 ? -1 : 1);
  p.swing.yaw.v += (p.rng() - 0.5) * 2;
  plot(p.strays, p.rng, p.time, 16);
  later(p, 1.6, () => hold(p.strays, p.rng, p.time, wireOf(p.swing)));
  p.nextPush = p.time + 20 + p.every;
}

export const lampOf = (p: Play): Light => wireOf(p.swing);

/** How far a hand's shadow lies from the hand: it is held before the wall as far as the letters are, and more. */
export function handShadow(p: Play): Point | null {
  if (!p.hand.on || p.held) return null;
  const lamp = lampOf(p);
  const k = 0.24;
  return { x: p.hand.x + (p.hand.x - lamp.x) * k, y: p.hand.y + (p.hand.y - lamp.y) * k };
}

/** One step. 2 = something large moves, 1 = slowly, 0 = nothing at all. */
export function stepPlay(p: Play, dt: number): 0 | 1 | 2 {
  p.time += dt;
  if (p.due.length) {
    const now = p.due.filter((d) => d.at <= p.time);
    if (now.length) {
      p.due = p.due.filter((d) => d.at > p.time);
      now.sort((a, b) => a.at - b.at).forEach((d) => d.act());
    }
  }
  const swinging = stepSwing(p.swing, dt, p.scene);
  if (p.time > p.nextPush && !p.held && !p.waiting && !p.wrong) draught(p);
  if (!swinging && !p.waiting && !p.wrong && p.nextStir > 1e8) p.nextStir = p.time + between(p.rng, 1.2, 2.6);
  if (p.time > p.nextStir && !p.waiting) {
    const long = stirOne(p.strays, p.rng, p.time, p.scene.lamp.size, lampOf(p));
    p.nextStir = p.time + long + between(p.rng, 7, 13);
  }
  let busy = swinging;
  if (stepStrays(p.strays, dt, p.time, lampOf(p), handShadow(p), p.scene.lamp.size)) busy = true;
  for (const k of p.knocks) k.age += dt;
  p.knocks = p.knocks.filter((k) => k.age < 0.8);
  p.motes = stepDust(p.motes, dt);
  p.hand.seen += ((p.hand.on && !p.held ? 1 : 0) - p.hand.seen) * (1 - Math.exp(-dt * 6));
  if (Math.abs((p.hand.on && !p.held ? 1 : 0) - p.hand.seen) > 0.01) busy = true;
  const to = p.powerTo - p.power;
  if (to) {
    p.power += clamp(to, -p.powerBy * dt, p.powerBy * dt);
    busy = true;
  }
  // The daylight goes with the lamp, and is slower back.
  const day = p.powerTo < 0.5 ? 0.1 : 1;
  if (Math.abs(day - p.day) > 0.002) {
    p.day += clamp(day - p.day, -0.8 * dt, 0.34 * dt);
    busy = true;
  } else p.day = day;
  p.jolt.v += (-((2 * Math.PI * 13) ** 2) * p.jolt.x - 26 * p.jolt.v) * dt;
  p.jolt.x += p.jolt.v * dt;
  if (Math.abs(p.jolt.x) < 0.02 && Math.abs(p.jolt.v) < 1) p.jolt = { x: 0, v: 0 };
  else busy = true;
  if (p.knocks.length || p.motes.length) busy = true;
  if (!busy) return 0;
  const quick = Math.hypot(p.swing.vx, p.swing.vz) > 46 * unit(p) || p.held || p.knocks.length > 0 || p.jolt.x !== 0 || p.hand.on;
  return quick ? 2 : 1;
}

/** Seconds until something begins by itself. */
export function nextIn(p: Play): number {
  const due = p.due.reduce((m, d) => Math.min(m, d.at), Infinity);
  return Math.max(0.05, Math.min(due, p.nextPush, p.nextStir) - p.time);
}
