/**
 * The raven on its feet. The head moves in quick jumps and is dead still between
 * them; the trunk follows late, on springs, and shifts under the head without
 * moving it. On top of that come the acts (`acts.ts`), picked at uneven times.
 * Knows nothing of the page: it is told where to look, in its own lengths.
 */
import { clamp, lerp } from "../kit/geometry";
import { stepSpring, springAtRest, type Spring } from "../kit/physics";
import type { Rng } from "../kit/rng";
import { ACTS, playAct, type ActName } from "./acts";
import { jerk, pulse } from "./motion";
import { standing, type Pose } from "./pose";
import { unwind, type V3 } from "./vec";

/** Which part of the face is turned to the thing: the bill, or one eye. */
export type Gaze = 0 | 1 | -1;
/** A raven's best sight is out of the side of its head. */
const EYE_AXIS = 1.02;
const NECK_FREE = 2.3;

interface Look {
  yaw: number;
  pitch: number;
  roll: number;
  x: number;
  y: number;
  z: number;
}

export interface Glance {
  /** Thing to see, from its feet, in its own lengths (y up, z towards us). */
  at: V3;
  gaze: Gaze;
  /** 0..1: how far the head goes towards it. */
  reach?: number;
  tilt?: number;
}

export interface Stand {
  look: (now: number, g: Glance, hold: number) => void;
  /** Whether the head may jump again. */
  free: (now: number) => boolean;
  /** When it may (performance.now()). */
  freeAt: () => number;
  act: (now: number, name: ActName, side?: 1 | -1) => void;
  acting: () => ActName | null;
  /** Milliseconds into the act. */
  actMs: (now: number) => number;
  /** Turns the whole bird with a hop. */
  turn: (now: number, yaw: number) => void;
  facing: () => number;
  /** A jolt from below (landing, a hop): down speed in lengths per second. */
  jolt: (speed: number) => void;
  pose: (now: number, dt: number) => Pose;
  /** True while anything still moves. */
  busy: (now: number) => boolean;
  /** The side the visitor sees. */
  near: () => 1 | -1;
}

const flat = (l: Look): readonly number[] => [l.yaw, l.pitch, l.roll, l.x, l.y, l.z];

