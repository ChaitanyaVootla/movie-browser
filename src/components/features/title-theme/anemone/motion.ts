/** What the fish wants, and how the sea moves. Pure: no DOM, no GL. Places are on screen (layer px) with a depth. */
import { clamp, lerp, smoothstep } from "../kit";
import type { FishPose, Vec3, Vec4 } from "./gl-scene";
import type { Seat } from "./layout";
import { routeSeconds, sampleRoute, type Knot } from "./path";
import { leanAt, type Spot, type Stop } from "./places";

/** One surge of the swell and the calm after it, s. */
export const SURGE = 3.1;
export const CALM = 2.9;
/** He gathers himself before he goes, s. */
export const WIND_UP = 0.2;
export const FOCAL = 900;

/** The lens: vanishing point on screen. */
export interface Lens {
  x: number;
  y: number;
}
const nearness = (z: number): number => FOCAL / (FOCAL - z);
export const project = (l: Lens, w: Vec3, s: number): Stop => ({ x: l.x + (w[0] - l.x) * nearness(w[2]), y: l.y + (w[1] - l.y) * nearness(w[2]), z: w[2], s: s * nearness(w[2]) });
export const unproject = (l: Lens, p: Stop): Vec3 => [l.x + (p.x - l.x) / nearness(p.z), l.y + (p.y - l.y) / nearness(p.z), p.z];

export interface Life {
  mode: "home" | "wind" | "swim" | "hide";
  /** Seconds in this mode. */
  t: number;
  /** Seconds into the current surge, and the clocks: the swell (radians), the tail beat, the light on the water. */
  surge: number;
  swell: number;
  beat: number;
  time: number;
  /** At home -1 deep .. 1 leaning out; in hiding 0 .. 1. */
  peek: number;
  peekV: number;
  /** Which way he looks at home: 0 right, PI / 2 at us, PI left. */
  face: number;
  faceV: number;
  wantPeek: number;
  wantFace: number;
  scaredFor: number;
  curiousFor: number;
  /** Hiding: a near miss sends him back in for a moment. */
  duckFor: number;
  shut: number;
  sun: number;
  wantSun: boolean;
  knots: readonly Knot[];
  spot: Spot | null;
  fwd: Vec3;
  roll: number;
  /** What is left of a barrel roll, radians. */
  spin: number;
  bend: number;
  reach: number;
  place: Stop;
  haze: number;
  speed: number;
  kick: Vec4;
  kickT: number;
  /** The hand combs the crown: how far it leans, and how fast. */
  lean: [number, number];
  leanV: [number, number];
  combed: [number, number];
}
export function createLife(): Life {
  return {
    mode: "home", t: 0, surge: 0, swell: 0.6, beat: 0, time: 20, peek: 0.4, peekV: 0, face: 2.42, faceV: 0, wantPeek: 0.42, wantFace: 2.42, scaredFor: 0, curiousFor: 0, duckFor: 0,
    shut: 0, sun: 0, wantSun: false, knots: [], spot: null, fwd: [-1, 0, 0], roll: 0, spin: 0, bend: 0, reach: 0.25, place: { x: 0, y: 0, z: 0, s: 1 }, haze: 0, speed: 0,
    kick: [0, 0, 0, 0], kickT: 9, lean: [0, 0], leanV: [0, 0], combed: [0, 0],
  };
}

/** How fast the surge runs now, 0 in the calm. */
export const surgePace = (surge: number): number => (surge < SURGE ? 4 * (surge / SURGE) * (1 - surge / SURGE) : 0);

/** Where he sits in the crown for a given `peek`. */
export function nest(s: Seat, peek: number): Vec3 {
  const out = clamp(peek, -1, 1.15);
  const deep = Math.max(0, -out);
  const lean = Math.max(0, out);
  return [s.x + s.r * (-0.2 - 0.2 * lean + 0.12 * deep), s.y + s.r * (-0.42 - 0.24 * lean + 0.22 * deep), s.r * (0.46 + 0.12 * lean - 0.2 * deep)];
}

/** Something came close at `speed` px/s from direction (dx, dy): slowly = he leans out to look, fast = he ducks. */
export function notice(l: Life, dx: number, dy: number, speed: number, near: number): void {
  if (l.mode !== "home") return;
  if (speed > 950 && near > 0.25) {
    l.scaredFor = 1.3;
    l.curiousFor = 0;
  } else if (l.scaredFor <= 0) {
    l.curiousFor = 1.4;
    // Left, right, or straight at us when it is right in front of him.
    l.wantFace = clamp(Math.PI / 2 - Math.atan2(dx, 60 + Math.abs(dy) * 0.6) * 1.05, 0.5, 2.65);
  }
}

