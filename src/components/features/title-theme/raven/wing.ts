/**
 * The long feathers, one by one: flight feathers and their coverts on a real arm
 * (upper arm, forearm, hand), so a folded wing and a spread one are the same wing;
 * the tail's twelve, the shoulder feathers, the trousers and the bristles over the
 * nostrils. Pure; writes 16 floats per feather.
 */
import type { Pose, WingPose } from "./pose";
import { add, at, basis, dot, norm, scale, sub, type Basis, type V3 } from "./vec";

const ARM = 0.225;
const FOREARM = 0.285;
const HAND = 0.2;
const DEG = Math.PI / 180;

/** What the shader draws: the outline and the gloss of a feather. */
export const KIND = { flight: 0, finger: 1, covert: 2, tail: 3, hair: 4, soft: 5 } as const;

const hash = (n: number): number => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
};

interface Quill {
  /** 0 upper arm, 1 forearm, 2 hand, 3 the skin between shoulder and wrist. */
  bone: 0 | 1 | 2 | 3;
  /** Where on the bone, and how far ahead of it. */
  t: number;
  ahead: number;
  length: number;
  half: number;
  /** Direction in the wing's plane (degrees from the arm's reach, minus = back): wing open / wing shut. */
  open: number;
  shut: number;
  /** Height over the wing's plane. */
  lift: number;
  kind: number;
  /** How much of the load bends it. */
  give: number;
  seed: number;
}

const ramp = (n: number, make: (i: number, t: number) => Quill): Quill[] => Array.from({ length: n }, (_, i) => make(i, n > 1 ? i / (n - 1) : 0));
const PRIMARY_LENGTH = [0.5, 0.53, 0.57, 0.62, 0.68, 0.74, 0.785, 0.79, 0.73, 0.6];
const PRIMARY_OPEN = [-80, -70, -59.5, -49, -38.5, -28.5, -19, -10, -1.5, 6.5];

/** One wing, from the outermost layer in: drawn with a depth buffer, so the order is only for reading. */
const WING: readonly Quill[] = [
  ...ramp(10, (i, t) => ({ bone: 2, t: 0.04 + 0.96 * t ** 0.85, ahead: -0.004, length: PRIMARY_LENGTH[i], half: 0.043 - 0.006 * t, open: PRIMARY_OPEN[i], shut: -96 + 5.5 * t, lift: -0.0016 * i, kind: i > 3 ? KIND.finger : KIND.flight, give: 0.55 + 0.6 * t, seed: 11 + i })),
  ...ramp(10, (i, t) => ({ bone: 1, t: 0.98 - 0.94 * t, ahead: -0.006, length: 0.475 - 0.15 * t, half: 0.05, open: -84 - 15 * t, shut: -94.5 - 3 * t, lift: 0.004 + 0.0022 * i, kind: KIND.flight, give: 0.3, seed: 31 + i })),
  ...ramp(4, (i, t) => ({ bone: 0, t: 0.92 - 0.62 * t, ahead: -0.01, length: 0.34 - 0.1 * t, half: 0.046, open: -99 - 5 * t, shut: -98 - 3 * t, lift: 0.028 + 0.004 * i, kind: KIND.flight, give: 0.2, seed: 47 + i })),
  // Greater coverts.
  ...ramp(9, (i, t) => ({ bone: 2, t: 0.02 + 0.95 * t, ahead: 0.006, length: 0.215 + 0.03 * t, half: 0.031, open: PRIMARY_OPEN[i] * 1.02, shut: -95 + 4 * t, lift: 0.012 - 0.0012 * i, kind: KIND.covert, give: 0.25, seed: 61 + i })),
  ...ramp(11, (i, t) => ({ bone: 1, t: 1 - 0.98 * t, ahead: 0.004, length: 0.2 + 0.012 * t, half: 0.037, open: -86 - 13 * t, shut: -95.5 - 3.5 * t, lift: 0.03 + 0.0018 * i, kind: KIND.covert, give: 0.15, seed: 73 + i })),
  // Middle and small coverts climb over the arm onto the skin of the leading edge.
  ...ramp(10, (i, t) => ({ bone: 1, t: 1 - 1.02 * t, ahead: 0.026, length: 0.125, half: 0.034, open: -88 - 12 * t, shut: -97 - 5 * t, lift: 0.042 + 0.001 * i, kind: KIND.covert, give: 0.1, seed: 89 + i })),
  ...ramp(9, (i, t) => ({ bone: 3, t: 0.99 - 0.93 * t, ahead: -0.045, length: 0.1, half: 0.031, open: -90 - 12 * t, shut: -100 - 8 * t, lift: 0.047, kind: KIND.covert, give: 0.05, seed: 103 + i })),
  ...ramp(10, (i, t) => ({ bone: 3, t: 1.02 - 1.0 * t, ahead: -0.012, length: 0.08, half: 0.028, open: -90 - 12 * t, shut: -102 - 12 * t, lift: 0.045, kind: KIND.covert, give: 0, seed: 117 + i })),
  ...ramp(10, (i, t) => ({ bone: 3, t: 1.02 - 1.0 * t, ahead: 0.014, length: 0.07, half: 0.025, open: -88 - 12 * t, shut: -104 - 14 * t, lift: 0.034, kind: KIND.covert, give: 0, seed: 131 + i })),
  // The little thumb wing, and the coverts along the hand's edge.
  ...ramp(3, (i, t) => ({ bone: 2, t: 0.02 + 0.03 * i, ahead: 0.018, length: 0.17 - 0.04 * t, half: 0.02, open: -14 - 9 * i, shut: -91 - 2 * i, lift: 0.024 + 0.003 * i, kind: KIND.flight, give: 0.1, seed: 143 + i })),
  ...ramp(6, (i, t) => ({ bone: 2, t: 0.95 * t, ahead: 0.02, length: 0.1, half: 0.022, open: -52 + 38 * t, shut: -93, lift: 0.02, kind: KIND.covert, give: 0, seed: 149 + i })),
  // Underneath: what the eye sees when he comes over it.
  ...ramp(10, (i, t) => ({ bone: 3, t: 1 - 0.97 * t, ahead: 0.004, length: 0.19, half: 0.045, open: -86 - 14 * t, shut: -96, lift: -0.018, kind: KIND.soft, give: 0.1, seed: 161 + i })),
  ...ramp(6, (i, t) => ({ bone: 2, t: 0.95 * t, ahead: 0.012, length: 0.17, half: 0.034, open: -76 + 72 * t, shut: -94, lift: -0.016, kind: KIND.soft, give: 0.2, seed: 173 + i })),
];

