/** The flare: where it lies on the letters, how it hangs in the hand, how it flies. Pure. */
import { clamp, lerp, stepSpring, type Point, type Rect, type Spring } from "../kit";

export interface Seat extends Point {
  a: number;
  length: number;
  width: number;
}

export interface SeatPlan {
  ink: Rect;
  /** Letter tops per column (px under the top of the ink), null when the logo cannot be read. */
  tops: Float32Array | null;
  /** Nothing further right than this at a height (layer px): the man, or the edge of the screen. */
  limit: (top: number, bottom: number) => number;
  phone: boolean;
}

/** The step the shorter first line of the title leaves over the end of the second one. */
export function nook(ink: Rect, tops: Float32Array | null): { left: number; level: number; top: number } {
  const guess = { left: ink.left + ink.width * 0.865, level: ink.top + ink.height * 0.59, top: ink.top };
  if (!tops || tops.length < 8) return guess;
  const scale = ink.width / tops.length;
  const low = (ink.height * 0.42) / scale;
  let i = tops.length - 1;
  while (i > 0 && !(tops[i] < low)) i--;
  const ys = [...tops.slice(i + 1)].filter(Number.isFinite).sort((p, q) => p - q);
  if (ys.length * scale < 18 || i < tops.length * 0.4) return guess;
  return { left: ink.left + (i + 1) * scale, level: ink.top + ys[Math.floor(ys.length * 0.12)] * scale, top: ink.top + Math.min(...tops.filter(Number.isFinite)) * scale };
}

export function seat({ ink, tops, limit, phone }: SeatPlan): Seat {
  const { left, level, top } = nook(ink, tops);
  const from = left + (phone ? 4 : 7);
  const whole = Math.min(phone ? 80 : ink.width * 0.262, 142);
  const room = limit(level - 22, level) - from;
  if (room < Math.min(whole, 60)) {
    // He stands right behind the end of the title: it lies along the top of the first line instead.
    const width = clamp(whole * 0.128, 8.5, 18);
    return { x: left - whole * 0.38, y: top - width * 0.5 + 0.6, a: 0.02, length: whole, width };
  }
  const length = Math.min(whole, room);
  const width = clamp(length * 0.128, 8.5, 18);
  return { x: from + length / 2, y: level - width * 0.5 + 0.6, a: 0.035, length, width };
}

export type Mode = "rest" | "held" | "thrown" | "down" | "none";

export interface Flare extends Point {
  mode: Mode;
  /** Seconds in this mode. */
  since: number;
  a: number;
  turn: number;
  /** How hard it burns, how solid it shows. */
  power: number;
  alpha: number;
  swing: Spring;
  from: Seat | null;
  to: { x: number; y: number; a: number; time: number; rise: number } | null;
}

export const newFlare = (s: Seat): Flare => ({ mode: "rest", since: 0, x: s.x, y: s.y, a: s.a, turn: 0.1, power: 1, alpha: 1, swing: { x: s.a, v: 0 }, from: null, to: null });

export const tipOf = (f: Point & { a: number }, length: number, at = 0.5): Point => ({ x: f.x + Math.cos(f.a) * length * at, y: f.y + Math.sin(f.a) * length * at });

export function setMode(f: Flare, mode: Mode): void {
  f.mode = mode;
  f.since = 0;
}

/** Lets it fly so that its burning end comes down on `to`. */
export function toss(f: Flare, to: Point, s: Seat, spins: number, rise: number, lie = 0.03): void {
  const far = Math.hypot(to.x - f.x, to.y - f.y);
  const turns = Math.round((f.a - lie) / (Math.PI * 2)) + spins;
  f.from = { ...s, x: f.x, y: f.y, a: f.a };
  f.to = { x: to.x - Math.cos(lie) * s.length * 0.5, y: to.y - Math.sin(lie) * s.length * 0.5 + s.width * (s.width > 11 ? 0.3 : -0.1), a: lie + turns * Math.PI * 2, time: clamp(0.27 + far / 1250, 0.32, 0.72), rise };
  setMode(f, "thrown");
}

/** One step. True in the moment it lands. */
export function stepFlare(f: Flare, dt: number, s: Seat, hand: (Point & { vx: number; vy: number }) | null): boolean {
  f.since += dt;
  if (f.mode === "rest") {
    // Its own jet makes it tremble.
    f.x = s.x;
    f.y = s.y;
    f.a = s.a + 0.006 * Math.sin(f.since * 23) * Math.sin(f.since * 3.1);
    f.swing = { x: f.a, v: 0 };
    f.alpha = Math.min(1, f.alpha + dt * 2.5);
  } else if (f.mode === "held" && hand) {
    // It hangs from two fingers near its cap: the burning end trails behind the hand and sinks.
    const want = clamp(0.5 - hand.vx * 0.0011 + hand.vy * 0.0005, -0.7, 1.7);
    f.swing = stepSpring(f.swing, want, dt, 3.1, 0.42);
    f.a = f.swing.x;
    const pull = 1 - Math.exp(-dt * 30);
    f.x += (hand.x + Math.cos(f.a) * s.length * 0.24 - f.x) * pull;
    f.y += (hand.y + Math.sin(f.a) * s.length * 0.24 - f.y) * pull;
    f.turn += hand.vx * dt * 0.0012;
  } else if (f.mode === "thrown" && f.from && f.to) {
    const u = Math.min(1, f.since / f.to.time);
    const fall = u * u * (1.12 - 0.12 * u);
    f.x = lerp(f.from.x, f.to.x, u);
    f.y = lerp(f.from.y, f.to.y, fall) - f.to.rise * 4 * u * (1 - u);
    f.a = lerp(f.from.a, f.to.a, u * (1.25 - 0.25 * u));
    f.turn += dt * 0.7;
    if (u >= 1) {
      setMode(f, "down");
      return true;
    }
  } else if (f.mode === "down" && f.to) {
    // Two small bounces, then it lies.
    const t = f.since;
    const hop = t < 0.16 ? Math.sin((t / 0.16) * Math.PI) * 7 : t < 0.26 ? Math.sin(((t - 0.16) / 0.1) * Math.PI) * 2.2 : 0;
    f.y = f.to.y - hop;
    f.a = f.to.a - 0.1 * Math.exp(-t * 9) * Math.sin(t * 34);
  }
  return false;
}
