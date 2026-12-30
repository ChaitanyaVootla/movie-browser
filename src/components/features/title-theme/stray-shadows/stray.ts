/**
 * The letters' shadows. Each is thrown by a light of its own that is the lamp as long as the shadow obeys. A moment
 * late, held back, too long, on the wrong side: all of it is only this light being somewhere the lamp is not. Pure.
 */
import { between, clamp, lerp, pick, smoothstep, stepSpring, type Point, type Rng, type Spring } from "../kit";

export interface Light {
  x: number;
  y: number;
  z: number;
}
export type Mood =
  | { kind: "true" }
  /** The lamp as it was `by` seconds ago. */
  | { kind: "late"; by: number }
  /** Does not move while the others do. */
  | { kind: "held"; at: Light }
  /** Swings on although the lamp is at rest; `width` px, dies away or stops when it is seen. */
  | { kind: "alone"; width: number; phase: number; from: number }
  /** Stands up towards the lamp, as if the light came from `far` px below. */
  | { kind: "wrong"; far: number }
  /** Turned away from a place on the wall. */
  | { kind: "look"; at: Point };

export interface Shade {
  /** The middle of its letter on the page. */
  cx: number;
  cy: number;
  mood: Mood;
  until: number;
  /** Where its light is, from the lamp. */
  dx: Spring;
  dy: Spring;
  /** How much longer than it should be. */
  long: Spring;
  longer: number;
  /** Shrinks back from a hand's shadow, 0..1. */
  shy: Spring;
  /** A delay before it does what it is told, so that they never all move as one. */
  wait: number;
  next: Mood | null;
}

const KEEP = 90;
const STEP = 1 / 60;
export interface Strays {
  shades: Shade[];
  past: Light[];
  /** Seconds of the past not yet written down. */
  owed: number;
  /** 0 = they obey, 1 = hardly. */
  unrest: number;
}

const spring = (): Spring => ({ x: 0, v: 0 });
export function createStrays(middles: readonly Point[], unrest: number): Strays {
  return {
    shades: middles.map((m) => ({ cx: m.x, cy: m.y, mood: { kind: "true" }, until: 0, dx: spring(), dy: spring(), long: spring(), longer: 0, shy: spring(), wait: 0, next: null })),
    past: [],
    owed: 0,
    unrest,
  };
}

/** The lamp `ago` seconds back. */
export function lampAgo(s: Strays, now: Light, ago: number): Light {
  const f = clamp(ago / STEP, 0, s.past.length - 1);
  if (!s.past.length) return now;
  const i = Math.min(s.past.length - 1, Math.floor(f));
  const [a, b] = [s.past[i], s.past[Math.min(s.past.length - 1, i + 1)]];
  const k = f - i;
  return { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), z: lerp(a.z, b.z, k) };
}

export function order(a: Shade, mood: Mood, until: number, wait = 0): void {
  a.next = mood;
  a.wait = wait;
  a.until = until;
}

/** The light a mood wants for this letter. */
export function wanted(s: Strays, a: Shade, lamp: Light, time: number): Point {
  const m = a.mood;
  switch (m.kind) {
    case "late": {
      const was = lampAgo(s, lamp, m.by);
      return { x: was.x, y: was.y };
    }
    case "held":
      return m.at;
    case "alone": {
      const t = time - m.from;
      const w = m.width * smoothstep(0, 0.5, t) * Math.exp(-t * 0.09);
      return { x: lamp.x + w * Math.sin((2 * Math.PI * t) / 2.37 + m.phase) - w * Math.sin(m.phase) * Math.exp(-t * 3), y: lamp.y };
    }
    case "wrong":
      return { x: a.cx + (a.cx - lamp.x) * 0.5, y: a.cy + m.far };
    case "look": {
      const [x, y] = [a.cx - m.at.x, a.cy - m.at.y];
      const d = Math.hypot(x, y) || 1;
      // The light goes behind it: the shadow stretches towards the place.
      return { x: a.cx + (x / d) * 150, y: a.cy + (y / d) * 110 };
    }
    default:
      return lamp;
  }
}

