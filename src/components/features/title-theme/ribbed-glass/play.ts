/**
 * How the pane moves and who writes in which rib. Pure. The pane is heavy: it starts late, runs on, swings a little
 * and stops in rubber. Ribs trade their hands in waves, one wave at a time, however often somebody knocks.
 */
import { clamp, stepSpring, type Spring } from "../kit";
import { RIBS, type Scene } from "./layout";
import type { RibbedGlassParams } from "./params";

/** Hands are 1..10; 0 is the title as it is. */
export const MANY = 10;
/** Seconds between two ribs of a wave, and for one rib to change. */
export const BEAT = 0.09;
export const CHANGE = 0.34;
/** Rest after a wave before the next may start. */
export const PAUSE = 0.26;
/** The pane swings this far at most, and a knock turns it this fast: 2.5 degrees or so at the end of the swing. */
export const SWING = 0.05;
const KNOCK = 0.4;

export interface Rib {
  now: number;
  next: number;
  /** When it begins to change; Infinity = it does not. */
  at: number;
}

/** A move of its own: slow start, long run out. */
interface Glide {
  from: number;
  to: number;
  at: number;
  long: number;
}

/** What the third go is doing. */
export type Act = "none" | "back" | "over" | "breath" | "home";

export interface Play {
  l: Scene;
  p: RibbedGlassParams;
  random: () => number;
  time: number;
  x: number;
  v: number;
  /** Turn of the wheels. */
  roll: number;
  swing: Spring;
  /** Out of its plane: a touch or a knock makes it ring. */
  ring: Spring;
  /** The lamp's place: it follows the pointer. */
  lamp: number;
  lampTo: number;
  glide: Glide | null;
  hand: { x: number; from: number; off: number; down: boolean };
  ribs: Rib[];
  /** No new wave before this. */
  free: number;
  /** Waves still to come: when, from which rib, and the hands. */
  due: { at: number; from: number; hands: number[] }[];
  goes: number;
  act: Act;
  actAt: number;
  /** The title between these two is in other hands. */
  swept: [number, number] | null;
  /** Hand of every letter then. */
  letters: number[];
  nextMove: number;
  opened: boolean;
}

/** Share of the way after share `t` of the time: a heavy thing somebody has pushed. */
export function ease(t: number): number {
  const k = clamp(t, 0, 1);
  // Speed ~ k (1 - k)^2, its area summed.
  return k * k * (6 - 8 * k + 3 * k * k);
}

/** `n` different hands, none where `not` has it, and pale ones apart as far as that goes. */
export function deal(random: () => number, n: number, not: readonly number[] = []): number[] {
  const left = Array.from({ length: MANY }, (_, i) => i + 1);
  let last = 0;
  return Array.from({ length: n }, (_, i) => {
    const other = left.filter((h) => h !== not[i]);
    // Many pale ones left: one of them has to go now.
    const due = 2 * left.filter((h) => PALE.includes(h)).length > n - i;
    const apart = other.filter((h) => (PALE.includes(last) ? !PALE.includes(h) : !due || PALE.includes(h)));
    const ok = apart.length ? apart : other;
    const pool = ok.length ? ok : left;
    const h = pool[Math.floor(random() * pool.length) % pool.length];
    left.splice(left.indexOf(h), 1);
    return (last = h);
  });
}

/** The hands of the first picture: the ones that differ most lie side by side, and the P gets the clearest five. */
const FIRST = [5, 4, 1, 2, 10, 8, 6];
/** White on dark, all of them: two of these side by side look like one. */
const PALE = [1, 3, 9, 10];
const VOICES = [2, 5, 9, 1, 10, 3, 6, 4, 7, 8];

export function createPlay(l: Scene, p: RibbedGlassParams, random: () => number, still = false): Play {
  return {
    l,
    p,
    random,
    time: 0,
    x: still ? l.rest : l.max,
    v: 0,
    roll: 0,
    swing: { x: 0, v: 0 },
    ring: { x: 0, v: 0 },
    // A cold light from the right, where the picture is.
    lamp: l.width,
    lampTo: l.width,
    glide: null,
    hand: { x: 0, from: 0, off: 0, down: false },
    ribs: FIRST.slice(0, RIBS).map((now) => ({ now, next: now, at: Infinity })),
    free: 0,
    due: [],
    goes: 0,
    act: "none",
    actAt: 0,
    swept: null,
    letters: [],
    nextMove: 0.55,
    opened: still,
  };
}

