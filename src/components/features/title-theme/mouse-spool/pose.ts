/**
 * From how the mouse holds itself to where every bone is. World space: x right, y up, z towards us, in layer px.
 * Hips, chest and the four places its feet stand on are given; the back bends to join them, and each leg reaches its own
 * foothold. A heel comes off the floor only when the leg could not reach it otherwise.
 */
import { BONE, BONES, FRONT_BALL, HIND_BALL, JOINT, mirrored, PIVOT, TAIL_BONES } from "./bones";
import { CH, type Rig } from "./rig";
import { add, apply, between, cross, dot, frame, IDENTITY, joint, len, mix3, mul, norm, rotX, rotY, rotZ, sub, times, type M3, type V3 } from "./vec";

const SIDE: V3 = [0, 0, 1];
const [L1, L2] = [len(sub(JOINT.loin, JOINT.pelvis)), len(sub(JOINT.chest, JOINT.loin))];
/** The longest a back can be, units. */
export const BACK = (L1 + L2) * 0.998;
const PELVIS_REST = frame(sub(JOINT.loin, JOINT.pelvis), SIDE);
const LOIN_REST = frame(sub(JOINT.chest, JOINT.loin), SIDE);
export const across = (yaw: number): V3 => [Math.sin(yaw), 0, Math.cos(yaw)];

export interface Spine {
  pelvis: V3;
  loin: V3;
  chest: V3;
  hips: M3;
  waist: M3;
}
/** The nearer hips and chest are to each other, the higher the back is arched between them. */
export function spineOf(v: Float64Array, u: number): Spine {
  const pelvis: V3 = [v[CH.px], v[CH.py], v[CH.pz]];
  let chest: V3 = [v[CH.cx], v[CH.cy], v[CH.cz]];
  const way = sub(chest, pelvis);
  if (len(way) > BACK * u) chest = add(pelvis, mul(norm(way), BACK * u));
  const [a, b] = [across(v[CH.yp]), across(v[CH.yc])];
  const middle = norm(add(a, mul(b, 1.02)));
  const loin = joint(pelvis, chest, L1 * u, L2 * u, cross(middle, way));
  return {
    pelvis, loin, chest,
    hips: between(PELVIS_REST, frame(sub(loin, pelvis), a)),
    waist: between(LOIN_REST, frame(sub(chest, loin), middle)),
  };
}
export const tailRoot = (s: Spine, u: number): V3 => add(s.pelvis, mul(apply(s.hips, sub(JOINT.tail, JOINT.pelvis)), u));

const limb = (a: V3, b: V3, c: V3) => ({ a, l1: len(sub(b, a)), l2: len(sub(c, b)), f1: frame(sub(b, a), SIDE), f2: frame(sub(c, b), SIDE) });
type Limb = ReturnType<typeof limb>;
const LEGS = ([0, 1] as const).map((s) => ({
  hind: limb(mirrored(JOINT.hip, s), mirrored(JOINT.knee, s), mirrored(JOINT.ankle, s)),
  front: limb(mirrored(JOINT.shoulder, s), mirrored(JOINT.elbow, s), mirrored(JOINT.wrist, s)),
}));

/** What a planted foot cannot reach any more it holds back: hips and chest go with it. The feet carry the body, never the other way round. */
export function strain(r: Rig): void {
  const { u, v } = r;
  const move = (end: 0 | 3, by: V3, k: number) => {
    for (const c of [0, 1, 2] as const) {
      r.drag[end + c] += by[c] * k;
      v[end + c] += by[c] * k;
    }
  };
  const [hind, front] = [r.feet[0].bears + r.feet[1].bears, r.feet[2].bears + r.feet[3].bears];
  for (let round = 0; round < 8; round++) {
    // A back has its length: the end that bears less gives way.
    const long: V3 = [v[3] - v[0], v[4] - v[1], v[5] - v[2]];
    const over = len(long) - BACK * u;
    if (over > 0) {
      const share = (front + 0.05) / (front + hind + 0.1);
      move(0, norm(long), over * share);
      move(3, norm(long), over * (share - 1));
    }
    const s = spineOf(v, u);
    const chest = times(rotY(v[CH.yc]), rotZ(v[CH.cp]));
    let worst = 0;
    for (const i of [0, 1, 2, 3] as const) {
      const f = r.feet[i];
      const side = (i % 2) as 0 | 1;
      const bears = i > 1 ? Math.min(f.bears, 1 - Math.min(1, v[CH.left + side] * 4)) : f.bears;
      if (bears < 0.01) continue;
      const rest = i < 2 ? LEGS[side].hind : LEGS[side].front;
      const from = i < 2 ? add(s.pelvis, mul(apply(s.hips, sub(rest.a, JOINT.pelvis)), u)) : add(s.chest, mul(apply(chest, sub(rest.a, JOINT.chest)), u));
      const most = i < 2 ? (rest.l1 + rest.l2) * u * 0.965 : (rest.l1 + rest.l2) * u * 0.97 + 2.6 * u;
      const flat = times(rotY(f.yaw), rotZ(f.lean));
      let way: V3 = [0, 0, 0];
      let least = Infinity;
      for (const tip of [f.tip, 0.5, 0.95, 1.4]) {
        const d = sub(add(f.at, apply(times(flat, rotZ(-Math.max(tip, f.tip))), mul(i < 2 ? HIND_BALL : FRONT_BALL, -u))), from);
        if (len(d) < least) [least, way] = [len(d), d];
      }
      const far = (least - most) * bears;
      if (far <= 0) continue;
      worst = Math.max(worst, far);
      const by = mul(norm(way), far);
      move(i < 2 ? 0 : 3, by, 1);
      move(i < 2 ? 3 : 0, by, 0.55);
    }
    if (worst < 0.02 * u) return;
  }
}

