/** The Niffler himself: a plump body under long fur, a flat bill, big hands with claws, and the root of every hair. Pure; built once. */
import { createRng } from "../kit";
import { BONE, FINGER, fingerAcross, fingerBone, FINGERS, JOINT, KNUCKLE, mirrored, TAIL_BONES, TAIL_LINK } from "./niffler-bones";
import { fieldAt, sculpt, slope, weigh, type Lump } from "./sculpt";
import { add, cross, dot, mul, norm, sub, type V3 } from "./vec";

const BLEND = 5;
const pair = (l: Lump): Lump[] => [l, { ...l, at: mirrored(l.at, 1), bone: l.bone + 1 }];
const both = (l: Lump): Lump[] => [l, { ...l, at: mirrored(l.at, 1) }];
export const LUMPS: readonly Lump[] = [
  { at: [-23, 17, 0], r: [16.5, 14.6, 14.2], bone: BONE.pelvis },
  { at: [-6, 18, 0], r: [16.5, 14, 13.2], bone: BONE.loin },
  { at: [10, 17, 0], r: [13.5, 11.8, 11], bone: BONE.chest },
  { at: [21, 18, 0], r: [9.5, 9.4, 8.8], bone: BONE.neck },
  { at: [30.5, 20.2, 0], r: [10.8, 9.2, 9.4], bone: BONE.head },
  ...both({ at: [34, 17.4, 3.4], r: [6.4, 5.2, 4.6], bone: BONE.head }),
  { at: [39.5, 17.9, 0], r: [5.4, 4, 5], bone: BONE.head },
  { at: [-39, 13.6, 0], r: [8, 4.2, 5.2], tilt: 0.12, bone: BONE.tail },
  { at: [-48, 12.8, 0], r: [8, 3, 4.6], bone: BONE.tail + 1 },
  { at: [-56, 12.6, 0], r: [6.4, 2.2, 3.6], bone: BONE.tail + 2 },
  ...pair({ at: [-16, 12, 9.4], r: [9.4, 8.4, 5.6], tilt: 0.45, bone: BONE.thigh }),
  ...pair({ at: [-14, 6, 11.3], r: [7, 3.2, 3.1], tilt: 0.5, bone: BONE.shin }),
  ...pair({ at: [8.6, 10.6, 9.2], r: [7, 4.6, 4], tilt: 0.72, bone: BONE.upperArm }),
  ...pair({ at: [9.4, 5.4, 10.4], r: [6.4, 2.9, 2.9], tilt: -0.34, bone: BONE.foreArm }),
];
export const EYE: { at: V3; r: number } = { at: [35, 23, 6.1], r: 2.5 };

/** What a vertex is made of. */
export const FLESH = { fur: 0, skin: 1, eye: 2, bill: 3, claw: 4 } as const;
export const SOLID_SIZES = [3, 3, 4] as const; // position, normal, (shade, kind, u, v)
export interface SolidMesh {
  data: Float32Array;
  skin: Uint8Array;
  index: Uint16Array;
}
type Hold = readonly (readonly [number, number])[];

