/**
 * Pure: two dragonflies of our own. They sit on the letters with their wings out, and change places the way
 * the real ones fly: a jump up, a dart, a dead stop in the air, another dart, a slow last bit down.
 */
import { between, clamp, stepSpring, type Rng, type Spring } from "../kit";
import type { Cards, Corner, Lumps, Stop, Tone } from "./batch";
import { WING } from "./paint";

type V3 = [number, number, number];
/** The eye looks down on them a little. */
const DOWN = 0.36;
const [CE, SE] = [Math.cos(DOWN), Math.sin(DOWN)];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const add = (a: V3, b: V3, k: number): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const unit = (a: V3): V3 => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const flat = (a: V3): [number, number] => [a[0], -a[1] * CE + a[2] * SE];

export interface Perch {
  letter: number;
  /** From the letter's middle, and over its foot line. */
  u: number;
  v: number;
}
interface Leg {
  x: number;
  y: number;
  /** Seconds in the air on the way there, then standing still there. */
  go: number;
  stay: number;
}
export interface Fly {
  x: number;
  y: number;
  /** Which way it looks: 0 = right, pi = left, over the side towards the viewer. */
  yaw: Spring;
  pitch: Spring;
  roll: Spring;
  perch: number;
  sitting: boolean;
  /** Seconds since it sat down or took off. */
  since: number;
  legs: Leg[];
  from: { x: number; y: number };
  t: number;
  beat: number;
  /** A little bounce as it sits down. */
  sag: Spring;
  tones: readonly [Tone, Tone, Tone];
  size: number;
  hue: number;
  seed: number;
}

const COATS: readonly (readonly [Tone, Tone, Tone])[] = [
  [[0.045, 0.15, 0.085], [0.012, 0.03, 0.026], [0.1, 0.24, 0.17]],
  [[0.26, 0.105, 0.022], [0.045, 0.018, 0.01], [0.36, 0.2, 0.05]],
];

export function newFly(rng: Rng, which: number, perch: number, size: number): Fly {
  const right = which === 0;
  const yaw = right ? 0.62 : Math.PI - 0.55;
  return {
    x: 0, y: 0, yaw: { x: yaw, v: 0 }, pitch: { x: 0.12, v: 0 }, roll: { x: 0, v: 0 },
    perch, sitting: true, since: 9, legs: [], from: { x: 0, y: 0 }, t: 0, beat: rng() * 6, sag: { x: 0, v: 0 },
    tones: COATS[which % 2], size, hue: rng(), seed: rng() * 9,
  };
}

/** Sends it to a perch over one to three stops in the air inside the box. */
export function takeOff(f: Fly, rng: Rng, to: number, box: { left: number; right: number; top: number; bottom: number }, stops = 1 + Math.floor(rng() * 3)): void {
  f.sitting = false;
  f.since = 0;
  f.perch = to;
  f.t = 0;
  f.from = { x: f.x, y: f.y };
  const up = Math.max(box.top, f.y - between(rng, 22, 44));
  f.legs = [{ x: f.x + between(rng, -14, 14), y: up, go: between(rng, 0.2, 0.28), stay: between(rng, 0.12, 0.4) }];
  for (let i = 0; i < stops; i++) {
    const last = f.legs[f.legs.length - 1];
    let x = between(rng, box.left, box.right);
    if (Math.abs(x - last.x) < 70) x = clamp(last.x + (x < last.x ? -1 : 1) * 110, box.left, box.right);
    const y = between(rng, box.top, box.bottom);
    f.legs.push({ x, y, go: 0.16 + Math.hypot(x - last.x, y - last.y) * 0.0011, stay: between(rng, 0.25, 1.1) });
  }
}

/** Fast away, a hard stop with a hair too much. */
const dart = (t: number): number => {
  const k = 1 - (1 - t) ** 3.2;
  return k + 0.05 * Math.sin(Math.PI * clamp((t - 0.55) / 0.45, 0, 1));
};

