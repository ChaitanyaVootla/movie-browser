/** The mouse: fur body, skin parts (ears, feet, tail, nose), eyes, whiskers, and the root of every hair. Pure; built once. */
import { createRng } from "../kit";
import { BONE, JOINT, mirrored, TAIL_BONES, TAIL_LINK } from "./bones";
import { fieldAt, sculpt, slope, weigh, type Lump } from "./sculpt";
import { add, cross, dot, mul, norm, sub, type V3 } from "./vec";

const BLEND = 4.2;
const pair = (l: Lump): Lump[] => [l, { ...l, at: mirrored(l.at, 1), bone: l.bone + 1 }];
const both = (l: Lump): Lump[] => [l, { ...l, at: mirrored(l.at, 1) }];
export const LUMPS: readonly Lump[] = [
  { at: [-22, 17, 0], r: [16, 14.8, 13.4], bone: BONE.pelvis },
  { at: [-7, 18.2, 0], r: [16, 13.8, 12.8], bone: BONE.loin },
  { at: [8, 16.8, 0], r: [13.5, 11.4, 10.4], bone: BONE.chest },
  { at: [17, 17.8, 0], r: [9.5, 9, 8.4], bone: BONE.neck },
  { at: [26.2, 18.8, 0], r: [10.4, 8.7, 8.6], bone: BONE.head },
  ...both({ at: [29.4, 15.9, 3.3], r: [6.4, 5, 4.6], bone: BONE.head }),
  { at: [35.4, 16.6, 0], r: [7.6, 4.7, 4.4], tilt: -0.17, bone: BONE.head },
  { at: [40.4, 15.1, 0], r: [4.3, 2.9, 2.8], tilt: -0.1, bone: BONE.snout },
  ...pair({ at: [-17, 12.4, 8.8], r: [10.6, 9.4, 5.4], tilt: 0.42, bone: BONE.thigh }),
  ...pair({ at: [-12.8, 6.7, 9.9], r: [7.2, 2.8, 2.6], tilt: 0.5, bone: BONE.shin }),
  ...pair({ at: [7.4, 10, 6.8], r: [5.2, 3.8, 3.1], tilt: 0.85, bone: BONE.upperArm }),
  ...pair({ at: [8, 4.8, 6.9], r: [4.9, 1.9, 1.85], tilt: -0.56, bone: BONE.foreArm }),
];
export const EYE: { at: V3; r: number } = { at: [32, 19.7, 5.5], r: 3.35 };

/** What a vertex is made of. */
export const KIND = { fur: 0, skin: 1, eye: 2, nose: 3, ear: 4, tail: 5 } as const;
export const SOLID_SIZES = [3, 3, 4] as const; // position, normal, (shade, kind, u, v)
export interface SolidMesh {
  data: Float32Array;
  skin: Uint8Array;
  index: Uint16Array;
}

class Builder {
  data: number[] = [];
  skin: number[] = [];
  index: number[] = [];
  get count(): number {
    return this.data.length / 10;
  }
  vertex(p: V3, n: V3, shade: number, kind: number, u: number, v: number, bones: readonly (readonly [number, number])[]): void {
    this.data.push(...p, ...n, shade, kind, u, v);
    const b = [0, 0, 0, 0];
    const w = [0, 0, 0, 0];
    bones.forEach(([bone, weight], i) => {
      b[i] = bone;
      w[i] = Math.round(weight * 255);
    });
    this.skin.push(...b, ...w);
  }
  /** A sheet of (rows + 1) x (cols + 1) vertices just added. */
  sheet(from: number, rows: number, cols: number): void {
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        const a = from + r * (cols + 1) + c;
        this.index.push(a, a + 1, a + cols + 2, a, a + cols + 2, a + cols + 1);
      }
  }
  egg(at: V3, r: V3, tilt: number, turn: number, bone: number, kind: number, shade = 1, rows = 7, cols = 10): void {
    const from = this.count;
    const [ct, st, cy, sy] = [Math.cos(tilt), Math.sin(tilt), Math.cos(turn), Math.sin(turn)];
    const place = (v: V3): V3 => {
      const [x, y] = [v[0] * ct - v[1] * st, v[0] * st + v[1] * ct];
      return [x * cy + v[2] * sy, y, v[2] * cy - x * sy];
    };
    for (let i = 0; i <= rows; i++)
      for (let j = 0; j <= cols; j++) {
        const [a, b] = [(i / rows) * Math.PI, (j / cols) * Math.PI * 2];
        const u: V3 = [Math.cos(a), Math.sin(a) * Math.cos(b), Math.sin(a) * Math.sin(b)];
        this.vertex(add(at, place([u[0] * r[0], u[1] * r[1], u[2] * r[2]])), norm(place([u[0] / r[0], u[1] / r[1], u[2] / r[2]])), shade, kind, i / rows, j / cols, [[bone, 1]]);
      }
    this.sheet(from, rows, cols);
  }
}

