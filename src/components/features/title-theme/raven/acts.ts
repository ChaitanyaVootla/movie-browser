/**
 * What a raven does while it stands, each as a short piece laid over the standing
 * pose: call, rouse, preen, wipe the bill, stretch, flick the wings, peck, bow with
 * the wings up. `t` in seconds. Every one starts and ends at the plain pose. Pure.
 */
import { lerp } from "../kit/geometry";
import { keyed, pulse, unfold } from "./motion";
import type { Pose, WingPose } from "./pose";

export type ActName = "call" | "rouse" | "preen" | "wipe" | "stretch" | "flick" | "peck" | "greet" | "settle" | "shift" | "omen";

interface Act {
  seconds: number;
  /** It moves the head itself: no glances meanwhile. */
  head: boolean;
  play: (p: Pose, t: number, side: 1 | -1) => void;
}

const TAU = Math.PI * 2;
const ahead = (p: Pose, k: number): void => {
  p.hx += Math.cos(p.yaw) * k;
  p.hz -= Math.sin(p.yaw) * k;
};
const aside = (p: Pose, k: number): void => {
  p.hx += Math.sin(p.yaw) * k;
  p.hz += Math.cos(p.yaw) * k;
};
const both = (p: Pose, make: (w: WingPose, right: boolean) => WingPose): void => {
  p.left = make(p.left, false);
  p.right = make(p.right, true);
};
const loosen = (w: WingPose, k: number): WingPose => ({ ...w, flex: w.flex - 0.16 * k, stroke: w.stroke + 0.12 * k, spread: w.spread + 0.1 * k });

/** Three croaks, not evenly spaced. */
const CROAKS = [[0.34, 0.62], [0.74, 0.96], [1.16, 1.58]] as const;
export const croak = (t: number): number => Math.max(...CROAKS.map(([a, b]) => pulse(t, a, b, 0.07, 0.11)));

function call(p: Pose, t: number): void {
  const all = pulse(t, 0.05, 1.95, 0.24, 0.45);
  const c = croak(t);
  ahead(p, -0.03 * pulse(t, 0, 0.36, 0.14, 0.16) + 0.075 * all + 0.075 * c);
  p.hy += -0.045 * all + 0.02 * c;
  p.hpitch += 0.24 * all - 0.2 * c;
  p.gape = c;
  p.hackle = 0.62 * all + 0.38 * c;
  p.pitch -= 0.2 * all + 0.1 * c;
  p.y -= 0.02 * all + 0.012 * c;
  p.tailPitch -= 0.1 * all + 0.2 * c;
  p.tailFan += 0.3 * all + 0.15 * c;
  both(p, (w) => loosen(w, 0.7 * all + 0.5 * c));
}

function rouse(p: Pose, t: number): void {
  const up = keyed(t, [[0, 0], [0.42, 1], [1.0, 0.95], [1.3, 0.5], [2.1, 0]]);
  const shake = pulse(t, 0.46, 1.12, 0.12, 0.3) * Math.sin(t * TAU * 8.4);
  p.ruffle = up;
  p.hackle = Math.max(p.hackle, up * 0.35);
  p.roll += 0.13 * shake;
  p.hroll -= 0.3 * shake;
  p.hyaw += 0.16 * shake;
  p.y -= 0.02 * up;
  p.hy -= 0.035 * up;
  p.tailYaw += 0.16 * shake;
  p.tailFan += 0.28 * up;
  p.left = { ...loosen(p.left, 1.1 * up), stroke: p.left.stroke + 0.14 * up + 0.12 * shake };
  p.right = { ...loosen(p.right, 1.1 * up), stroke: p.right.stroke + 0.14 * up - 0.12 * shake };
  p.blink = pulse(t, 0.4, 1.2, 0.08, 0.1);
}

