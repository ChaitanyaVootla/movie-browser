/** A top-heavy cup on a flat base: it does not swing, it rocks from edge to edge. And the lights. Pure. */
import { clamp, lerp, smoothstep, stepSpring } from "../kit";

/** Past this lean it would fall. */
export const FALL = 0.44;
/** How hard gravity pulls it back, 1/s^2. */
const PULL = 25;
/** What is left of its speed after the base has hit the floor. */
const CLACK = 0.66;

export interface CupState {
  /** Radians, right = positive. */
  lean: number;
  v: number;
  /** Seconds since it was knocked, -1 = it stands. */
  t: number;
  /** The camera has gone off for this knock. */
  shot: boolean;
  flash: number;
  /** The room in the gold, sliding with a pointer. */
  slide: { x: number; v: number };
  slideTo: number;
  /** Seconds into the police light's turns, -1 = dark. */
  police: number;
  water: number;
}
export const createCup = (): CupState => ({ lean: 0, v: 0, t: -1, shot: false, flash: 0, slide: { x: 0, v: 0 }, slideTo: 0, police: -1, water: 1.2 });

/** Just enough to bring it to `share` of the lean it would fall at. */
export const speedFor = (share: number): number => Math.sqrt(2 * PULL * (Math.cos(FALL * (1 - share)) - Math.cos(FALL)));

export function knock(s: CupState, to: 1 | -1 = 1): boolean {
  if (s.t >= 0 && !s.shot) return true;
  Object.assign(s, { lean: 0, v: to * speedFor(0.955), t: 0, shot: false });
  return true;
}
/** A nudge that only makes it chatter. */
export function chatter(s: CupState, how: number): void {
  if (s.t >= 0 || Math.abs(s.lean) > 0.001) return;
  s.v += clamp(how, -1, 1) * speedFor(0.07);
}

/** One step; false when it stands still in still light. */
export function stepCup(s: CupState, dt: number): boolean {
  // Small steps: the clacks come quicker and quicker.
  const n = Math.max(1, Math.ceil(dt / 0.004));
  const h = dt / n;
  for (let i = 0; i < n && (s.lean || s.v); i++) {
    const side = s.lean !== 0 ? Math.sign(s.lean) : Math.sign(s.v);
    const was = s.v;
    s.v -= side * PULL * Math.sin(FALL - Math.abs(s.lean)) * h;
    if (s.t >= 0 && !s.shot && was * side > 0 && s.v * side <= 0) {
      s.shot = true;
      s.flash = 1;
    }
    const next = s.lean + s.v * h;
    if (next * side <= 0) {
      s.lean = 0;
      s.v = Math.sign(s.v) * Math.abs(s.v) * CLACK;
      if (Math.abs(s.v) < speedFor(0.006)) s.v = 0;
    } else s.lean = next;
  }
  if (s.t >= 0) {
    s.t += dt;
    if (!s.lean && !s.v) s.t = -1;
  }
  s.flash = s.flash < 0.004 ? 0 : s.flash * Math.exp(-dt * 6.5);
  stepSpring(s.slide, s.slideTo, dt, 1.5, 0.85);
  if (s.police >= 0) {
    s.police += dt;
    if (s.police > TURNS * TURN) s.police = -1;
  }
  const moving = s.lean !== 0 || s.v !== 0 || s.flash > 0 || s.police >= 0 || Math.abs(s.slide.x - s.slideTo) > 0.004 || Math.abs(s.slide.v) > 0.01;
  if (moving) s.water += dt * 0.9;
  return moving;
}

/** The police light comes round this many times, this many seconds a turn. */
export const TURNS = 2;
export const TURN = 1.7;
/** Where it stands in the gold (azimuth), where on the wall (0..1 across), how bright. */
export function policeAt(t: number): { az: number; across: number; on: number } {
  if (t < 0) return { az: 0, across: 0, on: 0 };
  const k = (t % TURN) / TURN;
  const turn = Math.floor(t / TURN);
  // Outside, coming nearer and going again.
  const near = [1, 0.6][turn] ?? 0;
  return { az: lerp(-2.3, 2.3, k), across: k, on: near * smoothstep(0, 0.22, k) * (1 - smoothstep(0.74, 1, k)) };
}
