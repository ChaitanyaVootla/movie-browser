/**
 * The bodies of the crowd, as bones (pure): they run, climb, fall and reach. The graphics card paints each of these
 * poses once into one picture (`BAKE` in crowd.glsl.ts); on the page a figure is one of these tiles.
 */
import { createRng, between } from "../kit/rng";

export const TILE = 128;
export const COLS = 8;
export const ROWS = 6;
/** Bones a pose is made of; the shader's arrays are this long. */
export const BONES = 30;
/** Where the poses of a kind begin and how many there are. Runners and climbers go round, the others are each their own. */
export const POSES = { run: [0, 16], climb: [16, 16], fall: [32, 8], reach: [40, 8] } as const;
/** Half a tile in body heights: hips in the middle, raised hands still inside. */
export const HALF = 0.86;

type V = readonly [number, number, number];
interface Side {
  /** Angles from hanging down, forwards; then how far it stands off sideways. */
  thigh: number;
  knee: number;
  open: number;
  arm: number;
  elbow: number;
  off: number;
}
interface Pose {
  /** Forwards out of the upright. */
  lean: number;
  /** 0 = seen from the side, 1.57 = from behind. */
  yaw: number;
  head: number;
  sides: readonly [Side, Side];
}

const { sin, cos, max, PI } = Math;

function poseOf(tile: number): Pose {
  if (tile < POSES.climb[0]) {
    const a = (tile / POSES.run[1]) * PI * 2;
    const side = (f: number, reach: number): Side => ({ thigh: 0.32 + 0.86 * sin(f), knee: 0.22 + 1.25 * max(0, cos(f)), open: 0.08, arm: reach + 0.62 * sin(f + PI), elbow: 0.8 - 0.35 * sin(f + PI), off: 0.12 });
    return { lean: 0.42 + 0.05 * sin(2 * a), yaw: 0.35, head: -0.25, sides: [side(a, 1.15), side(a + PI, 0.85)] };
  }
  if (tile < POSES.fall[0]) {
    const a = ((tile - POSES.climb[0]) / POSES.climb[1]) * PI * 2;
    const side = (f: number): Side => ({ thigh: 0.95 + 0.62 * sin(f), knee: 1.25 + 0.72 * sin(f), open: 0.34, arm: 2.0 + 0.95 * sin(f + PI), elbow: 0.85 - 0.72 * sin(f + PI), off: 0.3 });
    return { lean: 0.3, yaw: 0.95, head: -0.3, sides: [side(a), side(a + PI)] };
  }
  const rng = createRng(tile * 97 + 5);
  const some = (a: number, b: number) => between(rng, a, b);
  if (tile < POSES.reach[0]) {
    const side = (): Side => ({ thigh: some(-0.7, 1.3), knee: some(0.2, 1.5), open: some(0, 0.5), arm: some(0.6, 3.1), elbow: some(0, 1), off: some(0.1, 0.9) });
    return { lean: some(-0.4, 0.8), yaw: some(0.1, 1.1), head: some(-0.5, 0.4), sides: [side(), side()] };
  }
  const side = (high: number): Side => ({ thigh: some(-0.35, 0.75), knee: some(0.1, 0.8), open: some(0.05, 0.3), arm: high, elbow: some(0, 0.7), off: some(0.05, 0.4) });
  const both = tile % 2 ? some(2.2, 3) : some(0.5, 1.7);
  return { lean: some(-0.1, 0.55), yaw: some(0.15, 1), head: some(-0.6, 0.1), sides: [side(some(2.1, 2.95)), side(both)] };
}

