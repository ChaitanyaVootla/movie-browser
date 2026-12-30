/**
 * The sun as a heavy thing in the hand. Its height `c` is in radii over the horizon (0 = half up, 1 = its foot touches
 * the horizon). It clings to the hot air down there: near the horizon it lags behind the hand, stretches, and tears free
 * with a jump. Not free when let go = it sinks back. Pure; the runner feeds it time and the hand.
 */
import { clamp, lerp, smoothstep } from "../kit";

/** Before dawn: only its brow is out. */
export const REST = -0.42;
export const TOP = 1.26;
/** Under the horizon: night. */
export const LOW = -1.5;
/** From here on it clings. */
export const NECK = 0.8;
/** Here it tears off. */
export const FREE = 1.125;
/** How far the hand has to go on (radii) while it clings: 0.4 of the way comes through. */
const CLING = 0.4;
const DAY_S = 8.5;

export type SunMode = "rest" | "held" | "rise" | "day" | "sink" | "set" | "night" | "heave";

export interface Sun {
  c: number;
  v: number;
  mode: SunMode;
  /** Seconds in this mode. */
  t: number;
  /** Off the horizon since it last rose. */
  free: boolean;
  /** Seconds since it tore off; -1 = never yet, or it is down again. */
  since: number;
  /** Full sunrises so far. */
  goes: number;
  /** Where the light front is: 0 = at the horizon, 1 = at the rock's edge, over 1 = on the rock, the lions, the letters. */
  front: number;
  /** -1 night, 0 before dawn, 1 day. */
  level: number;
  /** Where the hand wants it, radii. */
  want: number;
  /** Height at the start of a scripted way. */
  from: number;
  /** A sideways pull, radii. */
  x: number;
  vx: number;
  wantX: number;
  /** How high a try by itself goes. */
  peak: number;
}

export const newSun = (): Sun => ({ c: REST, v: 0, mode: "rest", t: 0, free: false, since: -1, goes: 0, front: 0.05, level: 0, want: REST, from: REST, x: 0, vx: 0, wantX: 0, peak: 0.5 });

const go = (s: Sun, mode: SunMode) => {
  s.mode = mode;
  s.t = 0;
  s.from = s.c;
};

/** What the hand asks for against what it gets while the sun clings to the horizon. */
export function cling(want: number, free: boolean): number {
  if (free || want <= NECK) return want;
  return NECK + (want - NECK) * CLING;
}

export function press(s: Sun): void {
  s.want = s.c;
  s.wantX = 0;
  go(s, "held");
}
/** `want` = the height the hand is at, radii; `x` = how far it pulls sideways, radii. */
export function pull(s: Sun, want: number, x: number): void {
  s.want = want;
  s.wantX = x;
}
/** Let go: up and free, or back down. */
export function letGo(s: Sun): void {
  s.wantX = 0;
  if (s.mode !== "held") return;
  if (s.free) go(s, "day");
  else go(s, s.c < REST - 0.25 ? "night" : "sink");
}
/** A click: up all the way, or down when it is up. */
export function click(s: Sun): void {
  if (s.mode === "rise" && !s.free) return;
  if (s.free && s.since < 1) return;
  if (s.free) go(s, "set");
  else go(s, "rise");
}
/** A try by itself: up some way, then it falls back. */
export function heave(s: Sun, peak: number): void {
  if (s.mode !== "rest") return;
  s.peak = peak;
  go(s, "heave");
}

const FIRST_UP = 1.2;
const STRAIN = 0.75;

/** Height of a scripted rise at `t` seconds, until it tears off. */
export function riseAt(from: number, t: number): number {
  const a = clamp(t / FIRST_UP, 0, 1);
  const up = lerp(from, NECK, a * a * (3 - 2 * a) * 0.55 + a * 0.45);
  // It slows down while the neck gets thin, and hangs there for a moment.
  const strain = clamp((t - FIRST_UP) / STRAIN, 0, 1);
  return t < FIRST_UP ? up : NECK + (FREE + 0.002 - NECK) * (1 - (1 - strain) ** 1.7);
}

/** The heave: up to its peak, a moment of strain, down. */
const HEAVE = { up: 1.5, hold: 0.55 };

function spring(s: Sun, to: number, k: number, d: number, dt: number): void {
  s.v += ((to - s.c) * k - s.v * d) * dt;
  s.c += s.v * dt;
}

