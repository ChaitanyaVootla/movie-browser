/**
 * The animal itself: a front body that is driven, and eight feet. A foot on the ground stays where it was put until its
 * turn comes to step; the legs are solved to the feet, never the other way round. Pure: seconds, px, world space (y up).
 */
import { clamp, stepSpring, type Spring } from "../kit";
import { LEG, LEG_COUNT, pairOf, SET_A, sideOf, SPINNERET, STAND, WAIST } from "./anatomy";
import { axesOnPane, dist, mix, sub, tipped, toWorld, wrapAngle, type Axes, type V3 } from "./vec";

/** What the feet stand on. Pane px, y up. */
export interface Ground {
  /** Height of the surface here. */
  z: (x: number, y: number) => number;
  /** The best hold within `r` px of here: a letter's edge, a thread of a web, else the same place. */
  hold: (x: number, y: number, r: number) => { x: number; y: number };
}
export const PANE: Ground = { z: () => 0, hold: (x, y) => ({ x, y }) };

export type Grip = "ground" | "air" | "line";
export interface Foot {
  grip: Grip;
  at: V3;
  /** Share of the current step, or -1 while it stands. */
  swing: number;
  time: number;
  from: V3;
  to: V3;
  /** Where in its cycle it was last. */
  ph: number;
  /** In the air: how fast it moves. */
  v: V3;
  /** On a thread: px from the thread's end. */
  along: number;
}
export type AirPose = "hang" | "climb" | "tuck" | "brace" | "reach" | "carry";

export interface Animal {
  /** Body length, px. */
  size: number;
  /** The front body, on or off the pane. */
  c: V3;
  /** Heading on the pane, radians. */
  heading: number;
  /** Forward speed px/s, turning speed rad/s. */
  speed: number;
  turn: number;
  phase: number;
  feet: Foot[];
  /** True while the body stands on its feet. */
  standing: boolean;
  /** Off the pane: its own axes. */
  axes: Axes;
  air: AirPose;
  // How the body sits on the legs.
  height: Spring;
  pitch: Spring;
  roll: Spring;
  yaw: Spring;
  rideX: Spring;
  rideY: Spring;
  bellyPitch: Spring;
  bellyYaw: Spring;
  /** Wanted height and pitch on top of the usual (crouch, threat). */
  crouch: number;
  rear: number;
  /** Front legs held up at something, 0..1. */
  threat: number;
  /** One leg feels ahead: which, how far through (0..1, or -1), and how often it taps. */
  feel: { leg: number; t: number; taps: number; time: number };
  /** Palps: seconds of drumming left. */
  drum: number;
  clock: number;
  settle: number;
}

const spring = (x = 0): Spring => ({ x, v: 0 });
const OFFSET: readonly number[] = LEG.map((_, i) => (SET_A.includes(i) ? 0 : 0.5) + (3 - pairOf(i)) * 0.035);
const frac = (v: number) => v - Math.floor(v);

export function createAnimal(size: number, x: number, y: number, heading: number): Animal {
  const a: Animal = {
    size, c: [x, y, STAND * size], heading, speed: 0, turn: 0, phase: 0, feet: [], standing: true, axes: axesOnPane(heading), air: "hang",
    height: spring(STAND), pitch: spring(), roll: spring(), yaw: spring(), rideX: spring(), rideY: spring(), bellyPitch: spring(), bellyYaw: spring(),
    crouch: 0, rear: 0, threat: 0, feel: { leg: 0, t: -1, taps: 2, time: 1 }, drum: 0, clock: 0, settle: 0,
  };
  a.feet = LEG.map((_, i) => {
    const at = homeOf(a, i);
    return { grip: "ground", at, swing: -1, time: 0.1, from: at, to: at, ph: 0, v: [0, 0, 0], along: 0 };
  });
  return a;
}

/** Where foot `i` belongs when the body is (or will be) here. */
function homeOf(a: Animal, i: number, c: V3 = a.c, heading = a.heading): V3 {
  const [x, y] = LEG[i].home;
  const [cos, sin] = [Math.cos(heading), Math.sin(heading)];
  return [c[0] + (sin * x + cos * y) * a.size, c[1] + (-cos * x + sin * y) * a.size, 0];
}
/** Steps come quicker when it runs, and longer. */
function strideOf(bodyLengths: number): { length: number; duty: number } {
  return { length: clamp(0.46 + 0.075 * bodyLengths, 0.46, 1.12), duty: clamp(0.66 - 0.022 * bodyLengths, 0.5, 0.66) };
}

