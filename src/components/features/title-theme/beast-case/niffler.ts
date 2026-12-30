/** The Niffler as he moves: springs for his back and head, hands that reach, feel and hook, feet that hold the ground, leaps. Pure. */
import { clamp, smoothstep, stepSpring, type Spring } from "../kit";
import type { CaseFrame } from "./case-pose";
import { onBox } from "./case-pose";
import { HALF, RIM } from "./case-shape";
import type { Ground } from "./ground";
import { FINGERS, JOINT, mirrored } from "./niffler-bones";
import type { FootPose, HandPose, NifflerPose, Skeleton } from "./niffler-pose";
import { BONE } from "./niffler-bones";
import { add, apply, cross, headed, mix3, mul, norm, rotX, rotY, rotZ, sub, times, type M3, type V3 } from "./vec";

/** How he holds himself. Lengths in his own units, angles in radians. */
export interface Carriage {
  /** Pelvis: forward, up and to his left of where he is. */
  f: number;
  y: number;
  s: number;
  /** Turned away from where he heads. */
  yaw: number;
  pitch: number;
  loin: number;
  chest: number;
  neck: number;
  /** Sideways through the whole back. */
  swing: number;
  roll: number;
  turn: number;
  nod: number;
  tilt: number;
  gape: number;
  tail: number;
}
const C = (p: Partial<Carriage>): Carriage => ({ f: 0, y: 0, s: 0, yaw: 0, pitch: 0, loin: 0, chest: 0, neck: 0, swing: 0, roll: 0, turn: 0, nod: 0, tilt: 0, gape: 0, tail: 0, ...p });

/** In the case: measured from the front rim, `f` out over it. On the ground: from the middle between his feet. */
export const CARRIAGE = {
  hidden: C({ f: -52, y: -58, pitch: 0.3, neck: -0.6, nod: -0.5 }),
  claws: C({ f: -54, y: -40, pitch: 0.3, neck: -0.2, nod: -0.3 }),
  tip: C({ f: -66, y: -17, pitch: 0.22, loin: 0, chest: 0, neck: 0.05, nod: 0 }),
  peek: C({ f: -40, y: -25, pitch: 0.55, loin: 0.05, chest: -0.1, neck: -0.2, nod: -0.2 }),
  waist: C({ f: -21, y: -12, pitch: 0.75, loin: 0.05, chest: -0.15, neck: -0.25, nod: -0.25, tail: 0.3 }),
  stand: C({ f: -22, y: 16.8, pitch: 0.06, loin: -0.08, chest: -0.06, neck: 0.1, nod: 0.02, tail: 0.1 }),
  crouch: C({ f: -19, y: 12.5, pitch: -0.02, loin: -0.1, chest: -0.02, neck: 0.12, nod: 0.05, tail: 0.3 }),
  run: C({ f: -23, y: 15.5, pitch: -0.02, loin: 0.02, chest: 0.02, neck: 0.08, nod: 0, tail: 0.5 }),
  up: C({ f: -13, y: 17.5, pitch: 1.12, loin: 0.06, chest: 0, neck: -0.5, nod: -0.5, tail: 1 }),
  lean: C({ f: -17, y: 18, pitch: 0.72, loin: 0.02, chest: -0.05, neck: -0.25, nod: -0.3, tail: 0.5 }),
} satisfies Record<string, Carriage>;
export type CarriageName = keyof typeof CARRIAGE;
const KEYS = Object.keys(CARRIAGE.stand) as (keyof Carriage)[];

export type HandGoal =
  | { on: "floor" }
  /** Hooked over the front rim, `x` along it in the case's units. */
  | { on: "rim"; x: number }
  /** Held before his chest: forward, up, out. */
  | { on: "chest"; p: V3; curl: number }
  /** Reaching for a point of the world. */
  | { on: "thing"; at: V3; from: V3; curl: number };