/** One step. Returns true when it tore off in this step. */
export function step(s: Sun, dtAll: number): boolean {
  let tore = false;
  for (let left = Math.min(dtAll, 0.15); left > 1e-6; ) {
    const dt = Math.min(left, 1 / 120);
    left -= dt;
    s.t += dt;
    const before = s.c;
    if (s.mode === "held") {
      const top = s.free ? TOP + 0.16 * Math.tanh((s.want - TOP) / 0.3) : s.want;
      const to = clamp(cling(s.want > TOP && s.free ? top : s.want, s.free), LOW, TOP + 0.16);
      spring(s, to, 260, 27, dt);
    } else if (s.mode === "rise") {
      if (!s.free) {
        const to = riseAt(s.from, s.t);
        s.v = (to - s.c) / dt;
        s.c = to;
      } else if (s.t > 0) spring(s, TOP, 26, 6.2, dt);
      if (s.free && s.since > 1.1) go(s, "day");
    } else if (s.mode === "day") {
      spring(s, TOP, 26, 7, dt);
      if (s.t > DAY_S) go(s, "set");
    } else if (s.mode === "sink") {
      // Heavy: slow to start, then it drops into the haze and settles.
      spring(s, REST, 9, 5.2, dt);
      if (Math.abs(s.c - REST) < 0.004 && Math.abs(s.v) < 0.01) go(s, "rest");
    } else if (s.mode === "heave") {
      const { up, hold } = HEAVE;
      const a = clamp(s.t / up, 0, 1);
      s.c = lerp(s.from, s.peak, 1 - (1 - a) ** 3) + (s.t > up * 0.7 ? 0.012 * Math.sin(s.t * 34) : 0);
      s.v = 0;
      if (s.t > up + hold) go(s, "sink");
    } else if (s.mode === "set" || s.mode === "night") {
      // Every second evening it goes right under, and the stars come out.
      const deep = s.mode === "night" || s.goes % 2 === 0;
      const down = s.mode === "night" ? 1.1 : 3.4;
      const a = clamp(s.t / down, 0, 1);
      s.c = lerp(s.from, deep ? LOW : REST, a * a * (3 - 2 * a));
      s.v = 0;
      if (!deep && a >= 1) go(s, "rest");
      const dawn = down + 3.2;
      if (deep && s.t > dawn) {
        const b = clamp((s.t - dawn) / 2.6, 0, 1);
        s.c = lerp(LOW, REST, 1 - (1 - b) ** 2);
        if (b >= 1) go(s, "rest");
      }
    } else if (Math.abs(s.c - REST) > 1e-4 || s.v) {
      spring(s, REST, 60, 14, dt);
      if (Math.abs(s.c - REST) < 1e-4 && Math.abs(s.v) < 1e-3) {
        s.c = REST;
        s.v = 0;
      }
    }
    s.vx += ((s.mode === "held" ? 0.42 * Math.tanh(s.wantX / 0.6) : 0) - s.x) * (s.mode === "held" ? 120 : 30) * dt - s.vx * (s.mode === "held" ? 20 : 8) * dt;
    s.x += s.vx * dt;
    if (!s.free && s.c >= FREE) {
      s.free = true;
      s.since = 0;
      s.goes++;
      tore = true;
      // It was held back: now it jumps.
      s.v = Math.max((s.c - before) / dt, 0) * 0.25 + 2.1;
    } else if (s.free) {
      s.since += dt;
      if (s.c < NECK - 0.1) {
        s.free = false;
        s.since = -1;
      }
    }
    light(s, dt);
  }
  return tore;
}

/** Where the light front belongs for a height. The last way, over the rock and the letters, needs the whole sun. */
export function frontFor(c: number, free: boolean): number {
  if (free) return 1.75;
  return 0.05 + 0.3 * smoothstep(REST, 0.15, c) + 0.72 * smoothstep(-0.05, FREE, c);
}
export function levelFor(c: number, free: boolean): number {
  if (c < REST) return -smoothstep(REST - 0.05, LOW + 0.35, c) * 1;
  return free ? 1 : 0.72 * smoothstep(REST - 0.05, FREE + 0.1, c);
}

/** The light comes after the sun: it has a way to go. */
function light(s: Sun, dt: number): void {
  const front = frontFor(s.c, s.free);
  const up = front > s.front;
  s.front += (front - s.front) * (1 - Math.exp(-dt * (up ? 3.1 : 2.6)));
  const level = levelFor(s.c, s.free);
  s.level += (level - s.level) * (1 - Math.exp(-dt * (level > s.level ? 3.4 : 2.8)));
}

export const atRest = (s: Sun): boolean => s.mode === "rest" && Math.abs(s.c - REST) < 1e-3 && Math.abs(s.x) < 1e-3 && Math.abs(s.front - frontFor(REST, false)) < 0.004 && Math.abs(s.level - levelFor(REST, false)) < 0.004;