export interface Skeleton {
  turn: M3[];
  at: V3[];
  /** Three rows of 4 per bone, for the shader. */
  rows: Float32Array;
  /** How far the paw that missed its foothold most is from it, units. For the tests: it has to stay near 0. */
  miss: number;
}
export const createSkeleton = (): Skeleton => ({ turn: Array.from({ length: BONES }, () => IDENTITY), at: Array.from({ length: BONES }, (): V3 => [0, 0, 0]), rows: new Float32Array(BONES * 12), miss: 0 });

/** Where a point of the resting mouse is in this pose. */
export function carry(s: Skeleton, bone: number, p: V3, u: number): V3 {
  return add(s.at[bone], mul(apply(s.turn[bone], sub(p, PIVOT[bone])), u));
}

/** Washing: the paws go from behind the ears down over the face to the nose. */
const WASH_TOP: V3 = [7.5, -1.5, 8.8];
const WASH_NOSE: V3 = [15.5, -9.4, 3];
const AT_MOUTH: V3 = [18.2, -10.6, 3.6];
const AT_CHEST: V3 = [9.5, -13, 3.8];
/** What it holds, against the head: between its teeth, or lower, in its paws. */
const TEETH: V3 = [22.4, -7.4, 0];
const PAWS: V3 = [20.4, -10.8, 0];
export const morselOf = (r: Rig): V3 => add(PIVOT[BONE.head], mix3(TEETH, PAWS, r.v[CH.grip]));