function preen(p: Pose, t: number, side: 1 | -1): void {
  const k = pulse(t, 0, 2.9, 0.36, 0.4);
  const place = keyed(t, [[1.25, 0], [1.5, 1]]);
  const nibble = (pulse(t, 0.42, 1.18, 0.05, 0.05) + pulse(t, 1.58, 2.36, 0.05, 0.05)) * Math.sin(t * TAU * 9.5);
  const [c, s] = [Math.cos(p.yaw), Math.sin(p.yaw)];
  const [f, r, y] = [0.13 - 0.09 * place, side * (0.17 + 0.03 * place), 0.735 - 0.07 * place];
  p.hx = lerp(p.hx, c * f + s * r, k);
  p.hz = lerp(p.hz, -s * f + c * r, k);
  p.hy = lerp(p.hy, y + 0.008 * nibble, k);
  // Its right is minus in yaw.
  p.hyaw = lerp(p.hyaw, p.yaw - side * (2.15 + 0.25 * place), k);
  p.hpitch = lerp(p.hpitch, -0.75 - 0.15 * place + 0.07 * nibble, k);
  p.hroll = lerp(p.hroll, side * 0.35, k);
  p.gape = Math.max(0, nibble) * 0.16 * k;
  p.ruffle = Math.max(p.ruffle, 0.2 * k);
  p.roll -= side * 0.07 * k;
  p.blink = 0.7 * k * (t > 0.5 && t < 2.3 ? 1 : 0);
  const w = side > 0 ? "right" : "left";
  p[w] = { ...loosen(p[w], 0.9 * k), stroke: p[w].stroke + 0.3 * k };
}

function wipe(p: Pose, t: number, side: 1 | -1): void {
  const k = pulse(t, 0, 1.55, 0.3, 0.42);
  // Down on one side, across, back, across.
  const swing = keyed(t, [[0.26, 1], [0.43, -0.9], [0.56, -0.8], [0.72, 0.85], [0.8, 0.8], [0.95, -0.7]]) * side;
  const [c, s] = [Math.cos(p.yaw), Math.sin(p.yaw)];
  const [f, r] = [0.3, swing * 0.05];
  p.hx = lerp(p.hx, c * f + s * r, k);
  p.hz = lerp(p.hz, -s * f + c * r, k);
  p.hy = lerp(p.hy, 0.235 + 0.02 * Math.abs(swing), k);
  p.hyaw = lerp(p.hyaw, p.yaw - swing * 0.55, k);
  p.hpitch = lerp(p.hpitch, -0.82, k);
  p.hroll = lerp(p.hroll, swing * 0.75, k);
  p.pitch = lerp(p.pitch, -0.12, k);
  p.y = lerp(p.y, 0.4, k);
  p.x -= c * 0.05 * k;
  p.z += s * 0.05 * k;
  p.tailPitch += 0.12 * k;
  both(p, (w) => loosen(w, 0.6 * k));
}

/** One wing and the leg under it, slowly, down and back; the tail opens to that side. */
function stretch(p: Pose, t: number, side: 1 | -1): void {
  const k = keyed(t, [[0, 0], [0.75, 0.86], [1.5, 1], [2.3, 0]]);
  const w = side > 0 ? "right" : "left";
  p[w] = unfold({ stroke: -0.42, sweep: -0.62, twist: 0.1, flex: 0.14, hand: -0.16, bend: 0.1, spread: 0.95 }, k);
  const back = 0.2 * k;
  const [c, s] = [Math.cos(p.yaw), Math.sin(p.yaw)];
  if (side > 0) {
    p.rx -= c * back - s * 0.05 * k; p.rz += s * back + c * 0.05 * k; p.ry += 0.035 * k;
  } else {
    p.lx -= c * back + s * 0.05 * k; p.lz += s * back - c * 0.05 * k; p.ly += 0.035 * k;
  }
  p.roll -= side * 0.14 * k;
  p.pitch -= 0.2 * k;
  p.tailFan += 0.75 * k;
  p.tailYaw += side * 0.3 * k;
  ahead(p, 0.05 * k);
  p.hy -= 0.02 * k;
}