const enter = (l: Life, mode: Life["mode"]): void => {
  l.mode = mode;
  l.t = 0;
};
export function windUp(l: Life): void {
  enter(l, "wind");
  l.scaredFor = l.curiousFor = 0;
}
/** Off along `knots`, to a hiding place or home (null). */
export function setOff(l: Life, knots: readonly Knot[], spot: Spot | null, sun: boolean): void {
  enter(l, "swim");
  l.knots = knots;
  l.spot = spot;
  l.wantSun = sun;
}

const norm = (v: Vec3): Vec3 => {
  const m = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / m, v[1] / m, v[2] / m];
};
const crossed = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const towards = (from: Vec3, to: Vec3, f: number): Vec3 => norm([lerp(from[0], to[0], f), lerp(from[1], to[1], f), lerp(from[2], to[2], f)]);
export const homeHeading = (face: number, peek: number): Vec3 => norm([Math.cos(face), -0.12 - 0.16 * clamp(peek, -0.6, 1), Math.max(0.18, Math.sin(face))]);
/** Frame-rate independent easing towards a target. */
const chase = (now: number, to: number, rate: number, dt: number): number => now + (to - now) * (1 - Math.exp(-dt * rate));

/** "burst" = he may leave now (the wind-up is over), "hid" = in his hiding place, "home" = back in the tentacles. */
export type LifeEvent = "burst" | "hid" | "home" | null;

/** One step; `eyeOn` = where the pointer is, if near. */
export function stepLife(l: Life, dt: number, seat: Seat, lens: Lens, rnd: () => number, eyeOn: { x: number; y: number } | null = null): LifeEvent {
  let event: LifeEvent = null;
  l.time += dt;
  l.t += dt;
  l.surge += dt;
  l.kickT += dt;
  if (l.surge >= SURGE + CALM) {
    l.surge -= SURGE + CALM;
    if (l.curiousFor <= 0 && l.scaredFor <= 0) {
      // A new idea with every surge: further out, back in, a look round.
      l.wantPeek = 0.24 + rnd() * 0.55;
      l.wantFace = rnd() < 0.72 ? 2.1 + rnd() * 0.5 : 0.75 + rnd() * 0.5;
    }
  }
  const pace = l.mode === "home" ? surgePace(l.surge) : 1;
  l.swell += pace * dt * ((Math.PI * 1.5) / SURGE);
  for (const k of ["scaredFor", "curiousFor", "duckFor"] as const) l[k] = Math.max(0, l[k] - dt);
  // The crown follows the hand and swings back past the middle when it is let go.
  for (const i of [0, 1] as const) {
    l.leanV[i] += (46 * (l.combed[i] - l.lean[i]) - 5.2 * l.leanV[i]) * dt;
    l.lean[i] += l.leanV[i] * dt;
  }

  const atHome = l.mode === "home" || l.mode === "wind";
  const hiding = l.mode === "hide" && l.spot !== null;
  const target = l.mode === "wind" ? -0.6 : hiding ? (l.duckFor > 0 ? 0 : leanAt(l.t)) : l.scaredFor > 0 ? -1 : l.curiousFor > 0 ? 1 : l.wantPeek;
  const stiff = l.mode === "wind" || l.scaredFor > 0 ? 260 : hiding ? 60 : 26;
  l.peekV += (stiff * (target - l.peek) - 2 * Math.sqrt(stiff) * 0.8 * l.peekV) * dt;
  l.peek += l.peekV * dt;
  const turn = l.curiousFor > 0 ? 30 : 9;
  l.faceV += (turn * (l.wantFace - l.face) - 2 * Math.sqrt(turn) * l.faceV) * dt;
  l.face += l.faceV * dt;
  const shut = l.scaredFor > 0.3 && atHome ? 1 : l.mode === "wind" ? 0.6 : 0;
  l.shut = chase(l.shut, shut, shut > l.shut ? 11 : 2.4, dt);

  const before = l.place;
  let heading: Vec3 = homeHeading(l.face, l.peek);
  let nimble = 9;
  let bend = clamp(l.faceV * 0.22, -0.4, 0.4);
  let tilt = 0;
  if (l.mode === "swim") {
    const total = routeSeconds(l.knots);
    const [a, b] = [sampleRoute(l.knots, l.t - 0.02), sampleRoute(l.knots, l.t + 0.03)];
    l.place = sampleRoute(l.knots, l.t);
    heading = norm([b.x - a.x, (b.y - a.y) * 0.85, (b.z - a.z) * 1.15]);
    const side = heading[0] * l.fwd[2] - heading[2] * l.fwd[0];
    [nimble, bend, tilt] = [13, clamp(side * 2.4, -0.75, 0.75), clamp(side * 1.5, -0.5, 0.5)];
    l.haze = chase(l.haze, clamp(-l.place.z / 240, 0, 0.4), 8, dt);
    if (l.t >= total) {
      event = l.spot ? "hid" : "home";
      enter(l, l.spot ? "hide" : "home");
      l.peek = 0;
      l.peekV = l.spot ? 0 : -1.6;
      if (!l.spot) {
        [l.scaredFor, l.wantPeek, l.wantSun] = [0.4, 0.7, false];
        const w = nest(seat, 0);
        [l.kick, l.kickT] = [[w[0], w[1], w[2], 0.8], 0];
      }
    }
  } else if (hiding && l.spot) {
    const { hidden, out, look, haze } = l.spot;
    const p = clamp(l.peek, 0, 1.12);
    const bob = Math.sin(l.time * 2.1);
    l.place = { x: lerp(hidden.x, out.x, p) + Math.cos(l.time * 1.3) * 1.5, y: lerp(hidden.y, out.y, p) + bob * 1.6, z: out.z, s: lerp(hidden.s, out.s, clamp(p, 0, 1)) };
    // Nobody comes: he wags himself to make it easy.
    const wag = l.t > 3.3 ? 0.3 * Math.sin(l.t * 7) * smoothstep(0.2, 0.9, Math.sin(l.t * 1.9)) : 0;
    const eager = eyeOn ? clamp((eyeOn.x - l.place.x) / 260, -0.5, 0.5) : 0;
    heading = norm([look[0] + wag + eager, look[1] + 0.05 * bob, look[2]]);
    l.haze = chase(l.haze, haze, 5, dt);
  }
  if (atHome) {
    l.place = project(lens, nest(seat, l.peek), 1);
    l.haze = chase(l.haze, 0, 6, dt);
    if (l.mode === "wind" && l.t >= WIND_UP) {
      event = "burst";
      const w = nest(seat, 0.4);
      [l.kick, l.kickT] = [[w[0], w[1], w[2], 1], 0];
    }
  }
  l.fwd = towards(l.fwd, heading, 1 - Math.exp(-dt * nimble));
  l.bend = chase(l.bend, bend, 9, dt);
  l.roll = chase(l.roll, tilt, 6, dt);
  l.spin = l.spin > 0.01 ? Math.max(0, l.spin - dt * (5 + l.spin * 2.4)) : 0;
  const sun = l.wantSun ? 1 : 0;
  l.sun = chase(l.sun, sun, sun > l.sun ? 2.6 : 1.5, dt);

  const speed = dt > 0 ? Math.hypot(l.place.x - before.x, l.place.y - before.y) / dt : 0;
  l.speed = chase(l.speed, Math.min(speed, 1500), 8, dt);
  const effort = l.mode === "swim" ? clamp(l.speed / 420, 0.45, 1.5) : clamp(Math.abs(l.peekV) * 0.5 + Math.abs(l.faceV) * 0.3 + (hiding ? 0.12 : 0), 0, 0.7);
  l.reach = chase(l.reach, 0.22 + effort * 0.62, 8, dt);
  l.beat += dt * (4.6 * Math.max(pace, l.curiousFor > 0 ? 0.8 : 0.12) + effort * 17);
  return event;
}