/** Each feather sits a little its own way. */
const JITTER: readonly number[] = WING.map((q) => hash(q.seed) - 0.5);
/** For the other feathers, by number. */
const ODD: readonly number[] = Array.from({ length: 64 }, (_, i) => hash(i));

const SHOULDER = 11;
const TROUSERS = 12;
const BRISTLES = 22;
const TAIL = 12;
/** Feathers per raven. */
export const QUILLS = 2 * (WING.length + SHOULDER + TROUSERS) + TAIL + BRISTLES;

type Put = (o: V3, d: V3, n: V3, length: number, half: number, bend: number, curve: number, kind: number, shade: number, seed: number) => void;

/** The arm's own axes: out along the reach, ahead, and up through the wing. */
function wingAxes(body: Basis, side: number, w: WingPose): { a: V3; f: V3; n: V3 } {
  const [cs, ss, ct, st, cw, sw] = [Math.cos(w.stroke), Math.sin(w.stroke), Math.cos(w.twist), Math.sin(w.twist), Math.cos(w.sweep), Math.sin(w.sweep)];
  const out = scale(body.r, side);
  const a0 = add(scale(out, cs), body.u, ss);
  const n0 = add(scale(body.u, cs), out, -ss);
  const f1 = add(scale(body.f, ct), n0, st);
  const n1 = add(scale(n0, ct), body.f, -st);
  return { a: add(scale(a0, cw), f1, sw), f: add(scale(f1, cw), a0, -sw), n: n1 };
}

