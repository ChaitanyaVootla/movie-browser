/**
 * A bat's wing as an arm and a hand: shoulder, elbow, one wrist, and long finger bones that fan out of it.
 * Everything is laid out flat first (x = out from the body, y = towards the head, half a wingspan = 1) and
 * then bent out of that plane, so a wing can beat, lag behind the beat, fold, and wrap round the body.
 */
import { clamp, lerp, smoothstep } from "../kit";

export type V2 = readonly [number, number];
export type V3 = [number, number, number];

export interface WingPose {
  /** 0 = arm stretched out, 1 = folded along the body. */
  arm: number;
  /** 0 = fingers spread, 1 = closed together and folded back. */
  hand: number;
  /** The whole wing swung forward (+) or back, radians. */
  sweep: number;
  /** Rise of the wing at the shoulder (+ up, over the back), radians. */
  lift: number;
  /** How much it bends on the way out, radians per half wingspan (+ up). */
  bend: number;
  /** How far the skin swells between the bones (+ over the back). */
  swell: number;
  /** Trailing edge up (+) or down, per unit of depth. */
  twist: number;
  /** 1 = both wings wrapped round the body like a cloak, closed in front. */
  cloak: number;
}

/** A bone as a slightly bowed line. */
export interface Bone {
  a: V2;
  c: V2;
  b: V2;
}
export interface WingLayout {
  neck: V2;
  shoulder: V2;
  elbow: V2;
  wrist: V2;
  thumb: V2;
  /** Second finger: runs along the front edge and ends against the third. */
  lead: Bone;
  third: Bone;
  fourth: Bone;
  fifth: Bone;
  ankle: V2;
  /** Middle of the skin between the legs. */
  tail: V2;
}

const DEG = Math.PI / 180;
export const SHOULDER: V2 = [0.055, 0.12];
const go = (p: V2, deg: number, len: number): V2 => [p[0] + Math.cos(deg * DEG) * len, p[1] + Math.sin(deg * DEG) * len];
/** A bone from `a` over its knuckle to its tip. */
const bone = (a: V2, d1: number, l1: number, d2: number, l2: number): Bone => {
  const k = go(a, d1, l1);
  const b = go(k, d2, l2);
  return { a, b, c: [2 * k[0] - (a[0] + b[0]) / 2, 2 * k[1] - (a[1] + b[1]) / 2] };
};
export function along(o: Bone, t: number): V2 {
  const [p, q, r] = [(1 - t) * (1 - t), 2 * t * (1 - t), t * t];
  return [o.a[0] * p + o.c[0] * q + o.b[0] * r, o.a[1] * p + o.c[1] * q + o.b[1] * r];
}

export function layoutWing({ arm, hand, sweep }: Pick<WingPose, "arm" | "hand" | "sweep">): WingLayout {
  const s = sweep / DEG;
  const mix = (open: number, shut: number, k = hand) => lerp(open, shut, k) + s * (1 - 0.7 * k);
  const elbow = go(SHOULDER, lerp(-40, -72, arm) + s * (1 - arm), lerp(0.2, 0.19, arm));
  const wrist = go(elbow, lerp(31, 70, arm) + s * (1 - arm), lerp(0.36, 0.25, arm));
  const lead = bone(wrist, mix(12, -58), 0.17, mix(-10, -76), 0.18);
  const third = bone(wrist, mix(-1, -66), 0.27, mix(-34, -88), 0.31);
  const fourth = bone(wrist, mix(-42, -86), 0.25, mix(-62, -98), 0.24);
  const fifth = bone(wrist, mix(-80, -103), 0.25, mix(-99, -103), 0.24);
  const legs = smoothstep(0.45, 1, arm);
  return {
    neck: [0.03, 0.2],
    shoulder: SHOULDER,
    elbow,
    wrist,
    thumb: go(wrist, mix(68, 96), 0.075),
    lead,
    third,
    fourth,
    fifth,
    ankle: [lerp(0.115, 0.05, legs), lerp(-0.35, -0.44, legs)],
    tail: [0, lerp(-0.33, -0.3, legs)],
  };
}

