/** From how the Niffler holds himself to where every bone is. World: x right, y up, z towards us, layer px. */
import { BONE, BONES, fingerBone, FINGERS, fingerSpread, JOINT, mirrored, PIVOT, TAIL_BONES } from "./niffler-bones";
import { add, apply, between, frame, IDENTITY, joint, len, mix3, mul, norm, rotX, rotY, rotZ, sub, times, type M3, type V3 } from "./vec";

export interface HandPose {
  /** Wrist, world, and which way the hand lies (x = along the fingers, y = its back). */
  at: V3;
  turn: M3;
  /** Bend of each finger at the knuckle and at the claw: 0 = straight, 1.4 = hooked. */
  curl: readonly number[];
  claw: readonly number[];
  /** 1 = the hand is where it should be even if the arm is too short: nobody sees the arm in the dark of the case. */
  loose: number;
}
export interface FootPose {
  at: V3;
  yaw: number;
  tip: number;
}
export interface NifflerPose {
  /** Pelvis, world; `size` = px per unit. */
  at: V3;
  size: number;
  /** Heading: 0 looks right, -PI/2 at us, -PI left. */
  yaw: number;
  pitch: number;
  roll: number;
  /** Bend of loin, chest, neck: up/down and sideways. */
  bend: readonly [number, number, number];
  swing: readonly [number, number, number];
  /** Head against the neck: sideways, up/down, tilt. */
  head: readonly [number, number, number];
  /** The bill's own twitch, and how far it opens. */
  sniff: number;
  gape: number;
  feet: readonly [FootPose, FootPose];
  hands: readonly [HandPose, HandPose];
  /** Lift and swing of the tail. */
  tail: readonly [number, number];
}
interface Limb {
  a: V3;
  l1: number;
  l2: number;
  f1: M3;
  f2: M3;
}
const limb = (a: V3, k: V3, c: V3): Limb => ({ a, l1: len(sub(k, a)), l2: len(sub(c, k)), f1: frame(sub(k, a), [0, 0, 1]), f2: frame(sub(c, k), [0, 0, 1]) });
const LEGS = ([0, 1] as const).map((s) => ({
  hind: limb(mirrored(JOINT.hip, s), mirrored(JOINT.knee, s), mirrored(JOINT.ankle, s)),
  front: limb(mirrored(JOINT.shoulder, s), mirrored(JOINT.elbow, s), mirrored(JOINT.wrist, s)),
}));
export const ARM = LEGS[0].front.l1 + LEGS[0].front.l2;

export interface Skeleton {
  turn: M3[];
  at: V3[];
  /** Three rows of 4 per bone, for the shader. */
  rows: Float32Array;
}
export const createSkeleton = (): Skeleton => ({ turn: Array.from({ length: BONES }, () => IDENTITY), at: Array.from({ length: BONES }, (): V3 => [0, 0, 0]), rows: new Float32Array(BONES * 12) });

/** Where a point of the resting Niffler is in this pose. */
export const carry = (s: Skeleton, bone: number, p: V3, size: number): V3 => add(s.at[bone], mul(apply(s.turn[bone], sub(p, PIVOT[bone])), size));

export function solveNiffler(s: Skeleton, p: NifflerPose): void {
  const { size } = p;
  const set = (bone: number, turn: M3, at: V3) => {
    s.turn[bone] = turn;
    s.at[bone] = at;
  };
  const child = (bone: number, parent: number, turn: M3) => set(bone, times(s.turn[parent], turn), carry(s, parent, PIVOT[bone], size));
  set(BONE.pelvis, times(rotY(p.yaw), times(rotZ(p.pitch), rotX(p.roll))), p.at);
  child(BONE.loin, BONE.pelvis, times(rotY(p.swing[0]), rotZ(p.bend[0])));
  child(BONE.chest, BONE.loin, times(rotY(p.swing[1]), rotZ(p.bend[1])));
  child(BONE.neck, BONE.chest, times(rotY(p.swing[2] + p.head[0] * 0.45), rotZ(p.bend[2] + p.head[1] * 0.4)));
  child(BONE.head, BONE.neck, times(rotY(p.head[0] * 0.55), times(rotZ(p.head[1] * 0.6), rotX(p.head[2]))));
  child(BONE.bill, BONE.head, rotZ(p.sniff + p.gape * 0.25));
  child(BONE.jaw, BONE.head, rotZ(p.sniff * 0.6 - p.gape * 0.75));
  /** Shoulder or hip to wrist or ankle; returns where the end really is (an arm is only so long). */
  const reach = (side: 0 | 1, rest: Limb, from: number, first: number, to: V3, pole: V3, loose = 0): V3 => {
    const a = carry(s, from, rest.a, size);
    const d = sub(to, a);
    const most = (rest.l1 + rest.l2) * size * 0.995;
    const c = len(d) > most ? add(a, mul(norm(d), most)) : to;
    const body = s.turn[from];
    const k = joint(a, c, rest.l1 * size, rest.l2 * size, apply(body, pole));
    const across = apply(body, [0, 0, 1]);
    set(first + side, between(rest.f1, frame(sub(k, a), across)), a);
    set(first + 2 + side, between(rest.f2, frame(sub(c, k), across)), k);
    return mix3(c, to, loose);
  };
  for (const side of [0, 1] as const) {
    const m = side ? -1 : 1;
    const foot = p.feet[side];
    const ankle = reach(side, LEGS[side].hind, BONE.pelvis, BONE.thigh, foot.at, [0.75, 0.2, 0.4 * m]);
    set(BONE.foot + side, times(rotY(foot.yaw), rotZ(-foot.tip)), ankle);
    const h = p.hands[side];
    const wrist = reach(side, LEGS[side].front, BONE.chest, BONE.upperArm, h.at, [-0.8, -0.1, 0.75 * m], h.loose);
    set(BONE.paw + side, h.turn, wrist);
    for (let f = 0; f < FINGERS; f++) {
      const knuckle = fingerBone(side, f, 0);
      child(knuckle, BONE.paw + side, times(rotY(-fingerSpread(f) * m), rotZ(-h.curl[f])));
      child(knuckle + 1, knuckle, rotZ(-h.claw[f]));
    }
  }
  for (let i = 0; i < TAIL_BONES; i++) child(BONE.tail + i, i ? BONE.tail + i - 1 : BONE.pelvis, times(rotY(p.tail[1] * 0.5), rotZ(-p.tail[0] * 0.4)));
  for (let b = 0; b < BONES; b++) {
    const m = s.turn[b];
    const o = sub(s.at[b], mul(apply(m, PIVOT[b]), size));
    for (let r = 0; r < 3; r++) s.rows.set([m[r] * size, m[r + 3] * size, m[r + 6] * size, o[r]], b * 12 + r * 4);
  }
}