interface Hand {
  goal: HandGoal;
  at: V3;
  turn: M3;
  fromAt: V3;
  fromTurn: M3;
  /** Share of the way there; 1 = it holds. */
  t: number;
  takes: number;
  lift: number;
  curl: number;
  claw: number;
  /** Its fingers feel about, 0..1. */
  feel: number;
}
interface Foot {
  at: V3;
  from: V3;
  to: V3;
  t: number;
  takes: number;
  tip: number;
}
export interface Leap {
  from: V3;
  to: V3;
  t: number;
  takes: number;
  high: number;
  sizes: readonly [number, number];
}
export interface Niffler {
  place: "case" | "ground";
  /** Where he is in the world (on the ground: under him; in the case: the point of the rim before him). */
  at: V3;
  /** Where on the rim he sits, along it, the case's units. */
  rimX: number;
  size: number;
  yaw: number;
  wantYaw: number;
  v: number;
  phase: number;
  wants: Carriage;
  now: Record<keyof Carriage, Spring>;
  /** How quickly he takes a new carriage (hz) and how much he overshoots. */
  hz: number;
  zeta: number;
  gaze: V3 | null;
  hands: [Hand, Hand];
  feet: [Foot, Foot];
  leap: Leap | null;
  sniffs: number;
  sniff: number;
  shiver: number;
  time: number;
  slope: number;
}
const FLOOR: HandGoal = { on: "floor" };
const TIPTOE = 0.05;
const HOME: readonly V3[] = [JOINT.ankle, mirrored(JOINT.ankle, 1), JOINT.wrist, mirrored(JOINT.wrist, 1)];

export function createNiffler(): Niffler {
  const hand = (): Hand => ({ goal: { on: "rim", x: 0 }, at: [0, 0, 0], turn: rotY(0), fromAt: [0, 0, 0], fromTurn: rotY(0), t: 1, takes: 0.2, lift: 6, curl: 1, claw: 1, feel: 0 });
  const foot = (): Foot => ({ at: [0, 0, 0], from: [0, 0, 0], to: [0, 0, 0], t: 1, takes: 0.1, tip: 0 });
  const now = Object.fromEntries(KEYS.map((k) => [k, { x: CARRIAGE.hidden[k], v: 0 }])) as Record<keyof Carriage, Spring>;
  return {
    place: "case", at: [0, 0, 0], rimX: 0, size: 1, yaw: -Math.PI / 2, wantYaw: -Math.PI / 2, v: 0, phase: 0, wants: { ...CARRIAGE.hidden }, now, hz: 3, zeta: 0.8,
    gaze: null, hands: [hand(), hand()], feet: [foot(), foot()], leap: null, sniffs: 0, sniff: 0, shiver: 0, time: 0, slope: 0,
  };
}
/** Takes on a carriage, with changes. */
export function hold(n: Niffler, name: CarriageName, change: Partial<Carriage> = {}, hz = 3, zeta = 0.75): void {
  n.wants = { ...CARRIAGE[name], ...change };
  n.hz = hz;
  n.zeta = zeta;
}
export const jumpTo = (n: Niffler): void => KEYS.forEach((k) => Object.assign(n.now[k], { x: n.wants[k], v: 0 }));
/** Sends a hand somewhere: it lifts off, goes over and takes hold. */
export function send(n: Niffler, side: 0 | 1, goal: HandGoal, takes = 0.2, lift = 7): void {
  const h = n.hands[side];
  Object.assign(h, { goal, fromAt: h.at, fromTurn: h.turn, t: 0, takes, lift });
}

const orient = (n: Niffler): number => n.yaw + n.now.yaw.x;
/** From his own frame (units, he looks along +x) to the world. */
const out = (n: Niffler, p: V3): V3 => add(n.at, mul(headed(orient(n), p), n.size));