class Builder {
  data: number[] = [];
  skin: number[] = [];
  index: number[] = [];
  get count(): number {
    return this.data.length / 10;
  }
  vertex(p: V3, n: V3, shade: number, kind: number, u: number, v: number, bones: Hold): void {
    this.data.push(...p, ...n, shade, kind, u, v);
    const b = [0, 0, 0, 0];
    const w = [0, 0, 0, 0];
    bones.forEach(([bone, weight], i) => {
      b[i] = bone;
      w[i] = Math.round(weight * 255);
    });
    this.skin.push(...b, ...w);
  }
  /** A sheet of (rows + 1) x (cols + 1) points; the normals come from its own shape. */
  surface(rows: number, cols: number, kind: number, at: (u: number, v: number) => V3, hold: (u: number) => Hold, shade = 1): void {
    const from = this.count;
    const e = 0.004;
    for (let r = 0; r <= rows; r++)
      for (let c = 0; c <= cols; c++) {
        const [u, v] = [r / rows, c / cols];
        const a = Math.min(0.985, Math.max(0.015, u));
        const n = norm(cross(sub(at(a, v + e), at(a, v - e)), sub(at(a + e, v), at(a - e, v))));
        this.vertex(at(u, v), n, shade, kind, u, v, hold(u));
      }
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        const a = from + r * (cols + 1) + c;
        this.index.push(a, a + 1, a + cols + 2, a, a + cols + 2, a + cols + 1);
      }
  }
  egg(at: V3, r: V3, tilt: number, turn: number, bone: number, kind: number, rows = 7, cols = 10): void {
    const [ct, st, cy, sy] = [Math.cos(tilt), Math.sin(tilt), Math.cos(turn), Math.sin(turn)];
    this.surface(rows, cols, kind, (u, v) => {
      const [a, b] = [u * Math.PI, v * Math.PI * 2];
      const p: V3 = [-Math.cos(a) * r[0], Math.sin(a) * Math.cos(b) * r[1], Math.sin(a) * Math.sin(b) * r[2]];
      const [x, y] = [p[0] * ct - p[1] * st, p[0] * st + p[1] * ct];
      return add(at, [x * cy + p[2] * sy, y, p[2] * cy - x * sy]);
    }, () => [[bone, 1]]);
  }
}

const ease = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** Half the bill's width at a share of its length: narrow in the middle, a spoon at the end. */
export const billWidth = (t: number): number => (4.5 + 1.5 * (1 - ease(0, 0.3, t)) + 1.7 * ease(0.35, 0.8, t)) * Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.8) / 0.2) ** 2.4));
export const BILL = { from: 38, long: 25 } as const;

function bill(b: Builder): void {
  const mid = (t: number): number => 18.6 - 3.2 * ease(0, 0.75, t) + 1.1 * ease(0.7, 1, t);
  b.surface(22, 20, FLESH.bill, (t, v) => {
    const a = v * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const high = (4.2 - 2.7 * ease(0, 0.6, t)) * Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.86) / 0.14) ** 2));
    // A blunt edge, a low ridge along the top, flat below.
    const w = billWidth(t);
    const y = c > 0 ? high * c ** 0.8 + 0.5 * Math.exp(-((s * 3.4) ** 2)) * (1 - t) : 0.75 * c * Math.min(1, high);
    return [BILL.from + t * BILL.long, mid(t) + y, w * Math.sign(s) * Math.abs(s) ** 0.72];
  }, () => [[BONE.bill, 1]]);
  b.surface(16, 14, FLESH.bill, (t, v) => {
    const a = v * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const w = billWidth(t) * 0.86;
    const thin = Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.8) / 0.2) ** 2));
    return [BILL.from + 1 + t * (BILL.long - 4), mid(t) - 1.5 + (c > 0 ? 0.35 : 1.3) * c * thin, w * s];
  }, () => [[BONE.jaw, 1]], 0.8);
}

