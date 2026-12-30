/**
 * A flight from one perch to another through given points: where he is, how he is
 * turned, and every beat of the wings. Lengths in px with y down (z towards us);
 * poses in bird lengths. Pure.
 */
import { clamp, lerp } from "../kit/geometry";
import { between, type Rng } from "../kit/rng";
import { beat, beatAt, DOWN, jerk, keyed, pulse, ride, unfold, type Beat } from "./motion";
import { FOLDED, mixWing, standing, type Pose, type WingPose } from "./pose";
import { add, at, basis, unwind, type V3 } from "./vec";

export interface Spot {
  x: number;
  y: number;
  z: number;
}
/** A point of the way with its time in ms from the leap. */
export interface Knot extends Spot {
  t: number;
}

export interface Flight {
  knots: readonly Knot[];
  speeds: readonly Spot[];
  /** Where he faces along the way, every COURSE_MS; one unbroken curve, so a turn never flips over to the other side. */
  course: readonly number[];
  /** Crouch before the leap, ms. */
  windup: number;
  /** Leap to touchdown, ms. */
  ms: number;
  beats: readonly Beat[];
  /** Facing before and after. */
  from: number;
  to: number;
  unit: number;
  /** Already on the wing at the start (px per ms), or not landing at the end. */
  air?: Spot;
  open?: boolean;
  /** Length of the braking, ms. */
  brake: number;
}

const lineSpeed = (a: Knot, b: Knot, k: number): Spot => {
  const h = (b.t - a.t) / k;
  return { x: (b.x - a.x) / h, y: (b.y - a.y) / h, z: (b.z - a.z) / h };
};

/** Speed at each knot, px per ms: from a stand he leaves the way of the next knot; he comes in slowing down. */
export function speeds(knots: readonly Knot[], air?: Spot): Spot[] {
  const n = knots.length;
  return knots.map((q, j) => {
    if (j === 0) return air ?? lineSpeed(q, knots[1], 0.9);
    if (j === n - 1) return lineSpeed(knots[n - 2], q, 0.45);
    const [p, r] = [knots[j - 1], knots[j + 1]];
    const [h0, h1] = [q.t - p.t, r.t - q.t];
    const [a, b] = [lineSpeed(p, q, h1 / (h0 + h1)), lineSpeed(q, r, h0 / (h0 + h1))];
    return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
  });
}

/** Place on the way: a smooth curve through the knots (their times are not even). */
export function along({ knots, speeds: v }: Pick<Flight, "knots" | "speeds">, t: number): Spot {
  const n = knots.length;
  if (t <= knots[0].t) return knots[0];
  if (t >= knots[n - 1].t) return knots[n - 1];
  let i = 0;
  while (t >= knots[i + 1].t) i++;
  const [a, b, va, vb] = [knots[i], knots[i + 1], v[i], v[i + 1]];
  const h = b.t - a.t;
  const k = (t - a.t) / h;
  const [k2, k3] = [k * k, k * k * k];
  const [q0, q1, q2, q3] = [2 * k3 - 3 * k2 + 1, (k3 - 2 * k2 + k) * h, 3 * k2 - 2 * k3, (k3 - k2) * h];
  return { x: q0 * a.x + q1 * va.x + q2 * b.x + q3 * vb.x, y: q0 * a.y + q1 * va.y + q2 * b.y + q3 * vb.y, z: q0 * a.z + q1 * va.z + q2 * b.z + q3 * vb.z };
}

/** Three heavy beats off the perch, then rows of lighter ones with glides between them, then the braking beats. */
export function planBeats(rng: Rng, ms: number, brake: number, air: boolean, open: boolean): Beat[] {
  const out: Beat[] = [];
  let t = air ? 0 : -40;
  const push = (length: number, amp: number) => {
    out.push({ t0: t, ms: length, amp });
    t += length;
  };
  const stop = open ? ms : ms - brake + 60;
  for (const [length, amp] of air ? [[270, 0.95]] : [[345, 1.24], [290, 1.12], [265, 1.02]]) if (t < stop - 90) push(Math.min(length, Math.max(200, stop - t)), amp);
  while (t < stop - 200) {
    if (rng() < 0.45 && t < stop - 700 && t > 1000) t += between(rng, 230, 480);
    const row = 2 + Math.floor(rng() * 3);
    for (let i = 0; i < row && t < stop - 160; i++) push(between(rng, 238, 285), between(rng, 0.62, 0.9) + (i === 0 ? 0.1 : 0));
  }
  if (open) return out;
  t = Math.max(t, stop);
  for (const [length, amp] of [[215, 0.95], [190, 1.05], [170, 0.8]]) if (t < ms - 60) push(length, amp);
  return out;
}