function footing(n: Niffler, g: Ground, i: number, ahead: number): V3 {
  const p = out(n, [HOME[i][0] + (i < 2 ? 1 : -1), 0, HOME[i][2] * 0.86]);
  const [x, y] = g.foot(p[0] + ahead);
  return [x, y + HOME[i][1] * n.size, p[2]];
}
/** Puts him down on the ground, standing. */
export function setDown(n: Niffler, g: Ground, x: number, z: number, size: number): void {
  Object.assign(n, { place: "ground", at: [x, g.body(x), z], size, v: 0, leap: null, slope: 0, yaw: n.wantYaw });
  n.feet.forEach((f, i) => Object.assign(f, { at: footing(n, g, i, 0), t: 1, tip: 0 }));
  n.hands.forEach((h, i) => Object.assign(h, { goal: FLOOR, at: footing(n, g, i + 2, 0), turn: rotY(orient(n)), t: 1 }));
}
export function leapTo(n: Niffler, to: V3, size: number, high: number, takes: number): void {
  n.leap = { from: [...n.at], to, t: 0, takes, high, sizes: [n.size, size] };
  n.v = 0;
  for (const h of n.hands) h.goal = FLOOR;
}

function goalOf(n: Niffler, h: Hand, i: 0 | 1, g: Ground, box: CaseFrame, s: Skeleton): { at: V3; turn: M3; curl: number; claw: number } {
  const m = i ? -1 : 1;
  const goal = h.goal;
  if (goal.on === "rim") {
    // The heel of the hand lies on the rim, the fingers go over the edge, the claws dig into the leather.
    const across = box.turn;
    const y: V3 = [across[3], across[4], across[5]];
    const z: V3 = [across[6], across[7], across[8]];
    const at = add(onBox(box, [goal.x, RIM, HALF.z]), add(mul(z, -6.6 * n.size), mul(y, 3.1 * n.size)));
    const splay = 0.12 * m;
    return { at, turn: times(box.turn, times(rotY(-Math.PI / 2 + splay), rotZ(-0.16))), curl: 0.78, claw: 0.7 };
  }
  if (goal.on === "chest") {
    const chest = s.turn[BONE.chest];
    const p: V3 = [goal.p[0], goal.p[1], goal.p[2] * m];
    return { at: add(s.at[BONE.chest], mul(apply(chest, p), n.size)), turn: times(chest, times(rotY(0.5 * m), rotZ(-0.9))), curl: goal.curl, claw: goal.curl * 0.6 };
  }
  if (goal.on === "thing") {
    const x = norm(goal.from);
    const side = norm(cross(x, [0, 1, 0]));
    const y = cross(side, x);
    return { at: goal.at, turn: [x[0], x[1], x[2], y[0], y[1], y[2], side[0], side[1], side[2]], curl: goal.curl, claw: goal.curl * 0.9 };
  }
  return { at: footing(n, g, i + 2, 0), turn: rotY(orient(n)), curl: 0.06, claw: 0.1 };
}
const mixTurn = (a: M3, b: M3, k: number): M3 => {
  const x = norm(mix3([a[0], a[1], a[2]], [b[0], b[1], b[2]], k));
  const y0 = mix3([a[3], a[4], a[5]], [b[3], b[4], b[5]], k);
  const z = norm(cross(x, y0));
  const y = cross(z, x);
  return [x[0], x[1], x[2], y[0], y[1], y[2], z[0], z[1], z[2]];
};