function hand(b: Builder, side: 0 | 1): void {
  const m = side ? -1 : 1;
  const [x, y, z] = JOINT.wrist;
  const paw = BONE.paw + side;
  b.egg([x + 0.6, y, z * m], [3.6, 2.5, 3], 0, 0, paw, FLESH.skin);
  b.egg([x + 4.6, y - 0.4, z * m], [4.6, 2, 5], 0, 0, paw, FLESH.skin, 8, 12);
  for (let f = 0; f < FINGERS; f++) {
    const at: V3 = [x + KNUCKLE, y - 0.5, (z + fingerAcross(f)) * m];
    const [knuckle, claw] = [fingerBone(side, f, 0), fingerBone(side, f, 1)];
    b.egg([at[0] + 1.9, at[1], at[2]], [3.7, 1.42, 1.34], 0, 0, knuckle, FLESH.skin, 7, 8);
    b.egg([at[0] + FINGER, at[1] - 0.05, at[2]], [1.9, 1.3, 1.25], 0, 0, claw, FLESH.skin, 6, 8);
    talon(b, [at[0] + FINGER + 0.6, at[1] + 0.15, at[2]], 9.4 - Math.abs(f - 1.4) * 0.9, 1.12, claw);
  }
  // The thumb rides with the hand.
  b.egg([x + 3.4, y - 0.9, (z - 5.4) * m], [2.8, 1.3, 1.3], -0.1, 0.7 * m, paw, FLESH.skin, 6, 8);
  talon(b, [x + 5.2, y - 1, (z - 6.8) * m], 5.4, 0.85, paw);
}
/** A claw: horn, bent down, with a point. */
function talon(b: Builder, at: V3, long: number, thick: number, bone: number): void {
  b.surface(8, 7, FLESH.claw, (t, v) => {
    const a = v * Math.PI * 2;
    const r = thick * (1 - t) ** 0.62;
    const bend = t * 0.95;
    const p: V3 = [long * (Math.sin(bend) / 0.95), 0.25 * long * 0.3 - long * 0.42 * t * t - 0.07 * long, 0];
    return add(at, [p[0] - Math.sin(bend) * r * Math.cos(a) * -0.6, p[1] + Math.cos(bend) * r * Math.cos(a), r * 0.82 * Math.sin(a)]);
  }, () => [[bone, 1]]);
}
function hindFoot(b: Builder, side: 0 | 1): void {
  const m = side ? -1 : 1;
  const [x, , z] = JOINT.ankle;
  const foot = BONE.foot + side;
  b.egg([x + 1.5, 2.4, z * m], [4.2, 2.3, 2.7], -0.2, 0, foot, FLESH.skin);
  b.egg([x + 8, 1.4, (z + 0.3) * m], [7.6, 1.3, 4.6], -0.04, -0.1 * m, foot, FLESH.skin, 8, 12);
  for (let i = 0; i < 3; i++) {
    const dz = (i - 1) * 3.1;
    b.egg([x + 13.5 - Math.abs(i - 1) * 1.6, 1.25, (z + 0.5 + dz) * m], [3.6, 1.1, 1.3], -0.06, -(i - 1) * 0.2 * m, foot, FLESH.skin, 6, 8);
    talon(b, [x + 16 - Math.abs(i - 1) * 1.6, 1.4, (z + 0.6 + dz * 1.15) * m], 4.4, 0.8, foot);
  }
}

export interface NifflerParts {
  solid: SolidMesh;
  hair: { data: Float32Array; skin: Uint8Array; count: number };
}
/** Root 3, normal 3, lie 3, (length, width, tone, seed). */
export const HAIR_SIZES = [3, 3, 3, 4] as const;

/** Length of the coat here: velvet on the brow, long and loose on the back and the rump. */
function coat(p: V3, n: V3): number {
  const [x, y, z] = p;
  if (y < 7 && Math.abs(z) > 7.5) return 1.7 + 0.14 * y;
  const face = 1.5 + 1.7 * (1 - ease(30, 40, x));
  const body = 4.4 + 2.2 * (1 - ease(-26, 16, x));
  const l = x > 16 ? face + (body - face) * (1 - ease(16, 32, x)) : body;
  return l * (n[1] < -0.3 && x < 20 ? 0.8 : 1) * (x < -40 ? 0.8 : 1);
}
/** The way the coat lies: back from the bill, down the sides. */
function lie(p: V3, n: V3): V3 {
  const side = Math.sign(p[2]) || 1;
  const down = p[0] > 28 ? 0.1 : 0.5;
  const flow: V3 = [-1, -down * Math.min(1, Math.abs(n[2]) * 1.4), 0.1 * side];
  return norm(sub(flow, mul(n, dot(flow, n))));
}

