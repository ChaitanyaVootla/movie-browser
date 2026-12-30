/**
 * How the branch moves. The main stem is a stiff rod that is bent out of its place and comes back; every shoot hangs on it
 * with its own weight, the flower nods on its neck, leaf stalks tremble. `pose` turns all of it into the numbers the GPU
 * draws from. Pure apart from the arrays it fills.
 */
import { clamp, smoothstep } from "../kit";
import type { Plant } from "./plant";
import { pointOn, SHOOT_POINTS, STALK_POINTS, wayOn } from "./plant";
import { between, byVector, cross, facing, plus, size, sub, times, turn, type Quat, type Vec3 } from "./turn";
import { NODES } from "./wood.glsl";

/** Something that turns about its foot: a vector (axis x angle) and its speed. */
export interface Hinge {
  w: Vec3;
  v: Vec3;
  /** Its own beat (1/s) and how soon it is quiet. */
  hz: number;
  damp: number;
  /** Foot to tip at rest, and how heavy. */
  arm: Vec3;
  heavy: number;
}
export interface Sway {
  plant: Plant;
  /** The main stem's way out of its place, x y z after each other. */
  u: Float32Array;
  uv: Float32Array;
  hold: Float32Array;
  shoots: Hinge[];
  necks: Hinge[];
  sprays: Hinge[];
  leafRest: Quat[][];
  flowerRest: Quat[];
  /** Where things are now: filled by `pose`. */
  points: Vec3[];
  tips: Vec3[];
  flowerAt: Vec3[];
  flowerQ: Quat[];
  sprayTips: Vec3[];
  /** 0 nothing has grown, 1.4 all of it. */
  grown: number;
}

const hinge = (arm: Vec3, hz: number, damp: number, heavy: number): Hinge => ({ w: [0, 0, 0], v: [0, 0, 0], hz, damp, arm, heavy });

export function createSway(plant: Plant): Sway {
  const hold = new Float32Array(NODES);
  for (let i = 0; i < NODES; i++) hold[i] = 34 + (plant.stem.points[i][2] < -4 ? 130 : 0) + (i < 6 ? 260 : 0);
  return {
    plant,
    u: new Float32Array(NODES * 3),
    uv: new Float32Array(NODES * 3),
    hold,
    shoots: plant.shoots.map((s) => {
      const arm = sub(s.points[s.points.length - 1], s.points[0]);
      const f = plant.flowers[s.flower];
      return hinge(arm, f.kind === "bloom" ? 1.05 : f.kind === "half" ? 1.25 : 1.6, 1.5, f.size);
    }),
    necks: plant.flowers.map((f) => hinge([f.look[0] * f.size, f.look[1] * f.size, f.look[2] * f.size], f.kind === "bloom" ? 1.9 : 2.5, 2.6, f.size)),
    sprays: plant.sprays.map((s, i) => hinge(sub(s.points[s.points.length - 1], s.points[0]), 2.1 + 0.25 * (i % 4), 2.4, 20)),
    leafRest: plant.sprays.map((s) => s.leaves.map((leaf) => facing(leaf.way, leaf.front))),
    flowerRest: plant.flowers.map((f, i) => times(facing(f.look, [0, 0, 1]), byVector([0, 1, 0], i * 1.7))),
    points: plant.stem.points.map((p): Vec3 => [p[0], p[1], p[2]]),
    tips: plant.shoots.map((s): Vec3 => [...s.points[s.points.length - 1]]),
    flowerAt: plant.flowers.map((f): Vec3 => [...plant.shoots[f.shoot].points[SHOOT_POINTS - 1]]),
    flowerQ: plant.flowers.map((): Quat => [0, 0, 0, 1]),
    sprayTips: plant.sprays.map((s): Vec3 => [...s.points[s.points.length - 1]]),
    grown: 9,
  };
}

/** A push `f` (px/s of the tip) on something that turns about its foot. */
export function push(h: Hinge, f: Readonly<Vec3>, k = 1): void {
  const l = Math.max(12, size(h.arm));
  const t = cross(h.arm, f);
  const g = k / (l * l);
  h.v[0] += t[0] * g;
  h.v[1] += t[1] * g;
  h.v[2] += t[2] * g;
}