const footSpeed = (a: Animal) => Math.abs(a.speed) + Math.abs(a.turn) * 0.7 * a.size;

function lift(foot: Foot, time: number): void {
  foot.swing = 0;
  foot.time = time;
  foot.from = foot.at;
  foot.grip = "ground";
}
const neighbours = (i: number): number[] => [i ^ 1, i - 2, i + 2].filter((k) => k >= 0 && k < LEG_COUNT);

/** One step of walking, turning or standing. `speed` and `turn` were set by the caller. */
export function stepOnFeet(a: Animal, dt: number, ground: Ground): void {
  a.standing = true;
  a.clock += dt;
  a.heading = wrapAngle(a.heading + a.turn * dt);
  const way: V3 = [Math.cos(a.heading), Math.sin(a.heading), 0];
  a.c = [a.c[0] + way[0] * a.speed * dt, a.c[1] + way[1] * a.speed * dt, a.c[2]];
  const quick = footSpeed(a);
  const { length, duty } = strideOf(quick / a.size);
  const cycles = quick / (length * a.size);
  const moving = quick > 0.12 * a.size;
  if (moving) {
    // Off at once: the set whose turn is nearest lifts now, not a moment later.
    if (a.settle > 0.12) a.phase = duty - 0.02 + (frac(a.phase) > 0.5 ? 0.5 : 0);
    a.phase += cycles * dt;
    a.settle = 0;
  } else a.settle += dt;
  const stance = moving ? duty / cycles : 0;
  const land = (i: number, left: number): V3 => {
    const t = left + stance * 0.5;
    const turned = a.heading + a.turn * t;
    const mid = a.heading + a.turn * t * 0.5;
    const c: V3 = [a.c[0] + Math.cos(mid) * a.speed * t, a.c[1] + Math.sin(mid) * a.speed * t, 0];
    const h = homeOf(a, i, c, turned);
    const g = ground.hold(h[0], h[1], a.size * 0.15);
    return [g.x, g.y, ground.z(g.x, g.y)];
  };
  let inAir = 0;
  a.feet.forEach((f) => (inAir += f.swing >= 0 ? 1 : 0));
  a.feet.forEach((f, i) => {
    if (f.grip !== "ground") {
      if (reserved(a, i)) return;
      lift(f, 0.14);
    }
    const ph = frac(a.phase + OFFSET[i]);
    if (f.swing < 0 && moving) {
      if (f.ph < duty && ph >= duty) lift(f, clamp((1 - duty) / cycles, 0.05, 0.17));
      else {
        // Left behind (a sudden turn): it may not be dragged, so it steps now.
        const off = dist(f.at, homeOf(a, i)) / a.size;
        if (off > 0.62 && neighbours(i).every((k) => a.feet[k].swing < 0 || off > 0.8)) lift(f, 0.07);
      }
    }
    f.ph = ph;
    if (f.swing < 0 && !moving && a.settle > 0.09 && inAir < 2) {
      // It has stopped: feet that stand badly are put right, one or two at a time.
      const off = dist([f.at[0], f.at[1], 0], homeOf(a, i)) / a.size;
      if (off > 0.24 && neighbours(i).every((k) => a.feet[k].swing < 0)) {
        lift(f, 0.13);
        inAir++;
      }
    }
    if (f.swing < 0) return;
    f.swing += dt / f.time;
    if (f.swing < 0.7 || f.to === f.from) f.to = land(i, Math.max(0, 1 - f.swing) * f.time);
    if (f.swing >= 1) {
      f.swing = -1;
      f.at = f.to;
      return;
    }
    const s = f.swing;
    const go = s * s * (3 - 2 * s);
    // Up quickly, over, and set down from above.
    const high = (0.1 + 0.05 * Math.min(1, dist(f.from, f.to) / (a.size * 0.6))) * a.size * Math.sin(Math.PI * Math.pow(s, 0.82));
    const p = mix(f.from, f.to, go);
    f.at = [p[0], p[1], p[2] + high];
  });
  sit(a, dt, ground, moving);
  a.axes = axesOnPane(a.heading);
}
/** Feet that are busy with something else: a leg that feels ahead, front legs held up. */
function reserved(a: Animal, i: number): boolean {
  if (a.feel.t >= 0 && a.feel.leg === i) return true;
  return a.threat > 0.05 && pairOf(i) === 0;
}

