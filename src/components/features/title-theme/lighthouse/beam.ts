/** Where the beam points and how strong it burns, pure. x right, y DOWN (screen), z towards the visitor; unit vectors. */
import { clamp, smoothstep } from "../kit";

export type Vec3 = [number, number, number];
export interface Lamp {
  /** The lens's own angle, radians: 0 = right, π/2 = over our heads, π = left. */
  turn: number;
  dir: Vec3;
  /** Turning speed now, rad/s: it is a heavy lens on a mercury bath. */
  rate: number;
  /** Seconds since the light failed; null = it burns. */
  failed: number | null;
  power: number;
  /** Seconds since the last lightning; past FLASH = none. */
  bolt: number;
  /** Seconds since a sea broke on the rock; past BREAK = calm. */
  sea: number;
}
export const FAIL = 3.1;
export const FLASH = 0.9;
export const BREAK = 2.4;
const TAU = Math.PI * 2;
const unit = (v: Vec3): Vec3 => {
  const l = Math.hypot(...v) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
/** We stand low, at the water: a beam that comes towards us passes overhead. */
export const beamAt = (turn: number): Vec3 => unit([Math.cos(turn), -(0.1 + 0.2 * Math.max(0, Math.sin(turn))), Math.sin(turn)]);
export const createLamp = (turn = 0): Lamp => ({ turn, dir: beamAt(turn), rate: 0, failed: null, power: 1, bolt: 99, sea: 99 });

/** How much of the beam we see: all of it in front, a last glimmer as it turns away behind the tower. */
export const visible = (dir: Vec3): number => smoothstep(-0.62, -0.05, dir[2]);

/** The failing light: a dip, a gasp, nothing; then it strikes twice before it catches, a little too bright. Never more than three flashes in a second. */
export function powerAt(t: number): number {
  const strike = (at: number, len: number, high: number) => (t >= at && t < at + len ? high * (1 - (0.5 * (t - at)) / len) : 0);
  if (t < 0.09) return 1 - t * 7;
  if (t < 0.2) return 0.75;
  if (t < 0.3) return 0.75 * (1 - (t - 0.2) / 0.1);
  if (t < 1.98) return Math.max(strike(1.14, 0.09, 0.5), strike(1.5, 0.15, 0.85));
  return smoothstep(1.98, 2.06, t) * (1 + 0.45 * Math.exp(-(t - 2.0) * 3.2));
}
/** How dark the night round the tower gets; it barely answers to the strikes, so a large area never flickers. */
export function blackAt(l: Pick<Lamp, "failed" | "power">): number {
  if (l.failed === null) return 0;
  if (l.failed < 0.3) return 0.92 * (l.failed / 0.3);
  return l.failed < 1.98 ? 0.92 * (1 - 0.3 * l.power) : 0.92 * (1 - smoothstep(1.98, 2.25, l.failed));
}
/** Two pulses and a glow that dies: 0..1. */
export const flashAt = (t: number): number => (t > FLASH ? 0 : t < 0.07 ? 0.55 : t < 0.15 ? 0.1 : Math.exp(-(t - 0.15) * 5.5));

export function fail(l: Lamp): boolean {
  if (l.failed !== null) return false;
  l.failed = 0;
  return true;
}
/** Unit vector turned towards another by at most `angle`. */
export function turnTo(from: Vec3, to: Vec3, angle: number): Vec3 {
  const cos = clamp(from[0] * to[0] + from[1] * to[1] + from[2] * to[2], -1, 1);
  const between = Math.acos(cos);
  if (between <= angle || between < 1e-4) return to;
  // Nearly opposite: go round by the front.
  const goal: Vec3 = between > 3 ? [0, -0.3, 0.95] : to;
  const k = angle / between;
  const [a, b] = [Math.sin((1 - k) * between), Math.sin(k * between)];
  return unit([a * from[0] + b * goal[0], a * from[1] + b * goal[1], a * from[2] + b * goal[2]]);
}
/** One step. `aim` = the direction of a pointer, or null. Returns true while there is something to see. */
export function stepLamp(l: Lamp, dt: number, period: number, aim: Vec3 | null): boolean {
  if (l.failed !== null) {
    const was = l.failed;
    l.failed += dt;
    l.power = powerAt(l.failed);
    // In the black the lens drifts round, so it comes back on over our heads.
    if (was < 0.6 && l.failed >= 0.6) {
      l.turn = 1.15;
      l.dir = beamAt(l.turn);
      l.rate = 0;
    }
    if (l.failed >= FAIL) {
      l.failed = null;
      l.power = 1;
    }
  }
  l.bolt += dt;
  l.sea += dt;
  const dark = l.failed !== null && l.failed < 1.98;
  if (aim && !dark) {
    const off = Math.acos(clamp(l.dir[0] * aim[0] + l.dir[1] * aim[1] + l.dir[2] * aim[2], -1, 1));
    const want = Math.min(2.6, off * 3.2);
    l.rate += (want - l.rate) * Math.min(1, dt * 5);
    l.dir = turnTo(l.dir, aim, l.rate * dt);
    l.turn = (Math.atan2(l.dir[2], l.dir[0]) + TAU) % TAU;
    return true;
  }
  const speed = TAU / period;
  l.rate += ((dark ? 0 : speed) - l.rate) * Math.min(1, dt * 2);
  l.turn = (l.turn + l.rate * dt) % TAU;
  l.dir = turnTo(l.dir, beamAt(l.turn), (l.rate + 0.9) * dt);
  return visible(l.dir) > 0.002 || l.failed !== null || l.bolt < FLASH || l.sea < BREAK;
}
/** Seconds until the turning beam shows again, when it is behind the tower. */
export function away(l: Lamp, period: number): number {
  let t = l.turn;
  let s = 0;
  while (s < period && visible(beamAt(t)) <= 0.002) {
    t += (TAU / period) * 0.05;
    s += 0.05;
  }
  return s;
}
/** Skips the sleep: the lens kept turning while nobody could see it. */
export function advance(l: Lamp, seconds: number, period: number): void {
  l.turn = (l.turn + (seconds * TAU) / period) % TAU;
  l.dir = beamAt(l.turn);
}
/** From the lamp to a point on the screen, a little towards us. */
export const aimAt = (dx: number, dy: number): Vec3 => unit([dx, dy, 0.42 * Math.hypot(dx, dy) + 1]);
