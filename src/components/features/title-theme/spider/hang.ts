/**
 * On its thread: a springy line, the light end of the spider where the line holds it, and its heavy body below. The two
 * swing apart from each other, so the body follows, overshoots and settles. Pure; world px, y up.
 */
import { clamp, stepSpring, type Spring } from "../kit";
import { LEG_COUNT, sideOf } from "./anatomy";
import { letGo, stepFootInAir, stepInAir, type Animal } from "./animal";
import { add, axesFrom, cross, dot, len, norm, scale, sub, type Axes, type V3 } from "./vec";

export interface Hang {
  /** What the thread is made fast to (glass, a letter, the visitor's pointer). */
  anchor: V3;
  /** Where the thread holds the body, the body's middle, and their speeds. */
  p: V3;
  m: V3;
  pv: V3;
  mv: V3;
  /** Length of thread paid out, how fast it runs out, and how much it shall be. */
  rest: number;
  pay: number;
  goal: number;
  /** Turned about the thread, radians; 0 = its back to the visitor. */
  twist: Spring;
  twistGoal: number;
  /** 0 = head down, 1 = head up, holding the thread with its front legs. */
  flip: number;
  flipGoal: number;
  /** Px climbed; the hand over hand follows it. */
  climbed: number;
  /** How hard the line was just pulled tight, px: it sings. */
  ring: number;
  size: number;
}
/** From the body's middle to where the thread holds it, body lengths. */
export const HOLD_AT = 0.8;
const SUB = 1 / 240;
/** The line gives: a drop ends in a bounce of about 2.4 a second. */
const GIVE = 15.2 ** 2;
const LIGHT = 0.18;

export function hangFrom(a: Animal, anchor: V3, holdAt: V3, v: V3 = [0, 0, 0], twist = 0): Hang {
  const way = norm(sub(holdAt, a.c), [0, 1, 0]);
  const p = add(a.c, scale([way[0], way[1], 0], HOLD_AT * a.size));
  const rest = Math.hypot(p[0] - anchor[0], p[1] - anchor[1]);
  return { anchor: [...anchor], p, m: [...a.c], pv: [...v], mv: [...v], rest, pay: 0, goal: rest, twist: { x: twist, v: 0 }, twistGoal: 0, flip: 0, flipGoal: 0, climbed: 0, ring: 0, size: a.size };
}
const flat = (a: V3, b: V3): number => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** `to` = where the anchor is by the end of this step, `depth` = how far before the pane the body is carried. */
export function stepHang(h: Hang, dt: number, to: V3, depth: number): void {
  const n = Math.max(1, Math.ceil(dt / SUB));
  const s = dt / n;
  const g = 17 * h.size;
  const from = h.anchor;
  const v: V3 = scale(sub(to, from), 1 / Math.max(dt, 1e-4));
  const bone = HOLD_AT * h.size;
  let snap = 0;
  for (let i = 1; i <= n; i++) {
    h.anchor = add(from, scale(sub(to, from), i / n));
    // Letting itself down: it falls, and brakes just before the end.
    const left = h.goal - h.rest;
    if (left > 0.01) {
      h.pay = Math.min(h.pay + g * 0.95 * s, Math.sqrt(2 * 5.5 * g * left) + 6);
      h.rest = Math.min(h.goal, h.rest + h.pay * s);
    } else h.pay = 0;
    for (const [x, vel] of [[h.p, h.pv], [h.m, h.mv]] as const) {
      const air = Math.exp(-0.42 * s);
      vel[0] *= air;
      vel[1] = vel[1] * air - g * s;
      x[0] += vel[0] * s;
      x[1] += vel[1] * s;
    }
    const before: [V3, V3] = [[...h.p], [...h.m]];
    for (let k = 0; k < 2; k++) {
      const d = Math.max(1e-3, flat(h.p, h.anchor));
      const over = d - h.rest;
      if (over > 0 && k === 0) {
        const w = 1 / LIGHT;
        const push = over / (w + 1 / (GIVE * s * s)) / d;
        // The line carries the whole animal, though it only holds its end.
        h.p[0] -= (h.p[0] - h.anchor[0]) * push * w;
        h.p[1] -= (h.p[1] - h.anchor[1]) * push * w;
      }
      const [bx, by] = [h.m[0] - h.p[0], h.m[1] - h.p[1]];
      const b = Math.max(1e-3, Math.hypot(bx, by));
      const e = (b - bone) / b;
      const wp = 1 / LIGHT / (1 / LIGHT + 1);
      h.p[0] += bx * e * wp;
      h.p[1] += by * e * wp;
      h.m[0] -= bx * e * (1 - wp);
      h.m[1] -= by * e * (1 - wp);
    }
    for (let c = 0; c < 2; c++) {
      h.pv[c] += (h.p[c] - before[0][c]) / s;
      h.mv[c] += (h.m[c] - before[1][c]) / s;
    }
    // The line and the legs take up the bounce; the body's own wobble dies sooner than the swing.
    const way = norm([h.p[0] - h.anchor[0], h.p[1] - h.anchor[1], 0], [0, -1, 0]);
    const along = dot(sub(h.mv, v), way);
    if (flat(h.p, h.anchor) > h.rest) {
      const calm = 1 - Math.exp(-3.4 * s);
      for (const vel of [h.pv, h.mv]) for (let c = 0; c < 2; c++) vel[c] -= way[c] * along * calm;
      snap = Math.max(snap, along);
    }
    const slow = 1 - Math.exp(-2.6 * s);
    for (let c = 0; c < 2; c++) {
      const mean = (h.pv[c] - h.mv[c]) * slow;
      h.pv[c] -= mean * (1 - LIGHT);
      h.mv[c] += mean * LIGHT;
    }
  }
  const near = 1 - Math.exp(-dt * 9);
  h.m[2] += (depth - h.m[2]) * near;
  h.p[2] = h.m[2];
  h.ring = Math.max(h.ring * Math.exp(-dt * 5), snap > 60 ? clamp(snap * 0.006, 0, 3.4) : 0);
  // It turns slowly about the thread, one way and back; a swing gives it a push.
  h.twist.v += clamp(h.mv[0] - v[0], -500, 500) * dt * 0.012;
  stepSpring(h.twist, h.twistGoal, dt, 0.24, 0.16);
  h.flip += clamp(h.flipGoal - h.flip, -dt * 3, dt * 3);
}
export const hangSpeed = (h: Hang): number => Math.hypot(h.mv[0], h.mv[1]);