export const ribAt = (s: Play, x: number): number => clamp(Math.floor(((x - s.x) / s.l.pane.half + 1) * 0.5 * RIBS), 0, RIBS - 1);

export function glideTo(s: Play, to: number, speed = 1): void {
  const far = Math.abs(to - s.x);
  if (far < 1) return;
  s.glide = { from: s.x, to, at: s.time, long: ((0.9 + 0.052 * Math.sqrt(far)) * s.p.weight) / speed };
}

/** Starts a wave from one rib outward. False when one is still running. */
function wave(s: Play, from: number, hands: readonly number[], beat = BEAT): boolean {
  if (s.time < s.free) return false;
  let last = 0;
  s.ribs.forEach((r, i) => {
    if (r.now === hands[i]) return;
    r.next = hands[i];
    r.at = s.time + beat * Math.abs(i - from);
    last = Math.max(last, r.at + CHANGE);
  });
  s.free = Math.max(s.time, last) + PAUSE;
  return true;
}

/** A knock on the glass. Returns what it did. */
export function knock(s: Play, x: number): "ring" | "trade" | "voice" | "run" {
  const from = ribAt(s, x);
  const side = x < s.x ? 1 : -1;
  s.ring.v += side * 34;
  s.swing.v = clamp(s.swing.v - side * KNOCK, -KNOCK, KNOCK);
  s.nextMove = Math.max(s.nextMove, s.time + 6);
  if (s.act !== "none" || s.due.length || s.time < s.free || !s.opened) return "ring";
  const go = s.goes++ % 3;
  const now = s.ribs.map((r) => r.now);
  if (go === 0) {
    wave(s, from, deal(s.random, RIBS, now));
    return "trade";
  }
  if (go === 1) {
    // They agree, three times, and then they do not.
    const first = Math.floor(s.goes / 3) * 3;
    s.due = [0, 1, 2].map((k) => ({ at: s.time + 1.35 * k, from: k % 2 ? RIBS - 1 - from : from, hands: Array<number>(RIBS).fill(VOICES[(first + k) % MANY]) }));
    s.due.push({ at: s.time + 4.3, from: 3, hands: deal(s.random, RIBS, now) });
    return "voice";
  }
  s.act = "back";
  s.actAt = s.time;
  s.letters = deal(s.random, 5);
  s.glide = null;
  glideTo(s, s.l.min, 1.1);
  if (!s.glide) s.actAt = s.time - 0.2;
  return "run";
}

export function press(s: Play, x: number): void {
  s.hand = { x, from: x, off: x - s.x, down: true };
  s.glide = null;
  s.ring.v += 7;
}

export function letGo(s: Play, vx: number): void {
  if (!s.hand.down) return;
  s.hand.down = false;
  // A knock by a hand that came in fast is no throw.
  if (Math.abs(s.hand.x - s.hand.from) < 5) return;
  // A throw: the pane takes most of the hand's speed.
  s.v = clamp(Math.abs(vx) > Math.abs(s.v) ? 0.35 * s.v + 0.65 * vx : s.v, -1700, 1700);
  // Left beside the word, it comes back sooner.
  const beside = s.x + 0.4 * s.v > s.l.ink.left + 0.95 * s.l.ink.width;
  s.nextMove = s.time + (beside ? 6 : s.p.every * (0.8 + 0.4 * s.random()));
}

/** The third go: it runs over the whole word and leaves every letter in another hand; coming back it wipes them into one. */
function act(s: Play): void {
  const { l } = s;
  const since = s.time - s.actAt;
  const next = (a: Act) => {
    s.act = a;
    s.actAt = s.time;
  };
  const roll = (to: number, long: number) => (s.glide = { from: s.x, to, at: s.time, long: long * Math.sqrt(Math.abs(to - s.x) / 500 + 0.02) * s.p.weight });
  if (s.act === "back" && !s.glide && since > 0.12) {
    s.swept = [s.x - l.pane.half, s.x];
    roll(l.max, 2.1);
    next("over");
  } else if (s.act === "over" && s.swept) {
    s.swept[1] = Math.max(s.swept[1], s.x);
    if (!s.glide) next("breath");
  } else if (s.act === "breath") {
    // The ribs clear: from here on it shows the title as it is.
    if (since > 0.35 && s.time >= s.free && s.ribs.some((r) => r.now)) wave(s, 0, Array<number>(RIBS).fill(0));
    if (since > 1.5 && s.ribs.every((r) => !r.now) && s.swept) {
      s.swept[1] = s.x + l.pane.half;
      roll(l.min, 2);
      next("home");
    }
  } else if (s.act === "home" && s.swept) {
    s.swept[1] = Math.min(s.swept[1], s.x);
    if (!s.glide && s.time >= s.free) {
      s.swept = null;
      wave(s, 0, deal(s.random, RIBS));
      next("none");
      s.nextMove = s.time + 0.55;
      s.opened = false;
    }
  }
}