/** `seat` is where its perch is now, on the screen. */
export function stepFly(f: Fly, dt: number, seat: { x: number; y: number }): void {
  f.since += dt;
  stepSpring(f.sag, 0, dt, 3.4, 0.3);
  if (f.sitting) {
    [f.x, f.y] = [seat.x, seat.y - 7 * f.size];
    stepSpring(f.pitch, 0.13, dt, 2.4, 0.6);
    stepSpring(f.roll, 0, dt, 2.4, 0.6);
    return;
  }
  f.t += dt;
  f.beat += dt * 172;
  const leg = f.legs[0];
  // The last bit: down onto the letter, slower and slower.
  const goal = leg ?? { x: seat.x, y: seat.y - 7 * f.size, go: 0.62, stay: 0 };
  const k = clamp(f.t / goal.go, 0, 1);
  const e = leg ? dart(k) : 1 - (1 - k) ** 2;
  const [ox, oy] = [f.x, f.y];
  const hang = leg && k >= 1 ? 1 : 0;
  f.x = f.from.x + (goal.x - f.from.x) * e + hang * 1.6 * Math.sin(f.since * 9 + f.seed);
  f.y = f.from.y + (goal.y - f.from.y) * e + hang * 1.9 * Math.sin(f.since * 6.7 + f.seed * 2);
  const vx = dt > 0 ? (f.x - ox) / dt : 0;
  const vy = dt > 0 ? (f.y - oy) / dt : 0;
  const right = Math.cos(f.yaw.x) > 0;
  const dx = goal.x - f.from.x;
  const wants = Math.abs(dx) > 24 ? dx > 0 : right;
  stepSpring(f.yaw, wants ? 0.5 : Math.PI - 0.5, dt, 3.1, 0.85);
  stepSpring(f.pitch, clamp(-Math.abs(vx) * 0.0007 - vy * 0.0008, -0.6, 0.6) + (leg ? 0.05 : 0.22), dt, 4, 0.6);
  stepSpring(f.roll, clamp(vx * 0.0009, -0.5, 0.5), dt, 4, 0.55);
  if (f.t < goal.go + goal.stay) return;
  f.t = 0;
  f.from = { x: f.x, y: f.y };
  if (leg) f.legs.shift();
  else {
    f.sitting = true;
    f.since = 0;
    f.sag.v = -34;
  }
}

export interface Frame {
  F: V3;
  U: V3;
  S: V3;
}
export function frameOf(f: Fly): Frame {
  const [cy, sy, cp, sp, cr, sr] = [Math.cos(f.yaw.x), Math.sin(f.yaw.x), Math.cos(f.pitch.x), Math.sin(f.pitch.x), Math.cos(f.roll.x), Math.sin(f.roll.x)];
  const F: V3 = [cy * cp, sp, sy * cp];
  const S0 = unit(cross(F, [0, 1, 0]));
  const U0 = cross(S0, F);
  return { F, S: add([S0[0] * cr, S0[1] * cr, S0[2] * cr], U0, sr), U: add([U0[0] * cr, U0[1] * cr, U0[2] * cr], S0, -sr) };
}

/** Raises a wing by `up` and sweeps it forward by `on`. */
function wingAt(cards: Cards, f: Fly, fr: Frame, side: number, hind: boolean, up: number, on: number, alpha: number): void {
  const k = f.size;
  const L = (hind ? 32 : 34) * k;
  const root = add(add([0, 0, 0], fr.F, (hind ? -2.6 : 2.2) * k), fr.U, 3.4 * k);
  const out = unit(add(add([0, 0, 0], fr.S, side * Math.cos(up)), fr.U, Math.sin(up)));
  const d = unit(add(out, fr.F, on));
  const n = cross(d, fr.F);
  const chord = unit(cross(n, d));
  const c = chord[0] * fr.F[0] + chord[1] * fr.F[1] + chord[2] * fr.F[2] > 0 ? chord : ([-chord[0], -chord[1], -chord[2]] as V3);
  const px = L / (WING.width - 16);
  const corner = (u: number, v: number): Corner => {
    const p = add(add(root, d, (u * WING.width - 8) * px), c, (44 - v * (WING.height / 2)) * px);
    const [x, y] = flat(p);
    return [f.x + x, f.y + y, u, (v + (hind ? 1 : 0)) / 2];
  };
  // The lamp flashes on it when it lies the right way.
  const nn = unit(n);
  const glint = Math.abs(nn[0] * -0.2 + nn[1] * 0.87 + nn[2] * 0.45) ** 14;
  cards.card(corner(0, 0), corner(1, 0), corner(0, 1), corner(1, 1), [0.17 + 0.9 * glint, alpha, f.hue + (hind ? 0.2 : 0), 1.1]);
}

/** The wings on one side: `near` = the side towards the viewer. */
export function drawWings(cards: Cards, f: Fly, near: boolean): void {
  const fr = frameOf(f);
  const side = fr.S[2] > 0 === near ? 1 : -1;
  if (f.sitting) {
    // Out flat, a little forward and down; it shrugs now and then.
    const shrug = 0.22 * Math.exp(-f.since * 3) * Math.cos(f.since * 21);
    wingAt(cards, f, fr, side, true, 0.10 + shrug, -0.16, 1);
    wingAt(cards, f, fr, side, false, 0.20 + shrug, 0.10, 1);
    return;
  }
  // Thirty beats a second: the eye sees several places at once. Fore and hind wings take turns.
  for (let i = 0; i < 3; i++) {
    const b = f.beat + (i * 2 * Math.PI) / 3.4;
    wingAt(cards, f, fr, side, true, 0.12 + 0.62 * Math.sin(b + 1.9), -0.16, 0.44);
    wingAt(cards, f, fr, side, false, 0.18 + 0.66 * Math.sin(b), 0.08, 0.44);
  }
}