/** Two numbers of four each per bone: x, y, depth, radius at both ends; x right, y up, in half tiles. */
export function bonesOf(tile: number): { a: Float32Array; b: Float32Array } {
  const pose = poseOf(tile);
  const rng = createRng(tile * 31 + 9);
  const a = new Float32Array(BONES * 4).fill(-9);
  const b = new Float32Array(BONES * 4).fill(-9);
  const [cy, sy] = [cos(pose.yaw), sin(pose.yaw)];
  const add = (p: V, k: number, d: V): V => [p[0] + d[0] * k, p[1] + d[1] * k, p[2] + d[2] * k];
  let n = 0;
  const bone = (p: V, q: V, rp: number, rq: number) => {
    if (n >= BONES) return;
    for (const [to, v, r] of [[a, p, rp], [b, q, rq]] as const) {
      to.set([(v[0] * cy + v[2] * sy) / HALF, v[1] / HALF, (v[2] * cy - v[0] * sy) / HALF, r / HALF], n * 4);
    }
    n++;
  };
  /** Which way a limb goes: `t` forwards from hanging, `o` off to its side. */
  const way = (t: number, o: number, s: number): V => [sin(t) * cos(o), -cos(t) * cos(o), sin(o) * s];
  const spine: V = [sin(pose.lean), cos(pose.lean), 0];
  const hip: V = [0, 0, 0];
  const neck = add(hip, 0.35, spine);
  const wide = between(rng, 0.92, 1.1);
  bone(hip, add(hip, 0.13, spine), 0.08 * wide, 0.074 * wide);
  bone(add(hip, 0.12, spine), add(hip, 0.27, spine), 0.075 * wide, 0.093 * wide);
  const h = pose.lean + pose.head;
  const skull = add(neck, 0.1, [sin(h + 0.15), cos(h + 0.15), 0]);
  bone(neck, skull, 0.036, 0.042);
  bone(add(skull, 0.012, [cos(h), -sin(h), 0]), add(skull, 0.03, [sin(h), cos(h), 0]), 0.05, 0.058);
  // Hair or a hood, and cloth that flies behind.
  const back: V = [-cos(h), sin(h), 0];
  if (tile % 3 === 0) bone(add(skull, 0.02, back), add(skull, 0.1, [back[0], back[1] - 0.6, 0]), 0.055, 0.02);
  bone(add(hip, 0.03, spine), add(hip, 0.13, [-0.75, -0.62, 0]), 0.068, between(rng, 0.03, 0.05));
  pose.sides.forEach((q, i) => {
    const s = i ? -1 : 1;
    const shoulder: V = [neck[0] - 0.045 * spine[0], neck[1] - 0.045 * spine[1], 0.115 * s * wide];
    bone(add(neck, -0.05, spine), shoulder, 0.06, 0.046);
    const elbow = add(shoulder, 0.165, way(q.arm + pose.lean * 0.6, q.off, s));
    bone(shoulder, elbow, 0.043, 0.034);
    const fore = way(q.arm + pose.lean * 0.6 + q.elbow, q.off * 0.6, s);
    const wrist = add(elbow, 0.15, fore);
    bone(elbow, wrist, 0.036, 0.02);
    const palm = add(wrist, 0.035, fore);
    bone(wrist, palm, 0.018, 0.022);
    for (const f of [-1, 0.1, 1.1]) {
      const t = q.arm + pose.lean * 0.6 + q.elbow + f * 0.42 + between(rng, -0.15, 0.25);
      bone(palm, add(palm, between(rng, 0.045, 0.06), way(t, q.off * 0.6 + f * 0.12, s)), 0.011, 0.007);
    }
    const socket: V = [0, -0.02, 0.055 * s];
    const knee = add(socket, 0.245, way(q.thigh, q.open, s));
    bone(socket, knee, 0.073, 0.052);
    const shin = way(q.thigh - q.knee, q.open * 0.5, s);
    const heel = add(knee, 0.235, shin);
    bone(knee, heel, 0.052, 0.036);
    // Shoes stand square to the shin.
    bone(add(heel, 0.01, shin), add(heel, 0.095, way(q.thigh - q.knee + 1.35, 0.05, s)), 0.033, 0.024);
  });
  return { a, b };
}