/** Steps all. `hand` = the shadow a pointer throws on the wall. Returns true while one of them moves by itself. */
export function stepStrays(s: Strays, dt: number, time: number, lamp: Light, hand: Point | null, size: number): boolean {
  s.owed += dt;
  while (s.owed >= STEP) {
    s.owed -= STEP;
    s.past.unshift({ ...lamp });
    if (s.past.length > KEEP) s.past.pop();
  }
  let busy = false;
  for (const a of s.shades) {
    if (a.next && (a.wait -= dt) <= 0) {
      a.mood = a.next;
      a.next = null;
    }
    if (a.mood.kind !== "true" && !a.next && time > a.until) a.mood = { kind: "true" };
    const goal = wanted(s, a, lamp, time);
    const [gx, gy] = [goal.x - lamp.x, goal.y - lamp.y];
    // Caught, it hurries back, a little too far.
    const home = a.mood.kind === "true";
    const slow = a.mood.kind === "wrong" || a.mood.kind === "look";
    stepSpring(a.dx, gx, dt, home ? 1.7 : slow ? 1.1 : 6, home ? 0.52 : 1);
    stepSpring(a.dy, gy, dt, home ? 1.7 : slow ? 1.1 : 6, home ? 0.6 : 1);
    stepSpring(a.long, a.mood.kind === "wrong" ? 0.12 : a.longer, dt, home ? 0.8 : 1, 0.8);
    let shy = 0;
    if (hand) {
      const k = 0.2;
      const [x, y] = [a.cx + (a.cx - lamp.x - a.dx.x) * k, a.cy + (a.cy - lamp.y - a.dy.x) * k];
      shy = smoothstep(size * 1.9, size * 0.6, Math.hypot(x - hand.x, (y - hand.y) * 0.9));
    }
    stepSpring(a.shy, shy, dt, 2.6, 0.55);
    const off = Math.abs(a.dx.x - gx) + Math.abs(a.dx.v) + Math.abs(a.dy.x - gy) + Math.abs(a.dy.v);
    if (off > 1.2 || a.next || a.mood.kind === "alone" || Math.abs(a.shy.v) > 0.02 || Math.abs(a.shy.x - shy) > 0.01 || Math.abs(a.long.v) > 0.01) busy = true;
    else if (home) {
      Object.assign(a.dx, { x: 0, v: 0 });
      Object.assign(a.dy, { x: 0, v: 0 });
    }
  }
  return busy;
}

/** The light of a letter for the picture, and how far it stands from the wall (1 = as it does). */
export function lightOf(a: Shade, lamp: Light, hand: Point | null): [number, number, number, number] {
  const shy = clamp(a.shy.x, -0.2, 1.1);
  let [x, y] = [lamp.x + a.dx.x, lamp.y + a.dy.x];
  if (hand && shy > 0.01) {
    // The light comes to the hand's side: what is left of the shadow turns away from it.
    x = lerp(x, hand.x, 0.45 * shy);
    y = lerp(y, hand.y, 0.3 * shy);
  }
  return [x, y, lamp.z, clamp((1 + a.long.x) * (1 - 0.62 * shy), 0.2, 2.1)];
}

/** Before a swing: who is late, who is too long, and by how much. Nobody at 0, most of them at 1. */
export function plot(s: Strays, rng: Rng, time: number, seconds: number): void {
  const n = s.shades.length;
  if (!n) return;
  const u = s.unrest;
  const names = s.shades.map((_, i) => i).sort(() => rng() - 0.5);
  const late = Math.min(n, 1 + Math.round(u * 3.4));
  names.slice(0, late).forEach((i) => order(s.shades[i], { kind: "late", by: between(rng, 0.1, 0.16) + u * between(rng, 0.1, 0.4) }, time + seconds));
  s.shades.forEach((a) => (a.longer = 0));
  names.slice(late, late + 1 + Math.round(u * 1.6)).forEach((i) => (s.shades[i].longer = 0.16 + u * between(rng, 0.2, 0.5)));
}

/** One of them stands still for a while. The lamp goes on. */
export function hold(s: Strays, rng: Rng, time: number, lamp: Light): void {
  const free = s.shades.filter((a) => a.mood.kind === "true" && !a.next);
  if (!free.length) return;
  const a = free[Math.floor(rng() * free.length)];
  order(a, { kind: "held", at: { ...lamp } }, time + between(rng, 1.6, 2.4) + s.unrest * 1.6);
}

/** At rest: one swings by itself, mostly one of the outer ones, whose shadow lies on open wall. More only when they are bold. */
export function stirOne(s: Strays, rng: Rng, time: number, size: number, lamp: Light): number {
  const names = s.shades.filter((a) => !a.next && a.mood.kind === "true").sort((a, b) => Math.abs(b.cx - lamp.x) - Math.abs(a.cx - lamp.x));
  if (names.length < 1) return 0;
  const long = between(rng, 3.4, 4.8) + s.unrest * 3;
  const many = s.unrest > 0.7 ? 2 : 1;
  for (let i = 0; i < many; i++) {
    const a = pick(rng, (rng() < 0.8 ? names.slice(0, 2) : names) as [Shade, ...Shade[]]);
    order(a, { kind: "alone", width: size * (1.5 + 2.2 * s.unrest) * (rng() < 0.5 ? -1 : 1), phase: 0, from: time + i * 0.3 }, time + long + i * 0.4, i * 0.3);
  }
  return long;
}

/** Seen: whoever moved by itself is back at its letter at once. */
export function caught(s: Strays, rng: Rng): boolean {
  let any = false;
  for (const a of s.shades) {
    const k = (a.next ?? a.mood).kind;
    if (k !== "alone" && k !== "wrong") continue;
    any = true;
    order(a, { kind: "true" }, 0, k === "wrong" ? between(rng, 0, 0.42) : 0);
  }
  return any;
}

export function allWrong(s: Strays, time: number, seconds: number, far: number): void {
  for (const a of s.shades) {
    a.longer = 0;
    a.mood = { kind: "wrong", far };
    a.next = null;
    a.until = time + seconds;
  }
}