/** The animal's own axes on the line. Head up and head down are half a cartwheel apart. */
export function hangAxes(h: Hang): Axes {
  const way = norm([h.p[0] - h.m[0], h.p[1] - h.m[1], 0], [0, 1, 0]);
  const down = axesFrom(scale(way, -1), add(scale(norm(cross(way, [0, 0, 1])), Math.sin(h.twist.x)), [0, 0, Math.cos(h.twist.x)]));
  const t = h.flip * h.flip * (3 - 2 * h.flip) * Math.PI;
  return axesFrom(add(scale(down.f, Math.cos(t)), scale(down.r, Math.sin(t))), down.u);
}
/** A place on the line, px from the body's middle. */
function lineAt(h: Hang, s: number): V3 {
  const bone = HOLD_AT * h.size;
  if (s <= bone) return add(h.m, scale(sub(h.p, h.m), s / bone));
  const up = sub(h.anchor, h.p);
  const far = len(up);
  return far < 1 ? h.p : add(h.p, scale(up, Math.min(1, (s - bone) / far)));
}
/** How far a hand travels with the line before it lets go and reaches up again, body lengths, and its share of the cycle. */
const PULL = 0.52;
const HELD = 0.72;
const HAND: readonly number[] = [0, 0.5, 0.75, 0.25];

/** Puts the animal on its line and moves its legs: hand over hand while it climbs, loose while it hangs. */
export function rideHang(a: Animal, h: Hang, dt: number): void {
  a.c = [...h.m];
  a.axes = hangAxes(h);
  const holds = h.flip > 0.62;
  stepInAir(a, dt, (i) => !(holds && i < 4));
  if (!holds) return;
  const cycle = h.climbed / ((PULL / HELD) * a.size);
  for (let i = 0; i < 4; i++) {
    const f = a.feet[i];
    const ph = (cycle + HAND[i]) % 1;
    const top = i < 2 ? 1.3 : 1.06;
    // While it holds, the hand stays at its place on the line and the body goes past it.
    const held = ph < HELD;
    const s = held ? top - (ph / HELD) * PULL : top - PULL * (1 - (ph - HELD) / (1 - HELD));
    const at = lineAt(h, s * a.size);
    const off = held ? 0 : Math.sin((Math.PI * (ph - HELD)) / (1 - HELD));
    const side = sideOf(i) * (0.025 + 0.15 * off) * a.size;
    const goal = add(at, add(scale(a.axes.r, side), scale(a.axes.u, -(0.02 + 0.1 * off) * a.size)));
    const grab = 1 - Math.exp(-dt * (f.grip === "line" ? 60 : 16));
    if (f.grip !== "line") {
      letGo(f);
      if (len(sub(goal, f.at)) < 0.06 * a.size) f.grip = "line";
    }
    f.at = f.grip === "line" && held ? goal : add(f.at, scale(sub(goal, f.at), grab));
    f.v = [0, 0, 0];
  }
  for (let i = 4; i < LEG_COUNT; i++) if (a.feet[i].grip === "line") stepFootInAir(a, i, [0, -1, 0], dt);
}
/** Climbs `v` px/s, in pulls. */
export function climb(h: Hang, dt: number, v: number): void {
  const beat = 1 + 0.55 * Math.sin((h.climbed / ((PULL / HELD) * h.size)) * Math.PI * 4);
  const d = Math.min(h.rest, v * beat * dt);
  h.rest -= d;
  h.goal = h.rest;
  h.climbed += d;
}