/** Built a little at a time (see `sculpt`); the last step returns him. */
export function* buildNiffler(hairs: number, seed = 1926): Generator<void, NifflerParts, void> {
  const rng = createRng(seed);
  const shape = yield* sculpt(LUMPS, BLEND, [-66, -1, -22], [48, 36, 22], 1.7);
  const b = new Builder();
  for (let v = 0; v < shape.count; v++) {
    const d = shape.data;
    b.data.push(d[v * 8], d[v * 8 + 1], d[v * 8 + 2], d[v * 8 + 3], d[v * 8 + 4], d[v * 8 + 5], d[v * 8 + 6], FLESH.fur, 0, 0);
    for (let i = 0; i < 8; i++) b.skin.push(shape.skin[v * 8 + i]);
  }
  for (const i of shape.index) b.index.push(i);
  bill(b);
  for (const s of [0, 1] as const) {
    hand(b, s);
    hindFoot(b, s);
    b.egg(mirrored(EYE.at, s), [EYE.r, EYE.r, EYE.r * 0.92], 0, 0, BONE.head, FLESH.eye, 10, 14);
  }
  yield;

  // Hair roots, spread evenly over the skin by area; more and finer ones on the face.
  const area: number[] = [];
  let total = 0;
  const P = (i: number): V3 => [shape.data[i * 8], shape.data[i * 8 + 1], shape.data[i * 8 + 2]];
  for (let t = 0; t < shape.index.length; t += 3) {
    const [p, q, r] = [P(shape.index[t]), P(shape.index[t + 1]), P(shape.index[t + 2])];
    total += Math.hypot(...cross(sub(q, p), sub(r, p))) * (p[0] > 24 ? 2 : 1);
    area.push(total);
  }
  const data: number[] = [];
  const skin: number[] = [];
  const weights = new Uint8Array(8);
  let tri = 0;
  for (let i = 0; i < hairs; i++) {
    if (i % 300 === 0) yield;
    const want = ((i + rng()) / hairs) * total;
    while (area[tri] < want) tri++;
    const [p, q, r] = [0, 1, 2].map((k) => P(shape.index[tri * 3 + k]));
    let [u, v] = [rng(), rng()];
    if (u + v > 1) [u, v] = [1 - u, 1 - v];
    let at = add(p, add(mul(sub(q, p), u), mul(sub(r, p), v)));
    const n = slope(LUMPS, BLEND, at);
    at = sub(at, mul(n, fieldAt(LUMPS, BLEND, ...at)));
    const eyeGap = Math.hypot(at[0] - EYE.at[0], at[1] - EYE.at[1], Math.abs(at[2]) - EYE.at[2]);
    if (eyeGap < EYE.r * 1.15 || at[0] > 43) continue;
    weigh(LUMPS, at, weights, 0);
    const [x, y, z] = at;
    // The belly is a shade paler; loose tufts break the outline.
    const pale = ease(0.1, -0.6, n[1]) * ease(15, 9, y);
    const tuft: V3 = [Math.sin(x * 0.7 + z * 1.1) * 0.14, Math.cos(x * 1.1 + y * 0.5) * 0.14, Math.sin(y * 0.9 - x * 0.6) * 0.18];
    const l = norm(add(add(lie(at, n), x > 26 ? mul(tuft, 0.4) : tuft), [(rng() - 0.5) * 0.24, (rng() - 0.5) * 0.24, (rng() - 0.5) * 0.24]));
    const long = coat(at, n) * (0.65 + 0.7 * rng()) * (eyeGap < 4.4 ? 0.5 : 1);
    data.push(...at, ...n, ...l, long, (x > 26 ? 0.46 : 0.66) * (0.8 + 0.5 * rng()), pale + 0.1 * Math.sin(x * 0.55 + z * 0.9) * Math.sin(y * 0.8 + z * 0.5), rng());
    for (let k = 0; k < 8; k++) skin.push(weights[k]);
  }
  return {
    solid: { data: Float32Array.from(b.data), skin: Uint8Array.from(b.skin), index: Uint16Array.from(b.index) },
    hair: { data: Float32Array.from(data), skin: Uint8Array.from(skin), count: data.length / 13 },
  };
}
export const TAIL_REACH = TAIL_BONES * TAIL_LINK;