/** The thin round ear, a dish that opens forward and out. */
export interface EarAxes {
  up: V3;
  open: V3;
  wide: V3;
}
export function earAxes(side: 0 | 1): EarAxes {
  const m = side ? -1 : 1;
  const up = norm([-0.3, 0.86, 0.42 * m]);
  const raw: V3 = [0.72, 0.12, 0.68 * m];
  const open = norm(sub(raw, mul(up, dot(raw, up))));
  return { up, open, wide: cross(up, open) };
}
export function earPoint(side: 0 | 1, r: number, angle: number): V3 {
  const { up, open, wide } = earAxes(side);
  const s = Math.sin(angle);
  const low = Math.max(0, -s);
  const half = 7.6 * (1 - 0.52 * low ** 1.6);
  const dish = 2.9 * r * r - 1.4 + low * r * 1.6 + 0.5 * Math.sin(angle * 2) * r * r;
  return add(mirrored(JOINT.ear, side), add(add(mul(up, 7.4 + r * s * 8.2), mul(wide, r * Math.cos(angle) * half)), mul(open, dish)));
}
function ear(b: Builder, side: 0 | 1): void {
  const [rows, cols, from] = [8, 26, b.count];
  for (let i = 0; i <= rows; i++)
    for (let j = 0; j <= cols; j++) {
      const a = (j / cols) * Math.PI * 2;
      const p = earPoint(side, i / rows, a);
      const r = Math.max(0.06, i / rows);
      const n = norm(cross(sub(earPoint(side, r + 0.02, a), earPoint(side, r, a)), sub(earPoint(side, r, a + 0.02), earPoint(side, r, a))));
      const { open } = earAxes(side);
      b.vertex(p, dot(n, open) < 0 ? mul(n, -1) : n, 1, KIND.ear, r, a / (Math.PI * 2), [[BONE.ear + side, 1]]);
    }
  b.sheet(from, rows, cols);
}

function tail(b: Builder): void {
  const [rows, cols, from] = [TAIL_BONES * 5, 8, b.count];
  const long = TAIL_BONES * TAIL_LINK;
  for (let i = 0; i <= rows; i++) {
    const t = i / rows;
    const r = 0.4 + 1.3 * (1 - t) ** 0.9 + 1.1 * Math.max(0, 1 - t * 16) ** 2;
    const link = Math.min(TAIL_BONES - 1, t * TAIL_BONES);
    const k = Math.floor(link);
    const f = link - k;
    // Half a link either side of a joint both bones hold the skin.
    const other = f < 0.5 ? Math.max(0, k - 1) : Math.min(TAIL_BONES - 1, k + 1);
    const w = f < 0.5 ? 0.5 + f : 1.5 - f;
    for (let j = 0; j <= cols; j++) {
      const a = (j / cols) * Math.PI * 2;
      const n: V3 = [0, Math.cos(a), Math.sin(a)];
      b.vertex([JOINT.tail[0] - t * long, JOINT.tail[1] + n[1] * r, n[2] * r], n, 1, KIND.tail, t, j / cols, other === k ? [[BONE.tail + k, 1]] : [[BONE.tail + k, w], [BONE.tail + other, 1 - w]]);
    }
  }
  b.sheet(from, rows, cols);
}

function feet(b: Builder, side: 0 | 1): void {
  const m = side ? -1 : 1;
  const at = (x: number, y: number, z: number): V3 => [x, y, z * m];
  const foot = BONE.foot + side;
  b.egg(at(-17, 2.6, 9.3), [4.2, 1.9, 1.7], -0.35, 0, foot, KIND.skin, 0.9);
  b.egg(at(-10.5, 1.5, 9.6), [6.6, 1.35, 2], -0.06, -0.06 * m, foot, KIND.skin);
  for (let i = 0; i < 5; i++) {
    const spread = (i - 2) * 0.2;
    const l = i === 0 || i === 4 ? 2.3 : 3.4;
    const base = at(-6.2 + (i === 0 || i === 4 ? -1.8 : 0), 1.1, 9.8 + (i - 2) * 1.05);
    b.egg([base[0] + l * Math.cos(spread), 0.95, base[2] + l * Math.sin(spread) * m], [l, 0.75, 0.66], -0.06, -spread * m, foot, KIND.skin, 1, 5, 7);
  }
  const paw = BONE.paw + side;
  b.egg(at(13.4, 2.5, 6.6), [2.3, 1.35, 1.3], -0.5, 0, paw, KIND.skin, 0.95, 6, 8);
  b.egg(at(15.6, 1.35, 6.6), [2.3, 1.05, 1.7], -0.1, 0, paw, KIND.skin, 1, 6, 8);
  for (let i = 0; i < 4; i++) {
    const spread = (i - 1.5) * 0.3;
    b.egg([17.2 + 2 * Math.cos(spread), 0.85, (6.6 + (i - 1.5) * 0.95) * m + 2 * Math.sin(spread) * m], [2.3, 0.62, 0.55], -0.1, -spread * m, paw, KIND.skin, 1, 5, 7);
  }
}

