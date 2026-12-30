/**
 * A pose turned into geometry for the GPU: the rings of the trunk, neck and head
 * (the shader hangs the small feathers on them), the legs as short capsules, the
 * two halves of the bill, and every long feather (`wing.ts`). Pure.
 */
import type { Pose } from "./pose";
import { add, at, basis, cross, dot, len, mix3, norm, scale, sub, type Basis, type V3 } from "./vec";
import { QUILLS, writeQuills } from "./wing";

export const RINGS = 13;
/** Floats of one capsule: two ends with radii, and how much of the horn colour it takes. */
export const BONE_FLOATS = 9;
export const BONES = 2 * (2 + 4 * 3);
export const QUILL_FLOATS = 16;

export interface Rig {
  /** Per ring: centre + upper height, up + lower height, right + half width. */
  rings: Float32Array;
  bones: Float32Array;
  quills: Float32Array;
  /** The head's and the lower bill's frame (column-major 4x4). */
  head: Float32Array;
  jaw: Float32Array;
}

export const createRig = (): Rig => ({
  rings: new Float32Array(RINGS * 12),
  bones: new Float32Array(BONES * BONE_FLOATS),
  quills: new Float32Array(QUILLS * QUILL_FLOATS),
  head: new Float32Array(16),
  jaw: new Float32Array(16),
});

/** The trunk from the tail's root to the breast: along the back, over it, height above / below, half width. */
const TRUNK: readonly (readonly [number, number, number, number, number])[] = [
  [-0.4, 0.02, 0.03, 0.035, 0.05],
  [-0.31, 0.012, 0.066, 0.08, 0.084],
  [-0.18, 0, 0.108, 0.14, 0.13],
  [-0.04, -0.006, 0.142, 0.178, 0.165],
  [0.09, 0, 0.152, 0.188, 0.18],
  [0.19, 0.02, 0.142, 0.172, 0.166],
];
/** Neck and head: height above / below, half width. */
const NECK = [[0.146, 0.17, 0.158], [0.134, 0.156, 0.136], [0.117, 0.134, 0.114]] as const;
const HEAD = [[-0.055, 0.004, 0.102, 0.108, 0.098], [0.012, 0.004, 0.1, 0.095, 0.092], [0.08, -0.002, 0.079, 0.07, 0.066], [0.124, -0.004, 0.046, 0.044, 0.04]] as const;

const HIP: V3 = [-0.045, -0.11, 0.075];
const SHIN = 0.195;
const TARSUS = 0.18;

function ring(out: Float32Array, i: number, c: V3, u: V3, r: V3, top: number, low: number, wide: number): void {
  out.set([c[0], c[1], c[2], top, u[0], u[1], u[2], low, r[0], r[1], r[2], wide], i * 12);
}

const frameMatrix = (out: Float32Array, b: Basis, o: V3): void => out.set([...b.f, 0, ...b.u, 0, ...b.r, 0, ...o, 1]);

/** Where the ankle goes: two bones from hip to foot, the joint bending to the bird's back. */
function ankle(hip: V3, foot: V3, back: V3): V3 {
  const d = sub(foot, hip);
  const reach = Math.min(len(d), (SHIN + TARSUS) * 0.998);
  const along = norm(d);
  const a = (SHIN * SHIN - TARSUS * TARSUS + reach * reach) / (2 * reach);
  const h = Math.sqrt(Math.max(0, SHIN * SHIN - a * a));
  const side = norm(add(back, along, -dot(back, along)));
  return add(add(hip, along, a), side, h);
}

const TOES = [[-0.42, 0.105], [0, 0.135], [0.42, 0.108], [Math.PI, 0.09]] as const;