function wing(put: Put, body: Basis, o: V3, side: number, w: WingPose, ruffle: number): void {
  const { a, f, n } = wingAxes(body, side, w);
  const x = w.flex;
  const shut = x * x * (3 - 2 * x);
  // Folded, the wing lies on the outside of the flank.
  const s = add(at(body, o, 0.185 + 0.015 * shut, 0.075 + 0.035 * shut, side * (0.105 + 0.01 * shut)), n, 0.02 * shut);
  const inPlane = (p: V3, angle: number, l: number): V3 => add(add(p, a, Math.cos(angle) * l), f, Math.sin(angle) * l);
  const elbow = inPlane(s, (-22 - 65 * x) * DEG, ARM);
  const wrist = inPlane(elbow, (30 + 31 * x) * DEG, FOREARM);
  // The hand hinges on its own at the wrist.
  const [ch, sh] = [Math.cos(w.hand), Math.sin(w.hand)];
  const ah = add(scale(a, ch), n, sh);
  const nh = add(scale(n, ch), a, -sh);
  const hand = (-7 - 83 * x) * DEG;
  const tip = add(add(wrist, ah, Math.cos(hand) * HAND), f, Math.sin(hand) * HAND);
  const from = [s, elbow, wrist, s];
  const to = [elbow, wrist, tip, wrist];
  WING.forEach((q, i) => {
    const onHand = q.bone === 2;
    const [ax, nx] = onHand ? [ah, nh] : [a, n];
    const [p, r] = [from[q.bone], to[q.bone]];
    let angle = q.open + (q.shut - q.open) * shut;
    // Half open, the hand carries its fan with it; fingers close up when the wing is unloaded.
    if (onHand) angle = (q.open + 7) * (1 - 0.35 * (1 - w.spread) * (1 - shut)) * (1 - shut) + (q.shut + 90) * shut - 7 - 83 * x + (1 - shut) * x * 26;
    const skin = q.bone === 3 && q.kind === KIND.covert;
    const jitter = JITTER[i];
    const rad = (angle + jitter * 2.2) * DEG;
    const [c, si] = [Math.cos(rad), Math.sin(rad)];
    const d: V3 = [ax[0] * c + f[0] * si, ax[1] * c + f[1] * si, ax[2] * c + f[2] * si];
    // Each lies on its neighbour like a slat: tipped a little about its own shaft.
    const lead: V3 = [-ax[0] * si + f[0] * c, -ax[1] * si + f[1] * c, -ax[2] * si + f[2] * c];
    const tilt = 0.1 + 0.1 * (1 - shut);
    const k = Math.min(1.02, q.t);
    // Folded, the wing rounds the flank, and its front edge goes in under the breast's feathers.
    const round = shut * [-1.1 + k * 0.5, -0.6 + k * 0.9, 0.35, -0.8 + k * 1.3][q.bone];
    const nq: V3 = [nx[0] - lead[0] * tilt + a[0] * round, nx[1] - lead[1] * tilt + a[1] * round, nx[2] - lead[2] * tilt + a[2] * round];
    const up = q.lift * (0.5 + 0.12 * shut) + (q.kind === KIND.covert ? ruffle * 0.012 : 0) - (skin ? 0.05 * shut : 0);
    if (skin) for (let c = 0; c < 3; c++) d[c] += nx[c] * 0.3 * shut;
    const ahead = q.ahead - (skin ? 0.07 * shut * (1 - k) ** 2 : 0);
    const base: V3 = [
      p[0] + (r[0] - p[0]) * k + f[0] * ahead + nx[0] * up,
      p[1] + (r[1] - p[1]) * k + f[1] * ahead + nx[1] * up,
      p[2] + (r[2] - p[2]) * k + f[2] * ahead + nx[2] * up,
    ];
    const bow = w.bend * q.give * (1 - shut) - 0.05 - 0.05 * shut + jitter * 0.03 + ruffle * 0.05;
    put(base, d, nq, q.length * (1 + jitter * 0.05), q.half * side, bow, -0.05 * (1 - shut) * (onHand ? 1 : 0.4), q.kind, 1, q.seed + side * 0.31);
  });
  // Shoulder feathers bridge the back and the wing.
  for (let i = 0; i < SHOULDER; i++) {
    const row = i % 2;
    const t = i / (SHOULDER - 1);
    const base = at(body, o, 0.23 - 0.24 * t, 0.16 - 0.012 * t - row * 0.022, side * (0.05 + row * 0.055 + 0.012 * t));
    const open = 1 - shut;
    const d = norm(add(add(add(scale(body.f, -1), body.r, side * (0.16 + 0.5 * open)), body.u, -0.1 + 0.35 * open * Math.sin(w.stroke)), a, 0.25 * open));
    const nrm = norm(add(add(body.u, body.r, side * 0.75 * (1 - 0.6 * open)), d, 0));
    put(base, d, nrm, 0.2 + 0.03 * ODD[i + 7], 0.05 * side, -0.05 + ruffle * 0.14, 0, KIND.covert, 1, 200 + i + side * 0.31);
  }
}