/** Height, lean and sway of the body over the feet that stand. */
function sit(a: Animal, dt: number, ground: Ground, moving: boolean): void {
  let [x, y, z, n] = [0, 0, 0, 0];
  let [left, right] = [0, 0];
  a.feet.forEach((f, i) => {
    if (f.grip !== "ground" || f.swing >= 0) return;
    const h = homeOf(a, i);
    x += f.at[0] - h[0];
    y += f.at[1] - h[1];
    z += f.at[2];
    if (sideOf(i) < 0) left++;
    else right++;
    n++;
  });
  const k = n || 1;
  const beat = a.phase * Math.PI * 2;
  const run = moving ? clamp(footSpeed(a) / (4 * a.size), 0.25, 1) : 0;
  stepSpring(a.rideX, clamp((x / k) * 0.2, -0.07 * a.size, 0.07 * a.size), dt, 7, 0.8);
  stepSpring(a.rideY, clamp((y / k) * 0.2, -0.07 * a.size, 0.07 * a.size), dt, 7, 0.8);
  stepSpring(a.height, STAND + a.crouch + 0.016 * Math.sin(beat * 2) * run, dt, 7.5, 0.55);
  // It leans towards the side that carries it, noses up when it sets off and down when it stops.
  stepSpring(a.roll, clamp((right - left) * 0.028, -0.1, 0.1), dt, 7, 0.55);
  stepSpring(a.pitch, a.rear, dt, 5.5, 0.5);
  stepSpring(a.yaw, 0.05 * Math.sin(beat) * run, dt, 9, 0.7);
  belly(a, dt, -a.turn * 0.055);
  const low = ground.z(a.c[0], a.c[1]);
  const goal = n ? Math.max(z / k, low * 0.6) : low;
  a.c[2] += (goal + a.height.x * a.size - a.c[2]) * (1 - Math.exp(-dt * 22));
  a.drum = Math.max(0, a.drum - dt);
}
function belly(a: Animal, dt: number, yaw: number): void {
  stepSpring(a.bellyPitch, 0, dt, 3.4, 0.32);
  stepSpring(a.bellyYaw, clamp(yaw, -0.35, 0.35), dt, 4, 0.4);
}

/** The body is thrown or pulled up: it answers with the nose and the heavy belly. */
export function jolt(a: Animal, pitch: number, bellyPitch = -pitch * 0.8): void {
  a.pitch.v += pitch;
  a.bellyPitch.v += bellyPitch;
}

/** Feet in the air, in body lengths: [x to its own side, y, z], front pair to hind pair. */
const POSES: Record<AirPose, readonly V3[]> = {
  hang: [[0.3, 0.86, -0.34], [0.62, 0.52, -0.36], [0.56, -0.12, -0.36], [0.34, -0.86, -0.26]],
  climb: [[0.2, 1.1, -0.1], [0.3, 0.9, -0.1], [0.62, -0.1, -0.34], [0.36, -1.02, -0.2]],
  tuck: [[0.17, 0.4, -0.34], [0.27, 0.27, -0.38], [0.27, -0.12, -0.38], [0.24, -0.42, -0.34]],
  brace: [[0.62, 1.1, -0.06], [1.04, 0.52, -0.1], [0.94, -0.3, -0.1], [0.62, -1.1, -0.04]],
  reach: [[0.36, 1.26, 0.0], [0.7, 0.96, -0.12], [0.56, -0.66, -0.2], [0.32, -1.34, -0.16]],
  carry: [[0.4, 0.98, -0.22], [0.8, 0.56, -0.26], [0.72, -0.2, -0.28], [0.4, -0.98, -0.2]],
};
/** Hanging, one hind foot always holds the thread close behind the spinnerets. */
const HOLDER = 6;
const HOLD: V3 = [0.02, -1.06, 0.04];

