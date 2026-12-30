/**
 * One letter drum: where it stands and how it gets to where it goes. A place is counted in letters, whole numbers are
 * letters in front. Pure.
 */
import { clamp } from "../kit";
import { CIPHER, RING } from "./alphabet";

/** A turn of the drum: after `wait` seconds it goes `by` letters, or on to a letter of the ring, in `time`. */
export interface Turn {
  wait: number;
  time: number;
  by?: number;
  /** Place on the ring to stop at, after at least `least` letters (less than 0: backwards). */
  to?: number;
  least?: number;
  /** Shares of the time in which it gains speed and from which on it slows down. */
  gain?: number;
  hold?: number;
  /** Its lamp shines for so many seconds once it stands (or from the start of the turn until the next one, if less than 0). */
  shine?: number;
  /** How bright: less than 1 only glows, so that the title stays what one reads. */
  glow?: number;
}

export interface Drum {
  c: number;
  r: number;
  /** The title's letter that belongs here, or "". */
  home: string;
  /** The letter of the ring at place 0. For the title's drums that is their own. */
  base: number;
  seed: number;
  colour: number;
  at: number;
  /** Letters a second. */
  v: number;
  held: boolean;
  plan: Turn[];
  run: { turn: Turn; age: number; from: number; way: number } | null;
  /** Seconds since it last fell into place. */
  landed: number;
  /** A nudge of a passing hand. */
  lean: number;
  leanV: number;
  lamp: number;
  /** Seconds its lamp still shines (drums outside the title). */
  shine: number;
  glow: number;
  warm: number;
  /** What is drawn: the place with ticks and rattle, letters per frame. */
  shown: number;
  blur: number;
}

const POWER = 1.7;
/** How far a turn is after the share `u` of its time: gains speed until `a`, holds it until `h`, then slows down. */
export function wayOf(u: number, a: number, h: number): { way: number; speed: number } {
  const whole = a / 2 + (h - a) + (1 - h) / (POWER + 1);
  if (u <= 0) return { way: 0, speed: 0 };
  if (u >= 1) return { way: 1, speed: 0 };
  if (u < a) return { way: (u * u) / (2 * a) / whole, speed: u / a / whole };
  if (u < h) return { way: (a / 2 + u - a) / whole, speed: 1 / whole };
  const left = (1 - u) / (1 - h);
  return { way: 1 - ((1 - h) * left ** (POWER + 1)) / (POWER + 1) / whole, speed: left ** POWER / whole };
}

export const mod = (n: number, m: number): number => ((n % m) + m) % m;
/** From `at` to the next place that shows `to`, at least `least` letters on; backwards for a negative `least`. */
export function wayTo(at: number, to: number, least: number): number {
  const back = least < 0;
  const from = at + least;
  const on = back ? -mod(from - to, RING) : mod(to - from, RING);
  // Standing almost there is there, not once round.
  return least + (Math.abs(on) > RING - 0.01 ? 0 : on);
}
/** A long turn of a drum beside the title goes on to the next letter of the cipher. */
export function onToCipher(d: Drum, way: number): number {
  let to = Math.round(d.at + way);
  for (let i = 0; i < RING && !CIPHER.includes(String.fromCharCode(65 + mod(to + d.base, RING))); i++) to += Math.sign(way);
  return to - d.at;
}
/** The shortest way to a letter of the ring. */
export function nearest(at: number, to: number): number {
  const d = mod(to - at, RING);
  return d > RING / 2 ? d - RING : d;
}

export function newDrum(c: number, r: number, home: string, base: number, seed: number): Drum {
  return { c, r, home, base, seed, colour: home ? 0.22 : seed < 0.45 ? 0.08 : seed, at: 0, v: 0, held: false, plan: [], run: null, landed: 9, lean: 0, leanV: 0, lamp: home ? 1 : 0, shine: 0, glow: 1, warm: 0, shown: 0, blur: 0 };
}