function swing(h: Hinge, dt: number, most: number): number {
  const s = (2 * Math.PI * h.hz) ** 2;
  let e = 0;
  for (let c = 0; c < 3; c++) {
    h.v[c] += (-s * h.w[c] - h.damp * h.v[c]) * dt;
    h.w[c] += h.v[c] * dt;
    e = Math.max(e, Math.abs(h.v[c]) + Math.abs(h.w[c]) * 4);
  }
  const a = size(h.w);
  if (a > most) for (let c = 0; c < 3; c++) h.w[c] *= most / a;
  return e;
}

const TIE = 2300;
/** One step; returns how lively it still is (1 = clearly moving). */
export function stepSway(s: Sway, dt: number): number {
  const { u, uv, hold, plant } = s;
  const n = NODES;
  let e = 0;
  const before: Vec3[] = plant.shoots.map((shoot) => speedAt(s, shoot.at));
  for (let i = 1; i < n; i++) {
    for (let c = 0; c < 3; c++) {
      const o = i * 3 + c;
      const next = i < n - 1 ? u[o + 3] : u[o];
      uv[o] += (-hold[i] * u[o] + TIE * (u[o - 3] - 2 * u[o] + next) - 3.1 * uv[o]) * dt;
    }
  }
  for (let o = 3; o < n * 3; o++) {
    u[o] += uv[o] * dt;
    e = Math.max(e, Math.abs(uv[o]) * 0.05 + Math.abs(u[o]) * 0.12);
  }
  plant.shoots.forEach((shoot, i) => {
    // What it hangs on moves away under it: it stays behind.
    const now = speedAt(s, shoot.at);
    const pull: Vec3 = [before[i][0] - now[0], before[i][1] - now[1], before[i][2] - now[2]];
    push(s.shoots[i], pull, 1.1);
    const v0: Vec3 = [...s.shoots[i].v];
    e = Math.max(e, swing(s.shoots[i], dt, 0.85));
    const neck = s.necks[shoot.flower];
    for (let c = 0; c < 3; c++) neck.v[c] -= (s.shoots[i].v[c] - v0[c]) * 0.55;
    e = Math.max(e, swing(neck, dt, 0.6) * 0.8);
  });
  plant.sprays.forEach((spray, i) => {
    const h = s.sprays[i];
    if (spray.on >= 0) for (let c = 0; c < 3; c++) h.v[c] -= s.shoots[spray.on].v[c] * 1.4 * dt;
    e = Math.max(e, swing(h, dt, 0.9) * 0.6);
  });
  return e;
}

function speedAt(s: Sway, t: number): Vec3 {
  const o = Math.round(t * (NODES - 1)) * 3;
  return [s.uv[o], s.uv[o + 1], s.uv[o + 2]];
}

/** How far along the plant something is, 0 at the root: it grows in this order. */
export const bornAt = (p: Plant, on: number, at: number): number => (on < 0 ? at * 0.86 : p.shoots[on].at * 0.86 + 0.02 + at * 0.1);
export const grownOf = (s: Sway, born: number, over = 0.2): number => smoothstep(0, over, s.grown - born);

export interface PoseArrays {
  /** Rows of NODES points: the main stem, the shoots, the leaf stalks. */
  stems: Float32Array;
  /** Per leaf 16 numbers. */
  leaves: Float32Array;
}
export const stemRows = (p: Plant): number => 1 + p.shoots.length + p.sprays.length;
export const leafCount = (p: Plant): number => p.sprays.reduce((n, s) => n + s.leaves.length, 0);
export const createPose = (p: Plant): PoseArrays => ({ stems: new Float32Array(stemRows(p) * NODES * 4), leaves: new Float32Array(leafCount(p) * 16) });