function airTarget(a: Animal, i: number): V3 {
  const side = sideOf(i);
  if (i === HOLDER && (a.air === "hang" || a.air === "carry" || a.air === "brace")) return HOLD;
  const [x, y, z] = POSES[a.air][pairOf(i)];
  // Slow, never two legs alike.
  const w = a.clock * (1.1 + 0.13 * i) + i * 1.9;
  const idle = a.air === "hang" ? 0.045 : a.air === "carry" ? 0.06 : 0.012;
  return [x * side + idle * Math.sin(w), y + idle * Math.cos(w * 0.83), z + idle * Math.sin(w * 1.21 + 1)];
}
/** One step of an airborne foot: it is carried along by the body and lags behind it. */
export function stepFootInAir(a: Animal, i: number, target: V3, dt: number, hz = 6): void {
  const f = a.feet[i];
  f.grip = "air";
  f.swing = -1;
  const goal = toWorld(a.c, a.axes, target, a.size);
  const w = 2 * Math.PI * hz;
  const n = Math.max(1, Math.ceil(dt / 0.009));
  const h = dt / n;
  for (let s = 0; s < n; s++) for (let k = 0; k < 3; k++) {
    f.v[k] += (w * w * (goal[k] - f.at[k]) - 2 * 0.62 * w * f.v[k]) * h;
    f.at[k] += f.v[k] * h;
  }
  // Never further than the leg can reach.
  const hip = toWorld(a.c, a.axes, LEG[i].hip, a.size);
  const most = LEG[i].lengths.reduce((s, l) => s + l, 0) * 0.97 * a.size;
  const d = dist(hip, f.at);
  if (d > most) f.at = mix(hip, f.at, most / d);
}
/** Lets go of whatever it held. The array is copied: feet share their first positions. */
export function letGo(f: Foot): void {
  if (f.grip !== "air") f.v = [0, 0, 0];
  f.grip = "air";
  f.swing = -1;
  f.at = [...f.at];
}
/** Off the pane: the body was placed by the caller; springs of the belly and the free feet follow. */
export function stepInAir(a: Animal, dt: number, free: (i: number) => boolean = () => true, hz = 6): void {
  a.standing = false;
  a.clock += dt;
  a.speed = 0;
  a.turn = 0;
  a.settle = 0;
  for (const s of [a.roll, a.yaw, a.rideX, a.rideY]) stepSpring(s, 0, dt, 5, 0.7);
  stepSpring(a.pitch, 0, dt, 5, 0.55);
  stepSpring(a.height, STAND, dt, 5, 0.8);
  belly(a, dt, 0);
  a.drum = Math.max(0, a.drum - dt);
  a.feet.forEach((f, i) => {
    if (!free(i)) return;
    letGo(f);
    stepFootInAir(a, i, airTarget(a, i), dt, hz);
  });
}

const smooth = (t: number) => t * t * (3 - 2 * t);

/** A front leg that feels ahead, and front legs held up at something: their feet leave the ground. */
export function stepGestures(a: Animal, dt: number): void {
  if (a.feel.t >= 0) {
    const g = a.feel;
    g.t += dt / g.time;
    const f = a.feet[g.leg];
    if (g.t >= 1) {
      g.t = -1;
      f.grip = "ground";
      lift(f, 0.12);
      f.to = f.from;
    } else {
      const [x, y] = LEG[g.leg].home;
      const out = smooth(clamp(g.t / 0.22, 0, 1)) * smooth(clamp((1 - g.t) / 0.16, 0, 1));
      const tap = Math.abs(Math.cos(clamp((g.t - 0.2) / 0.64, 0, 1) * Math.PI * g.taps));
      letGo(f);
      stepFootInAir(a, g.leg, [x * (1 - 0.18 * out) + 0.06 * Math.sin(g.t * 9) * out, y + 0.2 * out, -STAND + 0.05 + 0.24 * out * tap], dt, 9);
    }
  }
  if (a.threat > 0.05)
    for (const i of [0, 1]) {
      const side = sideOf(i);
      letGo(a.feet[i]);
      const k = a.threat;
      const wave = 0.035 * Math.sin(a.clock * 7 + i * 1.3);
      stepFootInAir(a, i, [side * (0.5 - 0.06 * k), 0.93 - 0.2 * k, -STAND + (0.92 + wave) * k], dt, 6.5);
    }
}
/** The next foot of its line comes down later, so it is lifted like a step. */
export const plant = (f: Foot, time = 0.12): void => {
  if (f.grip === "ground") return;
  lift(f, time);
  f.to = f.from;
};

/** The body as it is drawn: carried by the legs, with its lean and its lag. */
export function chestOf(a: Animal): { at: V3; axes: Axes } {
  const at: V3 = a.standing ? [a.c[0] + a.rideX.x, a.c[1] + a.rideY.x, a.c[2]] : a.c;
  return { at, axes: tipped(a.axes, a.pitch.x, a.roll.x, a.yaw.x) };
}
/** The heavy hind body hangs on a thin waist and swings behind. */
export function bellyOf(a: Animal, chest = chestOf(a)): { at: V3; axes: Axes } {
  return { at: toWorld(chest.at, chest.axes, WAIST, a.size), axes: tipped(chest.axes, a.bellyPitch.x - a.pitch.x * 0.75, -a.roll.x * 0.4, a.bellyYaw.x - a.yaw.x) };
}
export function spinneretOf(a: Animal): V3 {
  const b = bellyOf(a);
  return toWorld(b.at, b.axes, sub(SPINNERET, WAIST), a.size);
}