/** Half width of a sleeping bat, from the feet (y = -0.46) to the collar under its chin. */
const WRAP: readonly V2[] = [[-0.46, 0.03], [-0.36, 0.085], [-0.22, 0.142], [-0.06, 0.17], [0.07, 0.165], [0.15, 0.14], [0.2, 0.108], [0.4, 0.06]];
function wrapWidth(y: number): number {
  const i = clamp(WRAP.findIndex((q) => q[0] > y), 1, WRAP.length - 1);
  const [a, b] = [WRAP[i - 1], WRAP[i]];
  return lerp(a[1], b[1], smoothstep(0, 1, clamp((y - a[0]) / (b[0] - a[0]), 0, 1)) * 0.5 + clamp((y - a[0]) / (b[0] - a[0]), 0, 1) * 0.5);
}
/** The shut wing laid round the body like an open coat: from the back over the side to the breast, in soft pleats. */
function wrapRound(x: number, y: number, h: number): V3 {
  const k = clamp((x - SHOULDER[0]) / 0.26, 0, 1);
  const a = lerp(0.75, 2.5, k);
  const r = wrapWidth(y) * (1 + 0.075 * Math.sin(a * 7 + y * 6) * smoothstep(0, 0.3, k)) + h * 0.4;
  return [Math.sin(a) * r, y, Math.cos(a) * r * 0.95 - 0.012];
}

/** Lifts a flat point out of the plane: the wing leaves the shoulder at `lift` and bends on as it goes out. `h` = height over the skin. */
export function bendOut(x: number, y: number, h: number, p: Pick<WingPose, "lift" | "bend" | "twist" | "cloak">): V3 {
  const open = bent(x, y, h, p);
  if (p.cloak <= 0) return open;
  const shut = wrapRound(x, y, h);
  return [lerp(open[0], shut[0], p.cloak), y, lerp(open[2], shut[2], p.cloak)];
}
function bent(x: number, y: number, h: number, p: Pick<WingPose, "lift" | "bend" | "twist">): V3 {
  const r = Math.max(0, x - SHOULDER[0]);
  const root = smoothstep(0, 0.12, r);
  const angle = (p.lift + p.bend * r) * root;
  const lift = p.lift * root;
  const straight = Math.abs(p.bend) < 0.02;
  const out = straight ? r * Math.cos(lift) : (Math.sin(p.lift + p.bend * r) - Math.sin(p.lift)) / p.bend;
  const up = straight ? r * Math.sin(lift) : (Math.cos(p.lift) - Math.cos(p.lift + p.bend * r)) / p.bend;
  const height = h + p.twist * (y - 0.16) * Math.min(1, r * 1.8);
  return [Math.min(x, SHOULDER[0]) + out - Math.sin(angle) * height, y, up + Math.cos(angle) * height];
}

/** One wing beat, `t` 0..1: the wing comes down stretched and reaching forward, then flexes at the wrist and is pulled up half closed. */
export function beat(t: number): WingPose {
  const u = ((t % 1) + 1) % 1;
  const DOWN = 0.54;
  const down = u < DOWN;
  const k = down ? u / DOWN : (u - DOWN) / (1 - DOWN);
  const swing = down ? Math.cos(Math.PI * k) : -Math.cos(Math.PI * k);
  const flex = down ? smoothstep(0.3, 0, k) * 0.24 + smoothstep(0.86, 1, k) * 0.16 : 0.16 + 0.44 * Math.sin(Math.PI * clamp(k * 0.94, 0, 1)) + 0.08 * k;
  const speed = Math.sin(Math.PI * k) * (down ? 1 : -1);
  return {
    arm: flex * 0.72,
    hand: flex * 0.8,
    sweep: (down ? lerp(-0.14, 0.24, smoothstep(0, 1, k)) : lerp(0.24, -0.14, smoothstep(0, 1, k))),
    lift: 0.12 + 0.78 * swing,
    bend: 0.62 * speed + (down ? 0 : -0.35 * Math.sin(Math.PI * k)),
    swell: 0.05 + 0.13 * speed,
    twist: -0.32 * speed,
    cloak: 0,
  };
}

/** From a glide (0) to hanging with the wings wrapped round the body (1). */
export function fold(f: number): WingPose {
  const k = clamp(f, 0, 1);
  return {
    arm: smoothstep(0, 0.92, k),
    hand: smoothstep(0.05, 0.9, k),
    sweep: 0.05 * (1 - k),
    lift: lerp(0.16, -0.12, smoothstep(0.2, 1, k)),
    bend: lerp(-0.25, -5.5, smoothstep(0.45, 1, k)),
    swell: lerp(0.09, 0.03, k),
    twist: 0,
    cloak: smoothstep(0.62, 1, k),
  };
}