const FRICTION = 70;
const DRAG = 0.8;

/** One step. `dt` <= 1/50. */
export function stepPlay(s: Play, dt: number): void {
  const { l } = s;
  s.time += dt;
  for (const r of s.ribs) {
    if (s.time > r.at + CHANGE) Object.assign(r, { now: r.next, at: Infinity });
  }
  if (s.due.length && s.time >= s.due[0].at && wave(s, s.due[0].from, s.due[0].hands)) s.due.shift();
  if (s.act !== "none") act(s);

  const [x0, v0] = [s.x, s.v];
  if (s.hand.down) {
    const pull = 95 * (clamp(s.hand.x - s.hand.off, l.min - 30, l.max + 30) - s.x) - 17 * s.v;
    s.v += (clamp(pull, -3400, 3400) / s.p.weight) * dt;
  } else if (s.glide) {
    const g = s.glide;
    const t = (s.time - g.at) / g.long;
    s.x = g.from + (g.to - g.from) * ease(t);
    s.v = (s.x - x0) / dt;
    if (t >= 1) {
      s.glide = null;
      s.v = 0;
    }
  } else if (s.v) {
    const slow = (FRICTION + DRAG * Math.abs(s.v)) / s.p.weight;
    s.v = Math.abs(s.v) <= slow * dt ? 0 : s.v - Math.sign(s.v) * slow * dt;
  }
  if (!s.glide) {
    // Rubber at both ends.
    const deep = s.x < l.min ? s.x - l.min : s.x > l.max ? s.x - l.max : 0;
    if (deep) s.v += (-1300 * deep - 34 * s.v) * dt;
    s.x += s.v * dt;
    if (!s.hand.down && Math.abs(deep) < 0.3 && Math.abs(s.v) < 6) {
      s.x = clamp(s.x, l.min, l.max);
      if (deep) s.v = 0;
    }
  }
  s.roll += (s.x - x0) / l.wheel.r;
  const push = clamp((s.v - v0) / dt, -4200, 4200);
  s.swing.v += -push * 0.0011 * dt;
  stepSpring(s.swing, 0, dt, 1.15, 0.16);
  s.swing.x = clamp(s.swing.x, -SWING, SWING);
  s.ring.v += push * 0.0012 * dt;
  stepSpring(s.ring, 0, dt, 5.2, 0.075);
  s.lamp += (s.lampTo - s.lamp) * (1 - Math.exp(-dt * 5));

  if (!s.hand.down && !s.glide && !s.v && s.act === "none" && s.time > s.nextMove) {
    if (!s.opened) {
      glideTo(s, l.rest);
      s.opened = true;
    } else {
      // A hand's breadth, never far from where it rests.
      const wide = 0.15 * l.ink.width * (0.8 + 0.5 * s.random());
      const home = l.rest;
      const to = Math.abs(s.x - home) > 1.2 * wide ? home : clamp(home + (s.x > home ? -wide : wide) * 0.8, l.min, l.max);
      glideTo(s, to, 0.8);
    }
    s.nextMove = s.time + s.p.every * (0.8 + 0.5 * s.random());
  }
}

export const moving = (s: Play): boolean =>
  s.hand.down || !!s.glide || s.v !== 0 || s.act !== "none" || s.due.length > 0 || s.ribs.some((r) => r.at < Infinity) || Math.abs(s.swing.x) > 0.0004 || Math.abs(s.swing.v) > 0.004 || Math.abs(s.ring.x) > 0.012 || Math.abs(s.ring.v) > 0.35 || Math.abs(s.lampTo - s.lamp) > 1.5;