export function createStand(rng: Rng, yaw: number): Stand {
  let feet = yaw;
  let turning: { from: number; to: number; t0: number; ms: number } | null = null;
  const trunk: Spring = { x: yaw, v: 0 };
  const lean: Spring = { x: 0, v: 0 };
  const pitch: Spring = { x: 0, v: 0 };
  const sink: Spring = { x: 0, v: 0 };
  const roll: Spring = { x: 0, v: 0 };
  let wantLean = 0;
  let wantRoll = 0;
  const home = (bodyYaw: number, headYaw: number, reach: number, g: V3 | null): Look => {
    const rel = clamp(unwind(headYaw, bodyYaw) - bodyYaw, -NECK_FREE, NECK_FREE);
    const mid = bodyYaw + rel * 0.5;
    const out = 0.16 + 0.055 * Math.cos(rel);
    const l: Look = { yaw: bodyYaw + rel, pitch: -0.06, roll: 0, x: Math.cos(mid) * out, y: 0.815 + 0.015 * Math.cos(rel), z: -Math.sin(mid) * out };
    if (g && reach > 0) {
      const [dx, dy, dz] = [g[0] - l.x, g[1] - l.y, g[2] - l.z];
      const d = Math.hypot(dx, dy, dz) || 1;
      const go = Math.min(reach * 0.19, d * 0.5);
      l.x += (dx / d) * go;
      l.y += (dy / d) * go * 0.8 - reach * 0.03;
      l.z += (dz / d) * go * 0.8;
    }
    return l;
  };
  let from = home(yaw, yaw, 0, null);
  let to = from;
  let t0 = 0;
  let ms = 1;
  let holdUntil = 0;
  let blinkAt = -1e9;
  let current: { name: ActName; t0: number; side: 1 | -1 } | null = null;

  const headAt = (now: number): Look => {
    const k = jerk((now - t0) / ms);
    if (k >= 1) return to;
    const [a, b] = [flat(from), flat(to)];
    const v = a.map((x, i) => lerp(x, b[i], k));
    // A turn of the head goes over the top of a small arc.
    return { yaw: v[0], pitch: v[1], roll: v[2], x: v[3], y: v[4] + 0.012 * Math.sin(Math.PI * k) * Math.min(1, Math.abs(b[0] - a[0])), z: v[5] };
  };
  const over = (now: number) => !current || now - current.t0 >= ACTS[current.name].seconds * 1000;
  const headBusy = (now: number) => current !== null && !over(now) && ACTS[current.name].head;

  const api: Stand = {
    look: (now, g, hold) => {
      if (headBusy(now)) return;
      const [dx, dy, dz] = [g.at[0] - to.x, g.at[1] - to.y, g.at[2] - to.z];
      const straight = Math.atan2(-dz, dx);
      const body = turning ? turning.to : feet;
      // The eye asked for, or the other one when the neck will not go that far.
      const options = g.gaze === 0 ? [0, 1, -1] : [g.gaze, -g.gaze, 0];
      let aim = straight;
      let used: number = 0;
      for (const s of options) {
        aim = unwind(straight + s * EYE_AXIS, body);
        used = s;
        if (Math.abs(aim - body) <= NECK_FREE - 0.25) break;
      }
      const next = home(body, aim, g.reach ?? 0, g.at);
      const up = Math.atan2(dy, Math.hypot(dx, dz));
      // One eye on it: the height is met by tilting the crown away.
      next.pitch = clamp(used === 0 ? up : up * 0.25 - 0.05, -1.05, 0.7);
      next.roll = clamp((used === 0 ? 0 : -used * up * 0.75) + (g.tilt ?? 0), -0.85, 0.85);
      from = headAt(now);
      next.yaw = unwind(next.yaw, from.yaw);
      const far = Math.hypot(next.yaw - from.yaw, next.pitch - from.pitch, (next.roll - from.roll) * 0.7, (next.x - from.x) * 3, (next.y - from.y) * 3);
      if (far < 0.05) {
        holdUntil = Math.max(holdUntil, now + hold);
        return;
      }
      to = next;
      t0 = now;
      ms = 62 + 62 * Math.sqrt(far) + rng() * 18;
      holdUntil = now + ms + hold;
      // Big jumps are often taken with the eye shut.
      if (far > 0.9 && rng() < 0.6) blinkAt = now + ms * 0.15;
      wantLean = (g.reach ?? 0) * 0.9 + (Math.abs(aim - body) < 0.6 ? 0.1 : 0);
      wantRoll = clamp((unwind(aim, body) - body) * -0.045, -0.09, 0.09);
    },
    freeAt: () => holdUntil,
    free: (now) => now >= holdUntil && !headBusy(now) && !turning,
    act: (now, name, side) => {
      current = { name, t0: now, side: side ?? api.near() };
    },
    acting: () => current?.name ?? null,
    actMs: (now) => (current ? now - current.t0 : Infinity),
    turn: (now, target) => {
      if (turning) return;
      const goal = unwind(target, feet);
      if (Math.abs(goal - feet) < 0.12) return;
      turning = { from: feet, to: goal, t0: now, ms: 210 + 40 * Math.abs(goal - feet) };
      // The head is there first.
      const next = home(goal, goal, 0, null);
      from = headAt(now);
      next.yaw = unwind(next.yaw, from.yaw);
      to = next;
      t0 = now;
      ms = 120;
      holdUntil = now + turning.ms + 160;
    },
    facing: () => (turning ? turning.to : feet),
    jolt: (speed) => {
      sink.v += speed;
      pitch.v -= speed * 0.9;
    },
    pose: (now, dt) => {
      let hop = 0;
      if (turning) {
        const k = (now - turning.t0) / turning.ms;
        feet = lerp(turning.from, turning.to, jerk(k));
        hop = 4 * clamp(k, 0, 1) * (1 - clamp(k, 0, 1));
        if (k >= 1) {
          turning = null;
          sink.v += 0.55;
        }
      }
      stepSpring(trunk, feet, dt, 3.4, 0.62);
      stepSpring(lean, wantLean, dt, 2.3, 0.7);
      stepSpring(pitch, -0.36 * wantLean, dt, 2.5, 0.62);
      stepSpring(roll, wantRoll, dt, 2.1, 0.6);
      stepSpring(sink, 0, dt, 4.2, 0.42);
      const p = standing(feet);
      const [c, s] = [Math.cos(trunk.x), -Math.sin(trunk.x)];
      p.yaw = trunk.x;
      p.x = -0.035 * c + c * lean.x * 0.055;
      p.z = -0.035 * s + s * lean.x * 0.055;
      p.y += hop * 0.055 - clamp(sink.x, -0.05, 0.14);
      p.pitch += pitch.x;
      p.roll = roll.x;
      const h = headAt(now);
      p.hx = h.x;
      p.hy = h.y + hop * 0.045 - clamp(sink.x, -0.05, 0.14) * 0.4;
      p.hz = h.z;
      p.hyaw = h.yaw;
      p.hpitch = h.pitch;
      p.hroll = h.roll;
      p.tailPitch += -0.5 * pitch.x - 0.9 * sink.x + 0.15 * hop;
      p.tailYaw += clamp((feet - trunk.x) * -0.5, -0.4, 0.4);
      if (hop > 0) {
        p.ly += hop * 0.05;
        p.ry += hop * 0.042;
        p.left = { ...p.left, flex: p.left.flex - 0.16 * hop, stroke: p.left.stroke + 0.26 * hop };
        p.right = { ...p.right, flex: p.right.flex - 0.16 * hop, stroke: p.right.stroke + 0.26 * hop };
      }
      p.blink = pulse(now - blinkAt, 0, 150, 45, 70);
      if (current && !playAct(p, current.name, now - current.t0, current.side)) current = null;
      return p;
    },
    busy: (now) =>
      now < t0 + ms || now < blinkAt + 150 || turning !== null || current !== null ||
      !springAtRest(trunk, feet, 0.004) || !springAtRest(lean, wantLean, 0.03) || !springAtRest(pitch, -0.36 * wantLean, 0.005) || !springAtRest(sink, 0, 0.004) || !springAtRest(roll, wantRoll, 0.005),
    near: () => (Math.cos(feet) >= 0 ? 1 : -1),
  };
  return api;
}