/** One step of his body; whoever directs him has set `wants`, `wantYaw`, `v`, `gaze` and the hands before. */
export function stepNiffler(n: Niffler, g: Ground, box: CaseFrame, s: Skeleton, dt: number): void {
  n.time += dt;
  for (const k of KEYS) stepSpring(n.now[k], n.wants[k], dt, k === "turn" || k === "nod" ? n.hz * 1.3 : n.hz, n.zeta);
  const turn = n.wantYaw - n.yaw;
  n.yaw += Math.abs(turn) < 0.004 ? turn : clamp(turn * (1 - Math.exp(-dt * 11)), -dt * 11, dt * 11);
  if (n.leap) fly(n, g, dt);
  else if (n.place === "case") {
    n.at = onBox(box, [n.rimX, RIM, HALF.z]);
    // In there his feet are just under him; a step he was in the middle of is over, or he would never come to rest.
    n.feet.forEach((f, i) => Object.assign(f, { at: add(pelvisOf(n), mul(headed(orient(n), [4, -13, i ? -9 : 9]), n.size)), t: 1, tip: 0 }));
  } else walk(n, g, dt);
  n.hands.forEach((h, k) => {
    const i = k as 0 | 1;
    if (n.leap) return;
    if (h.goal.on === "floor" && h.t >= 1) return;
    const to = goalOf(n, h, i, g, box, s);
    h.t = Math.min(1, h.t + dt / h.takes);
    const e = h.t * h.t * (3 - 2 * h.t);
    const arc = 4 * h.t * (1 - h.t);
    h.at = add(mix3(h.fromAt, to.at, e), [0, arc * h.lift * n.size, 0]);
    h.turn = mixTurn(h.fromTurn, to.turn, smoothstep(0.1, 0.9, h.t));
    // Open on the way, then the fingers close: past the mark and back.
    const grip = h.t < 0.72 ? 0.12 : 1 + 0.35 * Math.sin(((h.t - 0.72) / 0.28) * Math.PI);
    const quick = 1 - Math.exp(-dt * 34);
    h.curl += (to.curl * grip - h.curl) * quick;
    h.claw += (to.claw * grip - h.claw) * quick;
  });
  look(n, dt);
}
const pelvisOf = (n: Niffler): V3 => {
  const { f, y, s, yaw } = n.now;
  // On the rim `f` is out over it, however he turns.
  const way = n.place === "case" ? n.yaw : n.yaw + yaw.x;
  // Below the rim there is the front of the case before him: he goes back from it, then down. (Head first and along it there is room.)
  const most = n.place === "case" && Math.cos(way) < 0.3 ? Math.max(-70, -28 - Math.max(0, -26 - y.x) * 5) : 1e3;
  return add(n.at, mul(headed(way, [Math.min(f.x, most), y.x, s.x]), n.size));
};

function fly(n: Niffler, g: Ground, dt: number): void {
  const l = n.leap;
  if (!l) return;
  l.t = Math.min(1, l.t + dt / l.takes);
  const k = l.t;
  n.at = [l.from[0] + (l.to[0] - l.from[0]) * k, l.from[1] + (l.to[1] - l.from[1]) * k + l.high * 4 * k * (1 - k), l.from[2] + (l.to[2] - l.from[2]) * k];
  n.size = l.sizes[0] + (l.sizes[1] - l.sizes[0]) * k;
  const along = Math.max(30, Math.abs(l.to[0] - l.from[0]) + Math.abs(l.to[2] - l.from[2]) * 0.5);
  const rise = (l.to[1] - l.from[1] + l.high * 4 * (1 - 2 * k)) / along;
  n.slope += (clamp(Math.atan(rise) * 0.8, -1, 1) - n.slope) * (1 - Math.exp(-dt * 22));
  // Stretched at the start, gathered in the air, arms out for the landing.
  const reach = Math.cos(k * Math.PI * 2);
  const [c, d] = [Math.cos(n.slope), Math.sin(n.slope)];
  const limb = (i: number): V3 => {
    const hind = i < 2;
    const p = HOME[i];
    const q: V3 = [p[0] + (hind ? -11 : 10) * reach, p[1] + 3 * (1 - reach), p[2] * 1.15];
    return out(n, [q[0] * c - q[1] * d, q[0] * d + q[1] * c, q[2]]);
  };
  n.feet.forEach((f, i) => Object.assign(f, { at: limb(i), t: 1, tip: 0.9 }));
  n.hands.forEach((h, i) => {
    h.at = limb(i + 2);
    h.turn = times(rotY(orient(n)), rotZ(n.slope - 0.35));
    h.curl += (0.1 - h.curl) * 0.2;
    h.claw += (0.15 - h.claw) * 0.2;
    h.t = 1;
  });
  if (k < 1) return;
  n.leap = null;
  n.place = "ground";
  n.feet.forEach((f, i) => Object.assign(f, { from: f.at, to: footing(n, g, i, 0), t: 0.35, takes: 0.09 }));
  n.hands.forEach((h) => Object.assign(h, { goal: FLOOR, fromAt: h.at, fromTurn: h.turn, t: 0.35, takes: 0.09, lift: 1 }));
  // He lands with all his weight.
  n.now.y.v -= 90;
  n.now.pitch.v -= 1.6;
}