export function planFlight(rng: Rng, knots: readonly Knot[], from: number, to: number, unit: number, more: { air?: Spot; open?: boolean } = {}): Flight {
  const ms = knots[knots.length - 1].t;
  const brake = more.open ? 0 : Math.min(620, ms * 0.62);
  const way = { knots, speeds: speeds(knots, more.air), ms };
  let yaw = from;
  const course = Array.from({ length: Math.ceil(ms / COURSE_MS) + 1 }, (_, i) => {
    const go = heading(way, i * COURSE_MS);
    // Going straight up or down says nothing about where he faces.
    yaw += (unwind(go.yaw, yaw) - yaw) * jerk((go.flat - 0.03) / 0.12);
    return yaw;
  });
  const end = unwind(to, course[Math.floor((ms - brake * 0.6) / COURSE_MS)]);
  return { ...way, course, windup: more.air ? 0 : ms < 700 ? 150 : 230, beats: planBeats(rng, ms, brake, !!more.air, !!more.open), from, to: end, unit, brake, ...more };
}

/** The braking wings: up and back, open like a cape. */
const BRAKE: WingPose = { stroke: 0.62, sweep: -0.2, twist: 0.42, flex: 0.18, hand: 0.05, bend: 0.3, spread: 1 };
/** Thrown up for the leap. */
const RAISED: WingPose = { stroke: 1.12, sweep: -0.14, twist: 0.05, flex: 0.12, hand: 0.05, bend: 0.05, spread: 0.9 };

export interface Frame extends Spot {
  pose: Pose;
  /** 0..1 how hard the wings press on the air now (downwash). */
  press: number;
  speed: number;
}

const COURSE_MS = 20;
const facing = ({ course }: Flight, t: number): number => {
  const s = clamp(t / COURSE_MS, 0, course.length - 1.001);
  const i = Math.floor(s);
  return lerp(course[i], course[i + 1], s - i);
};

const heading = (f: Pick<Flight, "knots" | "speeds" | "ms">, t: number, step = 34): { yaw: number; climb: number; speed: number; flat: number } => {
  const [a, b] = [along(f, clamp(t - step, 1, f.ms - 2 * step)), along(f, clamp(t + step, 1 + 2 * step, f.ms))];
  const [dx, dy, dz] = [b.x - a.x, a.y - b.y, b.z - a.z];
  const flat = Math.hypot(dx, dz);
  return { yaw: Math.atan2(-dz, dx), climb: Math.atan2(dy, flat + 0.35 * Math.abs(dy) + 1e-3), speed: Math.hypot(flat, dy) / (2 * step), flat: flat / (2 * step) };
};