export function pose(s: Sway, out: PoseArrays): void {
  const { plant, u, points } = s;
  const { stem, shoots, sprays } = plant;
  const put = (row: number, i: number, p: Readonly<Vec3>, r: number) => {
    const o = (row * NODES + i) * 4;
    out.stems[o] = p[0];
    out.stems[o + 1] = p[1];
    out.stems[o + 2] = p[2];
    out.stems[o + 3] = r;
  };
  for (let i = 0; i < NODES; i++) {
    const p = points[i];
    for (let c = 0; c < 3; c++) p[c] = stem.points[i][c] + u[i * 3 + c];
    put(0, i, p, stem.radius[i] * (s.grown > 2 ? 1 : grownOf(s, (0.86 * i) / (NODES - 1), 0.3)));
  }
  const turned = (t: number): Quat => between(wayOn(stem.points, t), wayOn(points, t));
  const hosts: Quat[] = [];
  shoots.forEach((shoot, n) => {
    const h = s.shoots[n];
    const base = pointOn(points, shoot.at);
    const q0 = turned(shoot.at);
    const g = s.grown > 2 ? 1 : grownOf(s, bornAt(plant, -1, shoot.at), 0.22);
    for (let i = 0; i < SHOOT_POINTS; i++) {
      const f = i / (SHOOT_POINTS - 1);
      const p = plus(base, turn(times(byVector(h.w, 0.3 + 0.7 * f), q0), sub(shoot.points[i], shoot.points[0])), g);
      put(1 + n, i, p, shoot.radius[i] * g);
      if (i === SHOOT_POINTS - 1) s.tips[n] = p;
    }
    const host = times(byVector(h.w), q0);
    hosts.push(q0);
    s.flowerAt[shoot.flower] = s.tips[n];
    s.flowerQ[shoot.flower] = times(times(byVector(s.necks[shoot.flower].w), host), s.flowerRest[shoot.flower]);
  });
  let o = 0;
  sprays.forEach((spray, n) => {
    const row = 1 + shoots.length + n;
    const h = s.sprays[n];
    const on = spray.on;
    const share = on < 0 ? 0 : 0.3 + 0.7 * spray.at;
    const q0 = on < 0 ? turned(spray.at) : times(byVector(s.shoots[on].w, share), hosts[on]);
    let base: Vec3;
    if (on < 0) base = pointOn(points, spray.at);
    else {
      const x = spray.at * (SHOOT_POINTS - 1);
      const i = Math.min(SHOOT_POINTS - 2, Math.floor(x));
      const a = ((1 + on) * NODES + i) * 4;
      base = [0, 1, 2].map((c) => out.stems[a + c] + (out.stems[a + 4 + c] - out.stems[a + c]) * (x - i)) as Vec3;
    }
    const g = s.grown > 2 ? 1 : grownOf(s, bornAt(plant, on, spray.at) + 0.04, 0.26);
    const line: Vec3[] = [];
    for (let i = 0; i < STALK_POINTS; i++) {
      const f = i / (STALK_POINTS - 1);
      const p = plus(base, turn(times(byVector(h.w, 0.35 + 0.65 * f), q0), sub(spray.points[i], spray.points[0])), g);
      line.push(p);
      put(row, i, p, spray.radius[i] * g);
    }
    s.sprayTips[n] = line[STALK_POINTS - 1];
    const q = times(byVector(h.w), q0);
    spray.leaves.forEach((leaf, i) => {
      const p = pointOn(line, leaf.along);
      const lq = times(q, s.leafRest[n][i]);
      const d = out.leaves;
      d[o++] = p[0];
      d[o++] = p[1];
      d[o++] = p[2];
      d[o++] = leaf.length * clamp(g * 1.2 - 0.2, 0, 1);
      d[o++] = lq[0];
      d[o++] = lq[1];
      d[o++] = lq[2];
      d[o++] = lq[3];
      d[o++] = leaf.width * (0.4 + 0.6 * g);
      d[o++] = leaf.bend + 0.5 * h.w[0];
      d[o++] = leaf.fold + (1 - g) * 1.1;
      d[o++] = leaf.seed;
      d[o++] = leaf.red;
      d[o++] = 1;
      d[o++] = 0;
      d[o++] = 0;
    });
  });
}