export interface MouseParts {
  solid: SolidMesh;
  hair: { data: Float32Array; skin: Uint8Array; count: number };
  whisker: { data: Float32Array; skin: Uint8Array; count: number };
}
/** Root 3, normal 3, lie 3, (length, width, tone, seed). */
export const HAIR_SIZES = [3, 3, 3, 4] as const;
const HAIR_FLOATS = 13;

const ease = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** Length of the coat here: velvet on the face and feet, longest on the rump. */
function coat(p: V3, n: V3): number {
  const [x, y, z] = p;
  if (y < 5.5 && Math.abs(z) > 5.5) return 1.5 + 0.35 * y * 0.5;
  const face = 0.95 + 1.2 * (1 - ease(30, 42, x));
  const body = 2.6 + 1.3 * (1 - ease(-20, 20, x));
  const l = x > 20 ? face + (body - face) * (1 - ease(20, 31, x)) : body;
  return l * (n[1] < -0.3 && x < 20 ? 0.82 : 1);
}
/** The way the coat lies: back from the nose, down the sides. */
function lie(p: V3, n: V3): V3 {
  const side = Math.sign(p[2]) || 1;
  const down = p[0] > 26 ? 0.12 : 0.42;
  const flow: V3 = [-1, -down * Math.min(1, Math.abs(n[2]) * 1.4), 0.08 * side];
  return norm(sub(flow, mul(n, dot(flow, n))));
}