export function solve(s: Skeleton, r: Rig): void {
  const { u, v, spine } = r;
  s.miss = 0;
  const set = (bone: number, turn: M3, at: V3) => {
    s.turn[bone] = turn;
    s.at[bone] = at;
  };
  const child = (bone: number, parent: number, turn: M3) => set(bone, times(s.turn[parent], turn), carry(s, parent, PIVOT[bone], u));
  set(BONE.pelvis, spine.hips, spine.pelvis);
  set(BONE.loin, spine.waist, spine.loin);
  set(BONE.chest, times(rotY(v[CH.yc]), rotZ(v[CH.cp])), spine.chest);
  const neckYaw = v[CH.yc] + (v[CH.yh] - v[CH.yc]) * 0.5;
  set(BONE.neck, times(rotY(neckYaw), rotZ(v[CH.np])), carry(s, BONE.chest, PIVOT[BONE.neck], u));
  set(BONE.head, times(rotY(v[CH.yh]), times(rotZ(v[CH.hp] + r.nod), rotX(v[CH.tilt]))), carry(s, BONE.neck, PIVOT[BONE.head], u));
  child(BONE.snout, BONE.head, rotZ(r.nose));
  for (const side of [0, 1] as const) {
    const m = side ? -1 : 1;
    const back = Math.min(1.1, Math.max(-0.15, v[CH.ears] + r.ear[side]));
    child(BONE.ear + side, BONE.head, times(rotY(-0.55 * back * m), times(rotZ(0.8 * back), rotX(0.35 * back * m))));
    child(BONE.whisk + side, BONE.snout, times(rotY(r.whisk * m), rotZ(0.12 * r.whisk)));
    hindLeg(side);
    frontLeg(side);
  }
  function stands(i: number, ball: V3, hip: V3, most: number): { ankle: V3; turn: M3 } {
    const f = r.feet[i];
    const flat = times(rotY(f.yaw), rotZ(f.lean));
    const off: V3 = mul(ball, -u);
    const lift = (tip: number) => {
      const turn = times(flat, rotZ(-tip));
      return { ankle: add(f.at, apply(turn, off)), turn };
    };
    let now = lift(f.tip);
    if (len(sub(now.ankle, hip)) > most) {
      let [lo, hi] = [f.tip, 1.45];
      for (let k = 0; k < 8; k++) {
        const mid = (lo + hi) / 2;
        now = lift(mid);
        if (len(sub(now.ankle, hip)) > most) lo = mid;
        else hi = mid;
      }
      now = lift(hi);
      if (!f.up) s.miss = Math.max(s.miss, (len(sub(now.ankle, hip)) - most) / u - 0.6);
    }
    return now;
  }
  function leg(rest: Limb, a: V3, c: V3, turn: M3, body: M3, pole: V3, first: number, side: number): void {
    const most = (rest.l1 + rest.l2) * u * 0.998;
    const d = sub(c, a);
    const end = len(d) > most ? add(a, mul(norm(d), most)) : c;
    const k = joint(a, end, rest.l1 * u, rest.l2 * u, apply(body, pole));
    const z = apply(body, SIDE);
    set(first + side, between(rest.f1, frame(sub(k, a), z)), a);
    set(first + 2 + side, between(rest.f2, frame(sub(end, k), z)), k);
    set(first + 4 + side, turn, end);
  }
  function hindLeg(side: 0 | 1): void {
    const rest = LEGS[side].hind;
    const hip = carry(s, BONE.pelvis, rest.a, u);
    const most = (rest.l1 + rest.l2) * u * 0.965;
    const { ankle, turn } = stands(side, HIND_BALL, hip, most);
    leg(rest, hip, ankle, turn, times(rotY(v[CH.yp]), rotZ(0.25)), [0.8, 0.35, side ? -0.4 : 0.4], BONE.thigh, side);
  }
  function frontLeg(side: 0 | 1): void {
    const rest = LEGS[side].front;
    const held = v[CH.left + side];
    let from = carry(s, BONE.chest, rest.a, u);
    const most = (rest.l1 + rest.l2) * u;
    let { ankle, turn } = stands(2 + side, FRONT_BALL, from, most * 0.97);
    if (held > 0.001) {
      const m = side ? -1 : 1;
      const k = held * held * (3 - 2 * held);
      const inHead = (p: V3) => add(s.at[BONE.head], mul(apply(s.turn[BONE.head], [p[0], p[1], p[2] * m]), u));
      const low = add(s.at[BONE.chest], mul(apply(s.turn[BONE.chest], [AT_CHEST[0], AT_CHEST[1], AT_CHEST[2] * m]), u));
      const w = v[CH.wash];
      // One paw is always a little behind the other.
      const down = 0.5 - 0.5 * Math.cos(r.scrub - side * 0.5);
      const fidget = r.fidget[side];
      const mouth = inHead([AT_MOUTH[0] + fidget * 1.3, AT_MOUTH[1] - fidget * 1.9, AT_MOUTH[2] + fidget * 0.8]);
      const wash = inHead(mix3(WASH_TOP, WASH_NOSE, down));
      let hand = mix3(low, mouth, v[CH.grip]);
      hand = mix3(hand, wash, w);
      ankle = mix3(ankle, hand, k);
      // Hanging before the chest they are limp.
      const low1 = (1 - v[CH.grip]) * (1 - w);
      const palm = times(times(rotY(v[CH.yh]), rotZ(v[CH.hp] * 0.6)), times(rotZ(0.55 - 0.9 * low1 + w * (0.1 + 1.15 * (1 - down))), rotX((-0.95 + 0.5 * low1) * m)));
      turn = blend(turn, palm, k);
    }
    // The shoulder blade slides after a far paw.
    const far = len(sub(ankle, from)) - most * 0.9;
    if (far > 0) from = add(from, mul(norm(sub(ankle, from)), Math.min(far, 3.2 * u)));
    leg(rest, from, ankle, turn, s.turn[BONE.chest], [-1, 0.1 + 0.3 * held, (side ? -1 : 1) * (0.35 + 0.5 * held)], BONE.upperArm, side);
  }
  let before = apply(spine.hips, SIDE);
  const tail = r.tail.at;
  for (let i = 0; i < TAIL_BONES; i++) {
    const way = sub(tail[i], tail[i + 1]);
    const x = norm(way);
    before = norm(sub(before, mul(x, dot(before, x))));
    set(BONE.tail + i, frame(way, before), tail[i]);
  }
  for (let b = 0; b < BONES; b++) {
    const m = s.turn[b];
    // The flanks go in and out with every breath; the young have large heads and ears.
    const wide = b === BONE.loin ? 1 + r.breath : b === BONE.chest ? 1 + r.breath * 0.5 : 1;
    const size = u * (b >= BONE.head && b < BONE.thigh ? r.headSize : b >= BONE.whisk && b < BONE.tail ? r.headSize : 1);
    const p = PIVOT[b];
    const o = sub(s.at[b], apply(m, [p[0] * size, p[1] * size * wide, p[2] * size * wide]));
    for (let k = 0; k < 3; k++) {
      s.rows[b * 12 + k * 4] = m[k] * size;
      s.rows[b * 12 + k * 4 + 1] = m[k + 3] * size * wide;
      s.rows[b * 12 + k * 4 + 2] = m[k + 6] * size * wide;
      s.rows[b * 12 + k * 4 + 3] = o[k];
    }
  }
}
/** Between two turns; good enough for a paw on its way to the mouth. */
function blend(a: M3, b: M3, k: number): M3 {
  if (k >= 0.999) return b;
  const x = norm([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]);
  const z: V3 = [a[6] + (b[6] - a[6]) * k, a[7] + (b[7] - a[7]) * k, a[8] + (b[8] - a[8]) * k];
  return frame(x, len(z) > 0.05 ? z : [a[6], a[7], a[8]]);
}