function walk(n: Niffler, g: Ground, dt: number): void {
  n.at = [n.at[0] + n.v * dt, 0, n.at[2]];
  const y = g.body(n.at[0]);
  n.at[1] = y;
  const d = 15 * n.size;
  const lie = Math.atan((g.body(n.at[0] + d) - g.body(n.at[0] - d)) / (2 * d)) * Math.cos(orient(n));
  n.slope += (clamp(lie, -0.8, 0.8) * (n.now.pitch.x > 0.5 ? 0 : 1) - n.slope) * (1 - Math.exp(-dt * 13));
  const speed = Math.abs(n.v) / n.size;
  const fast = smoothstep(70, 170, speed);
  const stride = 24 + 26 * fast;
  if (speed > 4) n.phase = (n.phase + (speed / stride) * dt) % 1;
  // Short legs, quick steps: diagonal pairs, and when he hurries the hind feet nearly together.
  const offs = [0, 0.5 - 0.3 * fast, 0.56, 0.06 + 0.3 * fast];
  const duty = 0.58 - 0.2 * fast;
  const cycle = stride / Math.max(speed, 14);
  const step = (at: V3, i: number, start: (to: V3, takes: number) => void) => {
    const phase = (n.phase + offs[i]) % 1;
    const place = footing(n, g, i, 0);
    const off = Math.hypot(at[0] - place[0], at[2] - place[2]) / n.size;
    const due = speed > 4 ? phase > duty && phase < duty + 0.25 : off > 5;
    if (due || off > stride * 0.8) start(footing(n, g, i, n.v * cycle * duty * 0.5), speed > 4 ? clamp(cycle * (1 - duty), 0.06, 0.2) : 0.11);
  };
  n.feet.forEach((f, i) => {
    if (f.t < 1) {
      f.t = Math.min(1, f.t + dt / f.takes);
      const k = f.t * f.t * (3 - 2 * f.t);
      f.at = add(mix3(f.from, f.to, k), [0, (3 + 4 * fast) * n.size * 4 * f.t * (1 - f.t), 0]);
      f.tip = 0.8 * Math.sin(Math.PI * Math.min(1, f.t * 1.15));
      return;
    }
    f.tip *= Math.exp(-dt * 30);
    step(f.at, i, (to, takes) => Object.assign(f, { from: f.at, to: add(to, [n.v * takes, 0, 0]), t: 0, takes }));
  });
  n.hands.forEach((h, i) => {
    if (h.goal.on === "floor" && h.t >= 1) step(h.at, i + 2, (_, takes) => Object.assign(h, { fromAt: h.at, fromTurn: h.turn, t: 0, takes, lift: 3 + 3 * fast }));
  });
}

function look(n: Niffler, dt: number): void {
  n.sniffs = Math.max(0, n.sniffs - dt);
  const on = n.sniffs > 0 ? 1 : 0;
  // Quick breaths through the bill, in twos and threes, never quite even.
  const beat = Math.sin(n.time * 47) * (0.55 + 0.45 * Math.sin(n.time * 9.7));
  n.sniff += (on * 0.17 * beat - n.sniff) * (1 - Math.exp(-dt * 45));
  n.shiver *= Math.exp(-dt * 5);
}