/** Built a little at a time (see `sculpt`); the last step returns him. */
export function* buildMouse(hairs: number, seed = 497): Generator<void, MouseParts, void> {
  const rng = createRng(seed);
  const shape = yield* sculpt(LUMPS, BLEND, [-48, -1, -18], [49, 34, 18], 1.5);
  const b = new Builder();
  for (let v = 0; v < shape.count; v++) {
    const d = shape.data;
    b.data.push(d[v * 8], d[v * 8 + 1], d[v * 8 + 2], d[v * 8 + 3], d[v * 8 + 4], d[v * 8 + 5], d[v * 8 + 6], KIND.fur, 0, 0);
    for (let i = 0; i < 8; i++) b.skin.push(shape.skin[v * 8 + i]);
  }
  for (const i of shape.index) b.index.push(i);
  for (const s of [0, 1] as const) {
    ear(b, s);
    feet(b, s);
    b.egg(mirrored(EYE.at, s), [EYE.r, EYE.r * 0.94, EYE.r * 0.92], 0, 0, BONE.head, KIND.eye, 1, 12, 16);
  }
  tail(b);
  b.egg([44.4, 15.3, 0], [1.35, 1.15, 1.5], 0, 0, BONE.snout, KIND.nose, 1, 8, 12);

  // Hair roots, spread evenly over the skin by area.
  const area: number[] = [];
  let total = 0;
  const P = (i: number): V3 => [shape.data[i * 8], shape.data[i * 8 + 1], shape.data[i * 8 + 2]];
  for (let t = 0; t < shape.index.length; t += 3) {
    const [p, q, r] = [P(shape.index[t]), P(shape.index[t + 1]), P(shape.index[t + 2])];
    const c = cross(sub(q, p), sub(r, p));
    // The face is close to the eye and its coat is short: more, finer hairs there.
    total += Math.hypot(...c) * (p[0] > 24 ? 2.1 : 1);
    area.push(total);
  }
  const data: number[] = [];
  const skin: number[] = [];
  const weights = new Uint8Array(8);
  const push = (p: V3, n: V3, l: V3, long: number, wide: number, tone: number, bones: ArrayLike<number>) => {
    data.push(...p, ...n, ...l, long, wide, tone, rng());
    for (let i = 0; i < 8; i++) skin.push(bones[i]);
  };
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
    if (eyeGap < EYE.r * 1.12 || at[0] > 43.8) continue;
    weigh(LUMPS, at, weights, 0);
    const [x, y, z] = at;
    // White below, up to a line along the side; above it the flank is yellow, the back brown, darkest along the spine.
    const under = x > 24 ? ease(16.4, 13.2, y) : ease(13.5, 8.5, y + 3.2 * n[1]);
    const side = x > 24 ? 0.34 * ease(25, 17, y) + 0.1 : 0.46 * ease(24, 12.5, y);
    const pale = Math.max(side, under);
    const stripe = ease(6.5, 1, Math.abs(z)) * ease(0.6, 0.95, n[1]) * 0.35;
    const wild = 0.5 + 0.5 * Math.sin(x * 0.9 + z * 1.7) * Math.sin(y * 1.1 + z * 0.8);
    const tuft: V3 = [Math.sin(x * 1.3 + z * 2.1) * 0.08, Math.cos(x * 1.9 + y * 0.7) * 0.08, Math.sin(y * 1.7 - x) * 0.11];
    const l = norm(add(add(lie(at, n), tuft), [(rng() - 0.5) * 0.17, (rng() - 0.5) * 0.17, (rng() - 0.5) * 0.17]));
    push(at, n, l, coat(at, n) * (0.7 + 0.6 * rng()) * (eyeGap < 4.6 ? 0.55 : 1), (x > 26 ? 0.38 : 0.5) * (0.8 + 0.5 * rng()), Math.min(1, Math.max(0, pale)) - stripe + 0.08 * (wild - 0.5), weights);
  }
  // A short rim of down round the ears, longer at their foot.
  for (const s of [0, 1] as const) {
    const bones = [BONE.ear + s, 0, 0, 0, 255, 0, 0, 0];
    const { open } = earAxes(s);
    for (let i = 0; i < hairs * 0.05; i++) {
      const a = rng() * Math.PI * 2;
      const foot = Math.max(0, -Math.sin(a));
      const r = 0.96 + rng() * 0.05 - foot * rng() * 0.3;
      const p = earPoint(s, r, a);
      const out = norm(sub(earPoint(s, r + 0.05, a), p));
      push(p, norm(add(out, mul(open, 0.6))), norm(add(out, [(rng() - 0.5) * 0.9, (rng() - 0.5) * 0.9, (rng() - 0.5) * 0.9])), 0.5 + rng() * 0.6 + foot * 1.8, 0.24, 0.6 - foot * 0.4, bones);
    }
  }
  const count = data.length / HAIR_FLOATS;
  yield;
  // In no order: any share of them is still a whole coat (the young ones wear fewer).
  const order = Array.from({ length: count }, (_, i) => i);
  for (let i = count - 1; i > 0; i--) {
    const k = Math.floor(rng() * (i + 1));
    [order[i], order[k]] = [order[k], order[i]];
  }
  const coatData = new Float32Array(data.length);
  const coatSkin = new Uint8Array(skin.length);
  order.forEach((k, i) => {
    for (let c = 0; c < HAIR_FLOATS; c++) coatData[i * HAIR_FLOATS + c] = data[k * HAIR_FLOATS + c];
    for (let c = 0; c < 8; c++) coatSkin[i * 8 + c] = skin[k * 8 + c];
  });
  const whiskers = buildWhiskers(rng);
  return {
    solid: { data: Float32Array.from(b.data), skin: Uint8Array.from(b.skin), index: Uint16Array.from(b.index) },
    hair: { data: coatData, skin: coatSkin, count },
    whisker: whiskers,
  };
}

/** Same layout as a hair: root, bend, way, (length, width, tone, seed). */
function buildWhiskers(rng: () => number): MouseParts["whisker"] {
  const data: number[] = [];
  const skin: number[] = [];
  for (const s of [0, 1] as const) {
    const m = s ? -1 : 1;
    for (let row = 0; row < 3; row++)
      for (let i = 0; i < 4; i++) {
        const root: V3 = [42.4 - i * 1.1, 15.4 - row * 0.75, (1.9 + i * 0.32) * m];
        const way = norm([0.62 - i * 0.34 + (rng() - 0.5) * 0.14, 0.42 - row * 0.4 + (rng() - 0.5) * 0.16, (0.72 + i * 0.1) * m]);
        data.push(...root, ...norm([-0.35, -0.12, 0.1 * m]), ...way, 13 + i * 4.6 + rng() * 4, 0.3, 1, rng());
        skin.push(BONE.snout, 0, 0, 0, 255, 0, 0, 0);
      }
    for (let i = 0; i < 2; i++) {
      data.push(34.5 - i, 21.6, 3.2 * m, ...norm([-0.3, 0.5, 0]), ...norm([0.1 - i * 0.3, 0.8, 0.5 * m]), 7 + rng() * 3, 0.26, 1, rng());
      skin.push(BONE.head, 0, 0, 0, 255, 0, 0, 0);
    }
  }
  return { data: Float32Array.from(data), skin: Uint8Array.from(skin), count: data.length / HAIR_FLOATS };
}