/** Every long feather of one pose, 16 floats each: root, length, direction, half width (minus = mirrored), normal, bow, side curve, kind, shade, seed. */
export function writeQuills(out: Float32Array, p: Pose, body: Basis, o: V3, head: Basis, ho: V3, ankles: readonly V3[]): void {
  let i = 0;
  const put: Put = (q, d, n, length, half, bend, curve, kind, shade, seed) => {
    out[i] = q[0]; out[i + 1] = q[1]; out[i + 2] = q[2]; out[i + 3] = length;
    out[i + 4] = d[0]; out[i + 5] = d[1]; out[i + 6] = d[2]; out[i + 7] = half;
    out[i + 8] = n[0]; out[i + 9] = n[1]; out[i + 10] = n[2]; out[i + 11] = bend;
    out[i + 12] = curve; out[i + 13] = kind; out[i + 14] = shade; out[i + 15] = seed;
    i += 16;
  };
  wing(put, body, o, -1, p.left, p.ruffle);
  wing(put, body, o, 1, p.right, p.ruffle);

  // The tail turns about its root; the middle pair is longest and lies on top (the raven's wedge).
  const root = at(body, o, -0.35, 0.024, 0);
  const [ct, st, cy, sy] = [Math.cos(p.tailPitch), Math.sin(p.tailPitch), Math.cos(p.tailYaw), Math.sin(p.tailYaw)];
  const back = norm(add(add(scale(body.f, -ct * cy), body.u, st), body.r, sy));
  const top = norm(add(body.u, back, -dot(body.u, back)));
  const wide = norm(sub(body.r, scale(back, dot(body.r, back))));
  for (let k = 0; k < TAIL; k++) {
    const c = (k - 5.5) / 5.5;
    const a = c * (0.06 + p.tailFan * 0.86);
    const deep = Math.abs(k - 5.5);
    const d = norm(add(add(scale(back, Math.cos(a)), wide, Math.sin(a)), top, -Math.abs(c) * 0.05));
    const n = norm(add(add(top, wide, c * 0.22), d, 0));
    put(add(add(root, wide, c * 0.026), top, -0.0026 * deep), d, n, 0.475 - 0.13 * Math.abs(c) ** 1.5, 0.04 * (c < 0 ? -1 : 1), -0.05 + 0.03 * ODD[k + 3], 0, KIND.tail, 1, 240 + k);
  }

  // Trousers: soft feathers down to the ankle, in two rings.
  for (const side of [-1, 1]) {
    const ankle = ankles[side < 0 ? 0 : 1];
    const hip = at(body, o, -0.045, -0.09, side * 0.078);
    const down = norm(sub(ankle, hip));
    const span = Math.hypot(...sub(ankle, hip));
    const e1 = norm(sub(body.r, scale(down, dot(body.r, down))));
    const e2 = norm(sub(body.f, add(scale(down, dot(body.f, down)), e1, dot(body.f, e1))));
    for (let k = 0; k < TROUSERS; k++) {
      const low = k >= 6 ? 1 : 0;
      const turn = (k / 6) * Math.PI * 2 + low * 0.5;
      const outward = add(scale(e1, Math.cos(turn)), e2, Math.sin(turn));
      const base = add(add(hip, down, span * (0.12 + 0.36 * low)), outward, 0.056 - 0.02 * low);
      const d = norm(add(down, outward, -0.16));
      put(base, d, norm(sub(outward, scale(d, dot(outward, d)))), span * (0.72 - 0.12 * low) + 0.035 * ODD[k + 5], 0.036 - 0.006 * low, -0.04 + p.ruffle * 0.15, 0, KIND.soft, 0.75, 260 + k + side * 0.31);
    }
  }

  // Bristles lie forward over the nostrils.
  for (let k = 0; k < BRISTLES; k++) {
    const row = k < 11 ? 0 : 1;
    const u = (k % 11) / 10 - 0.5;
    const turn = u * 2.7;
    const base = at(head, ho, 0.106 + row * 0.018, 0.004 + 0.05 * Math.cos(turn), 0.041 * Math.sin(turn));
    const aim = basis(0, -0.12 - 0.14 * ODD[k] - 0.1 * Math.cos(turn), 0).f;
    const d = norm(add(add(scale(head.f, aim[0]), head.u, aim[1]), head.r, -Math.sin(turn) * 0.1));
    const n = norm(add(scale(head.u, Math.cos(turn)), head.r, Math.sin(turn)));
    put(base, d, n, 0.095 + 0.03 * ODD[k + 40], 0.0105, -0.04 + p.ruffle * 0.1, 0, KIND.hair, 0.9, 280 + k);
  }
}