/** Let go with `v` letters a second: it runs on, and one of the title's comes round to its own letter within 1.6 s. */
export function launch(d: Drum, v: number): void {
  d.held = false;
  d.run = null;
  d.v = clamp(v, -34, 34);
  const fast = Math.abs(d.v);
  if (fast < 2.5) {
    const way = d.home ? nearest(d.at, 0) : Math.round(d.at) - d.at;
    d.plan = Math.abs(way) < 1e-3 ? [] : [{ wait: 0, time: Math.min(0.95, 0.2 + 0.06 * Math.abs(way)), by: way, gain: 0.2, hold: 0.2 }];
    return;
  }
  const sign = Math.sign(d.v);
  const time = d.home ? 1.3 : Math.min(1.9, 0.5 + 0.055 * fast);
  const glide = (fast * time) / (POWER + 1);
  let way = Math.round(d.at + sign * glide) - d.at;
  if (d.home) way = wayTo(d.at, 0, sign * Math.max(0.6, glide - RING / 2));
  // The same speed at the start as the hand gave it, as far as the time allows.
  const [low, high] = d.home ? [0.4, 1.6] : [0.25, 2.2];
  d.plan = [{ wait: 0, time: clamp((Math.abs(way) * (POWER + 1)) / fast, low, high), by: way, gain: 0, hold: 0 }];
}

/** Seconds a frame's picture is exposed. */
const OPEN = 0.014;

/** One step in time. Returns whether anything of it still moves. */
export function stepDrum(d: Drum, dt: number): boolean {
  d.landed += dt;
  let left = dt;
  while (!d.held && left > 0) {
    if (!d.run) {
      const turn = d.plan[0];
      if (!turn) break;
      if (turn.wait > left) {
        turn.wait -= left;
        break;
      }
      left -= turn.wait;
      d.plan.shift();
      const by = turn.by ?? 0;
      const way = turn.to !== undefined ? wayTo(d.at, turn.to, turn.least ?? 1) : d.home || Math.abs(by) < 4 ? by : onToCipher(d, by);
      d.run = { turn, age: 0, from: d.at, way };
      d.glow = turn.glow ?? 1;
      if ((turn.shine ?? 0) < 0) d.shine = turn.time - (turn.shine ?? 0);
    }
    const { turn, from, way } = d.run;
    const rest = turn.time - d.run.age;
    const age = left >= rest ? turn.time : d.run.age + left;
    // Either this turn ends here or the time does: never a remainder too small to add to its age.
    left = left >= rest ? left - rest : 0;
    d.run.age = age;
    const { way: done, speed } = wayOf(age / turn.time, turn.gain ?? 0.1, turn.hold ?? 0.1);
    d.at = from + way * done;
    d.v = (way * speed) / turn.time;
    if (age >= turn.time) {
      d.at = Math.round(from + way);
      d.v = 0;
      d.landed = 0;
      d.run = null;
      if ((turn.shine ?? 0) > 0) d.shine = turn.shine ?? 0;
    }
  }
  const idle = !d.held && !d.run && !d.plan.length;
  // Kept small, so that the picture's numbers stay exact; 135 letters are whole turns of ring and drum.
  if (idle && Math.abs(d.at) >= 135) d.at -= 135 * Math.trunc(d.at / 135);
  if (d.lean || d.leanV) {
    d.leanV += (-d.lean * 330 - d.leanV * 17) * dt;
    d.lean += d.leanV * dt;
    if (Math.abs(d.lean) < 0.0015 && Math.abs(d.leanV) < 0.04) d.lean = d.leanV = 0;
  }
  const slow = 1 - clamp(Math.abs(d.v) / 8, 0, 1);
  const tick = d.held ? 0.45 : 0.85 * slow;
  const rattle = d.landed < 0.3 ? 0.075 * Math.exp(-17 * d.landed) * Math.sin(58 * d.landed) : 0;
  d.shown = d.at - (tick * Math.sin(2 * Math.PI * d.at)) / (2 * Math.PI) + rattle + d.lean;
  d.blur = clamp(d.v * OPEN, -1.3, 1.3);
  if (d.shine > 0) d.shine = Math.max(0, d.shine - dt);
  const there = Math.abs(nearest(d.at, 0)) < 0.2;
  const want = d.home ? (d.shine > 0 || (there && Math.abs(d.v) < 3) ? 1 : 0.6) : d.shine > 0 ? d.glow : 0;
  d.lamp += (want - d.lamp) * (1 - Math.exp(-dt / (want > d.lamp ? 0.07 : 0.22)));
  if (Math.abs(want - d.lamp) < 0.004) d.lamp = want;
  return !idle || d.held || d.lean !== 0 || d.lamp !== want || d.shine > 0 || d.landed < 0.3;
}