/** Half widths along the body from the tail's end to the head, in units, and how far each stands behind the thorax. */
const BODY: readonly (readonly [at: number, w: number, coat: 0 | 1 | 2])[] = [
  [-42, 0.7, 1], [-40, 1.5, 1], [-38.4, 1.55, 0], [-35, 1.6, 0], [-34, 1.7, 1], [-33, 1.65, 0], [-29.5, 1.5, 0], [-28.6, 1.6, 1], [-27.6, 1.5, 0], [-24, 1.4, 0], [-23, 1.5, 1], [-22, 1.4, 0], [-18.6, 1.45, 0], [-17.6, 1.6, 1], [-16.6, 1.55, 0],
  [-13, 1.9, 0], [-12, 2.1, 1], [-11, 2.2, 0], [-8, 2.5, 0], [-6.6, 2.1, 1], [-5.4, 3.1, 0], [-3, 4.5, 0], [-1.2, 4.9, 2], [0.4, 4.9, 1], [2, 4.7, 2], [4, 4.1, 0], [5.8, 2.6, 1], [6.8, 1.1, 1],
];

export function drawBody(out: Lumps, f: Fly, feet: { x: number; y: number }): void {
  const fr = frameOf(f);
  const k = f.size;
  const pump = f.sitting ? 0.25 * Math.sin(f.since * 5.2) * Math.exp(-(((f.since % 7) - 1.2) ** 2)) : 0;
  const at = (a: number, up = 0, side = 0): [number, number] => {
    // The abdomen hangs in a shallow bow.
    const back = Math.max(0, -a - 6);
    const p = add(add(add([0, 0, 0], fr.F, a * k), fr.U, (up - back * back * 0.0022 + back * (0.05 + pump * 0.1)) * k), fr.S, side * k);
    const [x, y] = flat(p);
    return [f.x + x, f.y + y - f.sag.x * 0.1];
  };
  const legs = (near: boolean) => {
    const side = fr.S[2] > 0 === near ? 1 : -1;
    const tone: Tone = [0.02, 0.014, 0.008];
    for (const i of [-1, 0, 1]) {
      const [hx, hy] = at(i * 1.8 + 1.5, -2.6, side * 1.6);
      const spread = f.sitting ? { x: feet.x + (i * 5.6 + 1) * Math.cos(f.yaw.x) * k + side * 1.6 * fr.S[0] * k, y: feet.y + side * 1.2 * k } : { x: hx - Math.cos(f.yaw.x) * (6 + i) * k, y: hy + 4 * k };
      const knee = { x: (hx + spread.x) / 2 + i * 1.8 * k, y: Math.min(hy, spread.y) - 0.4 * k };
      out.ribbon([{ x: hx, y: hy, w: 0.5 * k, tone }, { ...knee, w: 0.42 * k, tone }, { ...spread, w: 0.3 * k, tone }], 0.4);
    }
  };
  legs(false);
  const stops: Stop[] = BODY.map(([a, w, coat]) => {
    const [x, y] = at(a);
    return { x, y, w: w * k, tone: f.tones[coat] };
  });
  out.ribbon(stops, 1.9);
  legs(true);
  const [hx, hy] = at(8.6, 0.4);
  const [nx, ny] = at(12, 0.4);
  out.lump(hx, hy, 3 * k, 2.6 * k, nx - hx, ny - hy, f.tones[1], 1.2);
  const eyes = fr.S[2] > 0 ? [-1, 1] : [1, -1];
  for (const s of eyes) {
    const [ex, ey] = at(9.2, 1.1, s * 2.1);
    out.lump(ex, ey, 2.7 * k, 2.4 * k, nx - hx, ny - hy, f.tones[2], 1.95);
  }
}

/** Flat places near the top of a letter where it can sit. `tops` = the ink's height per unit of width, from the left of the box. */
export function perchesOf(tops: ArrayLike<number>, left: number, right: number): { u: number; v: number }[] {
  const n = tops.length;
  let high = 0;
  for (let i = 0; i < n; i++) high = Math.max(high, tops[i]);
  const found: { u: number; v: number; bad: number }[] = [];
  const reach = 8;
  for (let i = reach + 2; i < n - reach - 2; i += 2) {
    if (tops[i] < high * 0.86) continue;
    let bad = 0;
    for (let j = -reach; j <= reach; j++) bad = Math.max(bad, Math.abs(tops[i + j] - tops[i]));
    if (bad < 9) found.push({ u: left + ((i + 0.5) / n) * (right - left) - (left + right) / 2, v: tops[i], bad });
  }
  found.sort((a, b) => a.bad - b.bad);
  const out: { u: number; v: number }[] = [];
  for (const f of found) if (out.length < 2 && out.every((o) => Math.abs(o.u - f.u) > 26)) out.push({ u: f.u, v: f.v });
  return out;
}
