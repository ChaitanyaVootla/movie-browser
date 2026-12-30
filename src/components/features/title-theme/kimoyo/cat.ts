/**
 * The cat the bead throws up: a running skeleton and the grains that fill it. Pure. Units: the
 * body from hip to chest is about 1 long, x forward, y up, the ground at about -0.62.
 */
import { between, type Rng } from "../kit";

export type Joint = [x: number, y: number, r: number];
/** Bones as pairs of joints; the grains are spread over them by area. */
export const BONES: readonly (readonly [number, number])[] = [
  [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [4, 6], // rump, loin, ribs, neck, skull to muzzle, ear
  [0, 7], [7, 8], [8, 9], [9, 10], // tail
  [11, 12], [12, 13], [13, 14], [14, 15], // near hind leg: haunch, shank, foot, paw
  [16, 17], [17, 18], [18, 19], // near foreleg
  [20, 21], [21, 22], [22, 23], [23, 24], // far hind leg
  [25, 26], [26, 27], [27, 28], // far foreleg
];
export const JOINTS = 29;
/** Bones from here on are the far legs: darker, drawn first. */
export const FAR_FROM = 17;

/** Two bones from `a` that reach for `b`; `side` = which way the middle joint bends (+1 = forward). */
function reach(a: readonly [number, number], b: readonly [number, number], l1: number, l2: number, side: number): { mid: [number, number]; end: [number, number] } {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const far = Math.hypot(dx, dy) || 1e-6;
  const d = Math.min(Math.max(far, Math.abs(l1 - l2) + 0.02), l1 + l2 - 0.004);
  const base = Math.atan2(dy, dx);
  const bend = Math.acos(Math.min(1, Math.max(-1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))));
  const t = base + bend * side;
  return { mid: [a[0] + Math.cos(t) * l1, a[1] + Math.sin(t) * l1], end: [a[0] + Math.cos(base) * d, a[1] + Math.sin(base) * d] };
}
/** The pose at `phase` (radians, one stride = 2 pi): 0 = stretched out, pi = gathered under itself. */
export function gallop(phase: number): Joint[] {
  const c = Math.cos(phase);
  const gather = (1 - c) / 2;
  const bob = 0.035 * Math.cos(2 * phase + 0.5);
  const pitch = 0.075 * Math.sin(phase + 0.4);
  const hip: [number, number] = [0.04 * gather, bob - pitch];
  const chest: [number, number] = [0.8 - 0.13 * gather, bob + 0.02 + pitch];
  const loin: [number, number] = [hip[0] + (chest[0] - hip[0]) * 0.42, (hip[1] + chest[1]) / 2 + 0.02 + 0.1 * gather];
  const neck: [number, number] = [chest[0] + 0.2, chest[1] + 0.09 - 0.03 * gather];
  const skull: [number, number] = [neck[0] + 0.14, neck[1] + 0.035 - pitch * 0.5];
  const j: Joint[] = [
    [hip[0] - 0.02, hip[1], 0.118],
    [loin[0], loin[1], 0.105],
    [chest[0] - 0.12, chest[1] + 0.005, 0.15],
    [neck[0], neck[1], 0.085],
    [skull[0], skull[1], 0.078],
    [skull[0] + 0.115, skull[1] - 0.03, 0.043],
    [skull[0] - 0.035, skull[1] + 0.105, 0.02],
  ];
  // The tail trails and follows the hips a little late.
  let [x, y] = [hip[0] - 0.1, hip[1] + 0.05];
  for (let i = 0; i < 4; i++) {
    const a = Math.PI - 0.12 + 0.3 * Math.sin(phase - 0.7 - i * 0.75) + i * -0.13;
    x += Math.cos(a) * 0.185;
    y += Math.sin(a) * 0.185;
    j.push([x, y, 0.034 - i * 0.004]);
  }
  const hind = (ph: number, dx: number) => {
    const cc = Math.cos(ph);
    const h: [number, number] = [hip[0] - 0.01 + dx, hip[1] - 0.03];
    const foot: [number, number] = [h[0] + 0.06 - 0.6 * cc, Math.max(-0.6, h[1] - 0.53 + 0.16 * Math.abs(cc) + 0.13 * Math.max(0, Math.sin(ph)))];
    const hock: [number, number] = [foot[0] - 0.1 - 0.05 * cc, foot[1] + 0.17 + 0.03 * cc];
    const leg = reach(h, hock, 0.3, 0.31, 1);
    j.push([h[0], h[1], 0.115], [leg.mid[0], leg.mid[1], 0.07], [leg.end[0], leg.end[1], 0.036], [foot[0], foot[1], 0.032], [foot[0] + 0.06, foot[1] - 0.015, 0.026]);
  };
  const fore = (ph: number, dx: number) => {
    const cc = Math.cos(ph);
    const s: [number, number] = [chest[0] - 0.02 + dx, chest[1] - 0.05];
    const foot: [number, number] = [s[0] + 0.1 + 0.58 * cc, Math.max(-0.6, s[1] - 0.52 + 0.24 * Math.max(0, cc) + 0.08 * Math.max(0, -cc) + 0.16 * Math.max(0, -Math.sin(ph)))];
    const leg = reach(s, foot, 0.3, 0.33, -1);
    j.push([s[0], s[1], 0.098], [leg.mid[0], leg.mid[1], 0.052], [leg.end[0], leg.end[1], 0.03], [leg.end[0] + 0.065, leg.end[1] - 0.012, 0.026]);
  };
  hind(phase, 0);
  fore(phase, 0);
  hind(phase - 0.55, 0.05);
  fore(phase - 0.6, 0.04);
  return j;
}

/** Floats per grain: bone's joints, place along it, place across it, two dice. */
export const GRAIN_FLOATS = 6;
/** Spreads `n` grains over the cat by area; far legs first, so the near side covers them. */
export function bakeGrains(n: number, rng: Rng): Float32Array {
  const pose = gallop(0.6);
  const area = BONES.map(([a, b]) => (Math.hypot(pose[a][0] - pose[b][0], pose[a][1] - pose[b][1]) + 0.05) * (pose[a][2] + pose[b][2]));
  const total = area.reduce((s, a) => s + a, 0);
  const order = BONES.map((_, i) => i).sort((a, b) => Number(a < FAR_FROM) - Number(b < FAR_FROM));
  const out = new Float32Array(n * GRAIN_FLOATS);
  let at = 0;
  let owed = 0;
  for (const i of order) {
    owed += (area[i] / total) * n;
    for (; at < Math.min(n, Math.round(owed)); at++) {
      // Rounded ends: a little past both joints, narrower there.
      const t = between(rng, -0.14, 1.14);
      const past = t < 0 ? -t / 0.14 : t > 1 ? (t - 1) / 0.14 : 0;
      out.set([BONES[i][0], BONES[i][1], t, between(rng, -1, 1) * Math.sqrt(Math.max(0, 1 - past * past)), rng(), rng()], at * GRAIN_FLOATS);
    }
  }
  return out;
}