/** The flight at `t` ms from the leap (negative = the crouch before it). */
export function flightAt(f: Flight, t: number): Frame {
  const spot = along(f, t);
  const u = f.unit;
  const go = heading(f, t);
  const rate = clamp((facing(f, t + 110) - facing(f, t - 60)) / 0.17, -5, 5);
  // Turning out of the start and into the landing.
  const out = f.air ? jerk(t / 420) : jerk((t + 60) / 330);
  const home = f.open ? 0 : jerk((t - (f.ms - f.brake * 0.84)) / (f.brake * 0.76));
  const yaw = lerp(lerp(f.from, facing(f, t), out), f.to, home);

  const b = beatAt(f.beats, t);
  const brake = f.open ? 0 : pulse(t, f.ms - f.brake, f.ms + 400, f.brake * 0.53, 100);
  const crouch = f.air ? 0 : keyed(t, [[-f.windup, 0], [-70, 1], [40, 0]]);
  const lift = jerk((t + 70) / 150);
  const air = (f.air ? 1 : jerk(t / 240)) * (f.open ? 1 : 1 - jerk((t - f.ms + 170) / 170));
  const p = standing(yaw);
  const flying = (f.air ? 1 : jerk((t + 30) / 260)) * (1 - brake);

  // Trunk: upright on the perch and when braking, along the way in between; it rides each beat.
  const pitch = lerp(lerp(0.8 - 0.42 * crouch, 0.14 + go.climb * 0.6 + 0.07 * b.amp * Math.sin((b.phase - 0.1) * Math.PI * 2), flying), 1.05, brake * 0.85);
  const bank = clamp(-rate * (0.16 + go.speed * 0.42), -1.05, 1.05) * flying;
  const bob = 0.062 * b.amp * ride(b.phase) * air;
  p.pitch = pitch;
  p.roll = bank;
  const body = basis(yaw, pitch, bank);
  const o: V3 = [body.f[0] * (-0.035 + 0.08 * crouch), 0.455 - 0.12 * crouch + bob, body.f[2] * (-0.035 + 0.08 * crouch)];
  [p.x, p.y, p.z] = o;

  // The head goes ahead, level, and takes only a little of the bob and the bank.
  const reach = lerp(0.34, 0.4, flying);
  const ho = add(at(body, [o[0], o[1] - bob * 0.65, o[2]], reach, lerp(0.09, 0.05, flying), 0), [0, 1, 0], lerp(0.09, 0.015, flying) - 0.05 * crouch);
  [p.hx, p.hy, p.hz] = ho;
  p.hyaw = lerp(yaw, lerp(facing(f, t + 170), f.to, home), 0.7);
  p.hpitch = lerp(-0.08 + 0.15 * crouch, clamp(go.climb * 0.5, -0.5, 0.5) - 0.05, flying) - 0.28 * brake * (1 - home * 0.6);
  p.hroll = bank * 0.3;

  // Wings: thrown up in the crouch, then the beats; at the end the cape.
  let left = beat(b.phase, b.amp);
  let right = left;
  if (t < 0) left = right = lift > 0 ? mixWing(unfold(RAISED, jerk((t + 175) / 165)), left, jerk((t + 40) / 40)) : { ...FOLDED };
  if (brake > 0) {
    const flutter = beat(b.phase, 0.9 * b.amp);
    const cape: WingPose = { ...BRAKE, stroke: BRAKE.stroke + (flutter.stroke - 0.3) * 0.62 * Math.min(1, b.amp * 1.6), sweep: BRAKE.sweep + flutter.sweep * 0.7, hand: flutter.hand * 0.8, bend: BRAKE.bend + flutter.bend * 0.4, flex: BRAKE.flex + flutter.flex * 0.7 };
    left = mixWing(left, cape, brake);
    right = mixWing(right, cape, brake);
  }
  // In a bank the inner wing shortens and the outer one reaches.
  const lean = clamp(bank, -1, 1);
  p.left = { ...left, flex: left.flex + Math.max(0, -lean) * 0.14, stroke: left.stroke + 0.1 * lean };
  p.right = { ...right, flex: right.flex + Math.max(0, lean) * 0.14, stroke: right.stroke - 0.1 * lean };

  p.tailFan = clamp(0.16 + 0.5 * Math.abs(lean) + 0.95 * brake + (f.air ? 0 : 0.5 * pulse(t, -120, 420, 200, 260)) - 0.14 * go.speed, 0, 1);
  p.tailPitch = -0.55 * brake + 0.12 * flying - 0.3 * crouch;
  p.tailYaw = -0.2 * lean;
  // Feathers laid flat by the wind.
  p.ruffle = -0.8 * flying;

  // Feet: on the perch until the legs are spent, then trailing, tucked, and swung forward to land.
  const tuck = (f.air ? 0.6 : 1) * jerk((t - 90) / 420) * (f.open ? 1 : 1 - jerk((t - f.ms + f.brake * 0.9) / (f.brake * 0.53)));
  const start = f.knots[0];
  const end = f.knots[f.knots.length - 1];
  const stay = f.air ? 0 : 1 - jerk((t - 30) / 130);
  const reachOut = f.open ? 0 : jerk((t - f.ms + 250) / 250);
  const legs = (side: 1 | -1): V3 => {
    const away = at(body, o, lerp(-0.2, -0.3, tuck), lerp(-0.44, -0.1, tuck), side * 0.055);
    const front = at(body, o, 0.1, -0.44, side * 0.075);
    let foot = mixV(away, front, brake * (1 - tuck));
    const plant = (s: Spot, face: number): V3 => [(s.x - spot.x) / u + Math.sin(face) * 0.075 * side - 0.012 * Math.cos(face), (spot.y - s.y) / u, (s.z - spot.z) / u + Math.cos(face) * 0.075 * side + 0.012 * Math.sin(face)];
    if (stay > 0) foot = mixV(foot, plant(start, f.from), stay);
    if (reachOut > 0) foot = mixV(foot, plant(end, f.to), reachOut * reachOut);
    return foot;
  };
  [p.lx, p.ly, p.lz] = legs(-1);
  [p.rx, p.ry, p.rz] = legs(1);
  p.toes = yaw;
  p.claw = lerp(0, 1.25, jerk((t - 40) / 200) * (1 - brake)) - (f.open ? 0 : 0.5 * pulse(t, f.ms - 480, f.ms - 20, 220, 90));
  p.grip = lerp(0.8, 1, tuck) - (f.open ? 0 : 0.75 * pulse(t, f.ms - 420, f.ms + 20, 200, 60));
  const press = b.phase < DOWN ? Math.sin((Math.PI * b.phase) / DOWN) * b.amp : 0;
  return { ...spot, pose: p, press, speed: go.speed };
}

const mixV = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