/** The two shuffles with which the wings find their place again. */
function flick(p: Pose, t: number, side: 1 | -1): void {
  const [a, b] = [pulse(t, 0, 0.24, 0.08, 0.13), pulse(t, 0.27, 0.56, 0.08, 0.18)];
  const [first, second] = side > 0 ? [a, b] : [b, a];
  p.left = { ...p.left, flex: p.left.flex - 0.26 * first - 0.08 * second, stroke: p.left.stroke + 0.34 * first + 0.08 * second };
  p.right = { ...p.right, flex: p.right.flex - 0.26 * second - 0.08 * first, stroke: p.right.stroke + 0.34 * second + 0.08 * first };
  p.roll += 0.035 * (a - b) * side;
  p.tailYaw += 0.12 * (a - b) * side;
}

function peck(p: Pose, t: number): void {
  const k = pulse(t, 0, 1.35, 0.26, 0.36);
  const hit = pulse(t, 0.36, 0.5, 0.07, 0.07) + 0.9 * pulse(t, 0.56, 0.69, 0.06, 0.07) + pulse(t, 0.86, 1.0, 0.07, 0.07);
  const [c, s] = [Math.cos(p.yaw), Math.sin(p.yaw)];
  const f = 0.27 + 0.02 * hit;
  p.hx = lerp(p.hx, c * f, k);
  p.hz = lerp(p.hz, -s * f, k);
  p.hy = lerp(p.hy, 0.4 - 0.12 * hit, k);
  p.hyaw = lerp(p.hyaw, p.yaw, k);
  p.hpitch = lerp(p.hpitch, -1.12 - 0.14 * hit, k);
  p.hroll *= 1 - k;
  p.pitch = lerp(p.pitch, 0.12 - 0.08 * hit, k);
  p.y -= 0.03 * k;
  p.x -= c * 0.04 * k;
  p.z += s * 0.04 * k;
}

/** Hello: a bow with the wings thrown up, two beats of them, a croak. */
function greet(p: Pose, t: number): void {
  const k = keyed(t, [[0.12, 0], [0.46, 1], [1.3, 0.92], [1.85, 0]]);
  const flap = pulse(t, 0.44, 1.36, 0.12, 0.25) * Math.sin((t - 0.44) * TAU * 2.6);
  const crouch = pulse(t, 0, 0.42, 0.14, 0.2);
  const c = pulse(t, 0.5, 0.82, 0.08, 0.12) + 0.8 * pulse(t, 0.98, 1.24, 0.08, 0.12);
  const open: WingPose = { stroke: 0.78 - 0.42 * flap, sweep: -0.05 + 0.12 * flap, twist: -0.1 * flap, flex: 0.2 + 0.08 * flap, hand: 0.1 + 0.28 * flap, bend: 0.22 + 0.3 * flap, spread: 0.95 };
  both(p, () => unfold(open, k));
  p.y -= 0.07 * crouch - 0.03 * k;
  p.pitch -= 0.36 * k + 0.1 * crouch;
  p.tailFan += 0.75 * k;
  p.tailPitch -= 0.16 * k;
  ahead(p, 0.12 * k);
  p.hy -= 0.07 * k + 0.05 * crouch;
  p.hpitch += 0.2 * k - 0.16 * c;
  p.gape = c;
  p.hackle = 0.6 * k + 0.4 * c;
}