/** Nothing moves: the calm between two surges, nobody near, nothing on its way. */
export const atRest = (l: Life): boolean =>
  l.mode === "home" && l.surge >= SURGE && l.scaredFor <= 0 && l.curiousFor <= 0 && l.sun < 0.004 && l.kickT > 1.6 && Math.abs(l.peekV) < 0.02 && Math.abs(l.faceV) < 0.03 && l.shut < 0.01 &&
  Math.hypot(...l.leanV) < 0.02 && Math.hypot(...l.lean) < 0.01;

/** The fish as the scene draws him. */
export function fishPose(l: Life, length: number, lens: Lens): FishPose {
  const f = l.fwd;
  // Up is up, tipped into the turn.
  const side0 = norm(crossed(f, [0, -1, 0]));
  const up0 = crossed(side0, f);
  const [c, s] = [Math.cos(l.roll + l.spin), Math.sin(l.roll + l.spin)];
  const up: Vec3 = [up0[0] * c + side0[0] * s, up0[1] * c + side0[1] * s, up0[2] * c + side0[2] * s];
  const side = crossed(f, up);
  const swimming = l.mode === "swim" ? smoothstep(0, 0.15, l.t) : 0;
  // He rows, one paddle at twice the pace of the other; at speed both lie back, and he throws them out to brake and to turn.
  const [slow, fast] = [0.62 + 0.42 * Math.sin(l.beat * 0.45), 0.66 + 0.44 * Math.sin(l.beat * 0.95 + 0.9)];
  return {
    at: unproject(lens, l.place),
    pose: [...f, ...up, ...side],
    size: (length * l.place.s) / nearness(l.place.z),
    beat: [l.beat, l.reach, l.bend],
    row: [lerp(slow, 0.24 + clamp(-l.bend, 0, 1) * 1.1, swimming), lerp(fast, 0.3 + 0.22 * Math.sin(l.beat * 0.95) + clamp(l.bend, 0, 1) * 1.1, swimming)],
    spread: lerp(0.85, 0.35 + Math.abs(l.bend) * 0.8, swimming),
    haze: l.haze,
  };
}