/** Whether anything of him still moves by itself. */
export function nifflerStirs(n: Niffler): boolean {
  if (n.leap || n.sniffs > 0 || Math.abs(n.sniff) > 0.004 || Math.abs(n.v) > 1 || Math.abs(n.wantYaw - n.yaw) > 0.004 || n.shiver > 0.01) return true;
  if (n.hands.some((h) => h.t < 1 || h.feel > 0.01) || n.feet.some((f) => f.t < 1)) return true;
  return KEYS.some((k) => Math.abs(n.now[k].x - n.wants[k]) > (k === "f" || k === "y" || k === "s" ? 0.08 : 0.004) || Math.abs(n.now[k].v) > 0.05);
}

export function nifflerPose(n: Niffler): NifflerPose {
  const c = n.now;
  const fast = n.place === "ground" && !n.leap ? smoothstep(20, 170, Math.abs(n.v) / n.size) : 0;
  const beat = Math.sin(n.phase * Math.PI * 2);
  const twist = clamp((n.wantYaw - n.yaw) * 0.25, -0.4, 0.4) + c.swing.x * 0.34;
  const flex = fast * 0.16 * beat + (n.leap ? 0.26 * Math.cos(n.leap.t * Math.PI * 2) : 0);
  const breath = Math.sin(n.time * 2.6) * 0.012 + n.shiver * 0.05 * Math.sin(n.time * 90);
  const at = add(pelvisOf(n), [0, fast * 1.5 * Math.cos(n.phase * Math.PI * 4) * n.size, 0]);
  let [look, lift] = [0, 0];
  if (n.gaze) {
    const eye = add(at, mul(headed(orient(n), [52 * Math.cos(c.pitch.x), 52 * Math.sin(c.pitch.x) * 0.8, 0]), n.size));
    const d = headed(-orient(n), sub(n.gaze, eye));
    look = clamp(Math.atan2(-d[2], Math.max(d[0], 12)), -1.1, 1.1);
    lift = clamp(Math.atan2(d[1], Math.hypot(d[0], d[2]) + 20), -0.6, 0.7);
  }
  const feet = n.feet.map((f): FootPose => ({ at: f.at, yaw: orient(n), tip: f.tip + (c.pitch.x > 0.6 ? TIPTOE : 0) })) as [FootPose, FootPose];
  const hands = n.hands.map((h, i): HandPose => {
    const finger = (f: number, wave: number) => h.feel * 0.42 * Math.max(-0.3, Math.sin(n.time * 13 - f * 0.95 + i * 2 + wave));
    return {
      at: h.at, loose: n.place === "case" ? smoothstep(-24, -33, c.y.x) : 0,
      turn: h.goal.on === "floor" && h.t >= 1 && !n.leap ? times(rotY(orient(n)), rotX(0)) : h.turn,
      curl: Array.from({ length: FINGERS }, (_, f) => h.curl * (1 + 0.1 * Math.sin(f * 2.1 + i)) - finger(f, 0)),
      claw: Array.from({ length: FINGERS }, (_, f) => h.claw * (1 + 0.14 * Math.sin(f * 1.7 + i * 1.3)) - finger(f, -0.7) * 0.6),
    };
  }) as [HandPose, HandPose];
  return {
    at, size: n.size, yaw: orient(n), pitch: c.pitch.x + n.slope + fast * 0.05 * beat, roll: c.roll.x + fast * 0.05 * Math.sin(n.phase * Math.PI * 2 + 1),
    bend: [c.loin.x + flex + breath, c.chest.x + flex * 0.8 + breath, c.neck.x - flex * 0.6], swing: [twist, twist, twist * 0.8],
    head: [c.turn.x + look + twist * 0.5, c.nod.x + lift - n.slope * 0.6 + n.sniff * 0.35, c.tilt.x + look * 0.15], sniff: n.sniff, gape: Math.max(0, c.gape.x),
    feet, hands, tail: [c.tail.x + fast * 0.2, 0.1 * Math.sin(n.time * 3)],
  };
}