/** After touching down: the wings stay up a moment, fold, and are shaken into place; the legs give and come back. */
function settle(p: Pose, t: number, side: 1 | -1): void {
  const open = keyed(t, [[0.07, 1], [0.58, 0.1], [0.66, 0]]);
  if (open > 0) both(p, () => unfold({ stroke: 0.72, sweep: -0.22, twist: 0.16, flex: 0.3, hand: 0.05, bend: 0.1, spread: 0.9 }, open));
  if (t > 0.7) flick(p, t - 0.7, side);
  if (t > 1.42) flick(p, (t - 1.42) * 1.25, side > 0 ? -1 : 1);
  p.tailFan += keyed(t, [[0, 1], [0.55, 0.2], [0.8, 0]]);
  p.tailPitch += keyed(t, [[0, -0.5], [0.22, 0.16], [0.5, -0.12], [0.75, 0]]);
  // Two little sidesteps.
  const step = pulse(t, 0.74, 0.94, 0.09, 0.1) - pulse(t, 1.04, 1.26, 0.1, 0.11);
  if (step > 0) p.ry += 0.05 * step;
  else p.ly -= 0.05 * step;
  p.roll += side * 0.06 * step;
  aside(p, 0.012 * step * side);
}

/** The third eye: he stiffens, the eyes go white, the head goes up; then he shakes it off. */
function omen(p: Pose, t: number): void {
  const on = pulse(t, 0.08, 3.05, 0.4, 0.5);
  const cry = pulse(t, 0.62, 1.5, 0.12, 0.35);
  p.white = pulse(t, 0.1, 3.0, 0.22, 0.28);
  p.hyaw = lerp(p.hyaw, p.yaw + (Math.cos(p.yaw) < 0 ? 0.45 : -0.45), on);
  p.hroll *= 1 - on;
  p.hpitch = lerp(p.hpitch, 0.42 + 0.12 * cry, on);
  p.hy += 0.05 * on + 0.02 * cry;
  p.hackle = Math.max(p.hackle, 0.35 * on + 0.6 * cry);
  p.gape = cry * (0.85 + 0.15 * Math.sin(t * 46));
  p.pitch += 0.12 * on;
  p.hyaw += 0.012 * on * Math.sin(t * 31);
  p.tailFan += 0.35 * on;
  both(p, (w) => loosen(w, 0.5 * on + 1.1 * cry));
  if (t > 3.05) rouse(p, (t - 3.05) * 1.1 + 0.2);
}

/** Weight from one leg to the other. The head stays where it is. */
function shift(p: Pose, t: number, side: 1 | -1): void {
  const k = keyed(t, [[0, 0], [0.42, 1.12], [0.62, 1], [1.7, 1], [2.15, -0.06], [2.35, 0]]) * side;
  p.x += Math.sin(p.yaw) * 0.045 * k;
  p.z += Math.cos(p.yaw) * 0.045 * k;
  p.roll += 0.11 * k;
  p.y += 0.008 * Math.abs(k);
  p.tailYaw -= 0.1 * k;
  const lift = pulse(t, 0.5, 1.6, 0.25, 0.3);
  if (side > 0) p.ly += 0.03 * lift;
  else p.ry += 0.03 * lift;
}

export const ACTS: Readonly<Record<ActName, Act>> = {
  call: { seconds: 2.05, head: false, play: call },
  rouse: { seconds: 2.15, head: false, play: rouse },
  preen: { seconds: 2.95, head: true, play: preen },
  wipe: { seconds: 1.6, head: true, play: wipe },
  stretch: { seconds: 2.35, head: false, play: stretch },
  flick: { seconds: 0.6, head: false, play: flick },
  peck: { seconds: 1.4, head: true, play: peck },
  greet: { seconds: 1.95, head: true, play: greet },
  settle: { seconds: 1.95, head: false, play: settle },
  shift: { seconds: 2.4, head: false, play: shift },
  omen: { seconds: 4.75, head: true, play: omen },
};

/** Lays `name` over the pose at `ms` since it began; false when it is over. */
export function playAct(p: Pose, name: ActName, ms: number, side: 1 | -1): boolean {
  const act = ACTS[name];
  const t = ms / 1000;
  if (t < 0 || t >= act.seconds) return false;
  act.play(p, t, side);
  return true;
}