function leg(out: Float32Array, n: number, p: Pose, hip: V3, foot: V3, back: V3): number {
  let i = n;
  const put = (a: V3, ra: number, b: V3, rb: number, horn: number) => out.set([a[0], a[1], a[2], ra, b[0], b[1], b[2], rb, horn], i++ * BONE_FLOATS);
  const joint = ankle(hip, foot, back);
  const heel = add(foot, [0, 1, 0], 0.014);
  put(hip, 0.034, joint, 0.015, 0);
  put(joint, 0.0175, heel, 0.0135, 0.55);
  for (const [turn, length] of TOES) {
    const hind = turn > 3;
    const f = basis(p.toes + turn, hind ? -p.claw : p.claw, 0);
    // Knuckle up, then over the edge.
    const bent = (dip: number): V3 => add(scale(f.f, Math.cos(dip)), f.u, -Math.sin(dip));
    const k1 = add(heel, bent(-0.05 - 0.1 * p.grip), length * 0.46);
    const k2 = add(k1, bent(0.12 + p.grip * 0.75), length * 0.42);
    put(heel, 0.0125, k1, 0.0115, 0.6);
    put(k1, 0.0118, k2, 0.0088, 0.6);
    put(k2, 0.0086, add(k2, bent(0.5 + p.grip * 1.05), length * 0.36), 0.0012, 1);
  }
  return i;
}

/** Fills `rig` for one pose. The bird stands in its own space: feet near the origin, y up, one unit tall. */
export function buildRig(p: Pose, rig: Rig): Rig {
  const body = basis(p.yaw, p.pitch, p.roll);
  const o: V3 = [p.x, p.y, p.z];
  const head = basis(p.hyaw, p.hpitch, p.hroll);
  const ho: V3 = [p.hx, p.hy, p.hz];
  const puff = 1 + p.ruffle * 0.16;

  TRUNK.forEach(([x, y, top, low, wide], i) => ring(rig.rings, i, at(body, o, x, y, 0), body.u, body.r, top * puff, low * (puff + p.ruffle * 0.05), wide * puff));
  // The neck: a curve from the breast to the back of the head, turning with it.
  const p0 = at(body, o, TRUNK[5][0], TRUNK[5][1], 0);
  const p3 = at(head, ho, HEAD[0][0], HEAD[0][1], 0);
  const pull = Math.max(0.05, len(sub(p3, p0)) * 0.42);
  const p1 = add(p0, body.f, pull);
  const p2 = add(p3, head.f, -pull * 0.75);
  NECK.forEach(([top, low, wide], i) => {
    const t = (i + 1) / 4;
    const s = 1 - t;
    const c = add(add(add(scale(p0, s * s * s), p1, 3 * s * s * t), p2, 3 * s * t * t), p3, t * t * t);
    const along = norm(add(add(scale(sub(p1, p0), s * s), sub(p2, p1), 2 * s * t), sub(p3, p2), t * t));
    const e = t * t * (3 - 2 * t);
    const r = norm(add(mix3(body.r, head.r, e), along, -dot(mix3(body.r, head.r, e), along)));
    const throat = 1 + p.hackle * [0.22, 0.42, 0.3][i];
    ring(rig.rings, 6 + i, c, cross(r, along), r, top * puff, low * puff * throat, wide * puff * (1 + p.hackle * 0.12));
  });
  HEAD.forEach(([x, y, top, low, wide], i) => ring(rig.rings, 9 + i, at(head, ho, x, y, 0), head.u, head.r, top * (1 + p.ruffle * 0.1 * (i < 2 ? 1 : 0)), low * (1 + p.hackle * (i < 1 ? 0.12 : 0)), wide));

  frameMatrix(rig.head, head, ho);
  // The lower bill turns about the corner of the mouth.
  const hinge = at(head, ho, 0.07, -0.012, 0);
  const a = p.gape * 0.42;
  const jf = add(scale(head.f, Math.cos(a)), head.u, -Math.sin(a));
  frameMatrix(rig.jaw, { f: jf, u: cross(head.r, jf), r: head.r }, hinge);

  const back = add(scale(body.f, -1), [0, 1, 0], 0.15);
  const hips = [-1, 1].map((side) => at(body, o, HIP[0], HIP[1], HIP[2] * side));
  // A leg never gets longer: past its reach the foot lets go.
  const feet = hips.map((hip, i): V3 => {
    const d = sub(i ? [p.rx, p.ry, p.rz] : [p.lx, p.ly, p.lz], hip);
    return add(hip, d, Math.min(1, ((SHIN + TARSUS) * 0.995) / (len(d) || 1)));
  });
  const n = leg(rig.bones, 0, p, hips[0], feet[0], back);
  leg(rig.bones, n, p, hips[1], feet[1], back);

  writeQuills(rig.quills, p, body, o, head, ho, hips.map((h, i) => ankle(h, feet[i], back)));
  return rig;
}
