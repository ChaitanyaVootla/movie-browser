/**
 * The spider's body as meshes and hairs, each fixed to one bone (an insect-like skeleton is on the outside: nothing
 * bends but the joints). Body lengths, bone space. The coat's markings are ours: a pale stripe down the front body,
 * dark flanks, a lance and four pairs of ochre spots on the hind body, ringed legs. Pure.
 */
import { clamp, createRng, lerp, smoothstep } from "../kit";
import { BONE, LEG, LEG_COUNT, legBone, PALP_LENGTHS, palpBone, sideOf } from "./anatomy";
import { cross, norm, sub, type V3 } from "./vec";

/** position 3, normal 3, colour 3, kind, bone. */
export const SOLID_SIZES = [3, 3, 3, 2] as const;
/** root 3, normal 3, direction 3, [length, width, stiffness, chance], [tip colour, root shade], bone. */
export const HAIR_SIZES = [3, 3, 3, 4, 4, 1] as const;
export const SOLID_STRIDE = 11;
export const HAIR_STRIDE = 18;
const KIND = { skin: 0, eye: 1, horn: 2 } as const;

export interface Sculpture {
  solid: Float32Array;
  index: Uint16Array;
  hair: Float32Array;
  hairs: number;
}
type Surface = (t: number, a: number) => V3;
type Rgb = V3;

const OCHRE: Rgb = [0.215, 0.112, 0.045];
const SAND: Rgb = [0.42, 0.31, 0.19];
const BROWN: Rgb = [0.085, 0.045, 0.023];
const DARK: Rgb = [0.022, 0.014, 0.01];
const BLACK: Rgb = [0.012, 0.009, 0.008];
const RUST: Rgb = [0.19, 0.075, 0.028];
const blend = (a: Rgb, b: Rgb, t: number): Rgb => {
  const k = clamp(t, 0, 1);
  return [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
};
const bump = (v: number, at: number, w: number) => Math.max(0, 1 - Math.abs(v - at) / w);

/** The front body: broad behind, a raised narrow head in front. `t` runs from the back (0) to the face (1). */
const CHEST: Surface = (t, a) => {
  const y = lerp(-0.235, 0.268, t);
  const end = Math.pow(clamp(1 - Math.pow(Math.abs(t * 2 - 1), 4.6), 0, 1), 0.5);
  const wide = (0.212 - 0.1 * smoothstep(0.48, 0.92, t)) * end;
  const top = (0.1 + 0.045 * smoothstep(0.42, 0.86, t)) * end;
  const c = Math.cos(a);
  const s = Math.sin(a);
  // A groove runs down the middle of the back.
  const groove = 0.016 * bump(t, 0.36, 0.2) * Math.max(0, 1 - Math.abs(c) * 5) * (s > 0 ? 1 : 0);
  return [c * wide, y, s > 0 ? s * (top - groove) : s * 0.082 * end];
};
/** The hind body, an egg that overhangs the waist; from the waist (0) to the spinnerets (1). */
const BELLY: Surface = (t, a) => {
  const swell = Math.pow(Math.sin(Math.PI * Math.pow(clamp(t, 0, 1), 0.86)), 0.62);
  const wide = 0.198 * swell * (1 - 0.12 * t);
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [c * wide, lerp(0.045, -0.575, t), 0.025 + 0.02 * Math.sin(t * Math.PI) + s * (s > 0 ? 0.178 : 0.142) * swell];
};
function normalOf(f: Surface, t: number, a: number): V3 {
  const e = 0.004;
  const tt = clamp(t, 0.01, 0.99);
  const n = norm(cross(sub(f(tt, a + e), f(tt, a - e)), sub(f(tt + e, a), f(tt - e, a))));
  const p = f(tt, a);
  return n[0] * p[0] + n[2] * p[2] < 0 ? [-n[0], -n[1], -n[2]] : n;
}

function chestColor(p: V3): Rgb {
  const x = Math.abs(p[0]);
  const stripe = smoothstep(0.05, 0.03, x - 0.026 * smoothstep(0.02, 0.24, p[1]));
  const margin = smoothstep(0.155, 0.185, x) * smoothstep(0.26, 0.1, p[1]);
  // Dark streaks fan out from the groove.
  const ray = 0.5 + 0.5 * Math.sin(Math.atan2(p[1] + 0.03, x) * 11);
  const flank = blend(BROWN, DARK, 0.35 + 0.65 * ray);
  const face = smoothstep(0.17, 0.245, p[1]);
  return blend(blend(blend(flank, SAND, stripe), OCHRE, margin), SAND, face * 0.62);
}
function bellyColor(p: V3): Rgb {
  const x = Math.abs(p[0]);
  const y = p[1];
  if (p[2] < -0.03) return blend(BROWN, OCHRE, 0.25);
  const lance = smoothstep(0.034, 0.02, x + 0.05 * smoothstep(-0.13, -0.27, y)) * smoothstep(-0.31, -0.25, y);
  const edge = smoothstep(0.062, 0.044, x + 0.05 * smoothstep(-0.15, -0.31, y)) * smoothstep(-0.36, -0.28, y);
  let spots = 0;
  for (let i = 0; i < 4; i++) {
    const [sx, sy] = [0.09 - i * 0.017, -0.215 - i * 0.082];
    // Pairs of slanting spots, smaller towards the end.
    const [dx, dy] = [x - sx, y - sy + (x - sx) * 0.55];
    spots = Math.max(spots, smoothstep(1.15, 0.7, Math.hypot(dx / (0.042 - i * 0.006), dy / 0.021)));
  }
  const bar = smoothstep(0.55, 0.95, 0.5 + 0.5 * Math.sin((y + x * 0.55) * 76)) * smoothstep(-0.2, -0.3, y) * smoothstep(0.12, 0.06, x);
  const field = blend(BLACK, BROWN, 0.1 + 0.55 * smoothstep(0.05, 0.16, x));
  const side = blend(field, blend(OCHRE, RUST, 0.35), smoothstep(0.15, 0.19, x));
  return blend(blend(blend(blend(side, RUST, bar * 0.35), SAND, edge), DARK, lance), SAND, spots * 0.95);
}
/** Rings round a leg's segments; `t` along the segment. */
function legColor(segment: number, t: number, leg: number): Rgb {
  const front = leg < 2 ? 0.25 : 0;
  const rings = [
    1.1 * bump(t, 0.34, 0.17) + 1.15 * bump(t, 0.8, 0.17),
    0.35 * bump(t, 0.1, 0.3),
    1.2 * bump(t, 0.2, 0.2) + 1.2 * bump(t, 0.78, 0.22),
    1.1 * bump(t, 0.06, 0.18) + 1.2 * bump(t, 0.92, 0.24) + 0.9 * bump(t, 0.47, 0.15),
    0.8,
  ][segment];
  const ground = blend(SAND, OCHRE, segment === 0 ? 0.75 : segment === 1 ? 0.25 : 0.55);
  return blend(ground, blend(DARK, BROWN, 0.1), Math.min(1, rings * 1.7 + front * 0.5));
}
/** Radius along a leg segment: joints a little thicker. */
const LEG_GIRTH = [[1, 0.86], [0.88, 0.82], [0.78, 0.6], [0.52, 0.38], [0.37, 0.26]] as const;

export function* sculpt(hairs: number): Generator<void, Sculpture, void> {
  const rnd = createRng(1202);
  const solid: number[] = [];
  const index: number[] = [];
  const hair: number[][] = [];
  const mesh = (f: Surface, rings: number, sides: number, bone: number, kind: number, color: (p: V3, t: number) => Rgb) => {
    const base = solid.length / SOLID_STRIDE;
    for (let i = 0; i <= rings; i++) for (let j = 0; j <= sides; j++) {
      const [t, a] = [i / rings, (j / sides) * Math.PI * 2];
      const p = f(t, a);
      solid.push(...p, ...normalOf(f, t, a), ...color(p, t), kind, bone);
    }
    const w = sides + 1;
    for (let i = 0; i < rings; i++) for (let j = 0; j < sides; j++) {
      const o = base + i * w + j;
      index.push(o, o + 1, o + w, o + 1, o + w + 1, o + w);
    }
  };
  const ball = (at: V3, r: number, bone: number, kind: number, color: Rgb) =>
    mesh((t, a) => {
      const k = Math.sin(t * Math.PI) * r;
      return [at[0] + Math.cos(a) * k, at[1] - Math.cos(t * Math.PI) * r, at[2] + Math.sin(a) * k];
    }, 8, 12, bone, kind, () => color);
  // Balls need their own normals: the loft's rule only knows shapes round the long axis.
  const roundOff = (at: V3, from: number) => {
    for (let o = from; o < solid.length; o += SOLID_STRIDE) {
      const n = norm([solid[o] - at[0], solid[o + 1] - at[1], solid[o + 2] - at[2]]);
      [solid[o + 3], solid[o + 4], solid[o + 5]] = n;
    }
  };
  /** `lie` 0 = stands off, 1 = lies along `down`. */
  const strand = (root: V3, n: V3, down: V3, lie: number, l: number, w: number, stiff: number, color: Rgb, dark: number, bone: number) => {
    const d = norm([
      n[0] * (1 - lie) + down[0] * lie + (rnd() - 0.5) * 0.34,
      n[1] * (1 - lie) + down[1] * lie + (rnd() - 0.5) * 0.3,
      n[2] * (1 - lie) + down[2] * lie + (rnd() - 0.5) * 0.34,
    ]);
    hair.push([...root, ...n, ...d, l, w, stiff, rnd(), ...color, dark, bone]);
  };

  const under = (c: Rgb): Rgb => blend(c, BLACK, 0.35);
  mesh(CHEST, 20, 28, BONE.chest, KIND.skin, (p) => under(chestColor(p)));
  mesh(BELLY, 22, 28, BONE.belly, KIND.skin, (p) => under(bellyColor(p)));
  yield;
  // Two pairs of short spinnerets.
  for (const [x, z] of [[-0.026, 0.015], [0.026, 0.015], [-0.018, -0.012], [0.018, -0.012]] as const)
    mesh((t, a) => {
      const r = 0.02 * (1 - 0.55 * t);
      return [x + Math.cos(a) * r, -0.552 - 0.062 * t, z + Math.sin(a) * r];
    }, 3, 8, BONE.belly, KIND.skin, () => blend(BROWN, OCHRE, 0.3));
  // The jaws: their bone's y runs down to the fang.
  for (const s of [0, 1]) {
    mesh((t, a) => {
      const r = 0.05 * Math.pow(clamp(1 - Math.pow(Math.abs(t * 1.9 - 0.92), 5), 0, 1), 0.4) * (1 - 0.14 * t);
      return [Math.cos(a) * r, t * 0.17, Math.sin(a) * r * 0.95];
    }, 8, 12, BONE.jaw + s, KIND.horn, (_p, t) => blend(BROWN, BLACK, smoothstep(0.35, 0.8, t)));
    for (let i = 0; i < 230; i++) {
      const [t, a] = [Math.pow(rnd(), 0.8) * 0.9, rnd() * Math.PI * 2];
      const n: V3 = [Math.cos(a), 0.05, Math.sin(a)];
      strand([n[0] * 0.047, t * 0.16, n[2] * 0.045], n, [0, 1, 0], 0.72, 0.045 + rnd() * 0.03, 0.009, 0.4, blend(OCHRE, BLACK, smoothstep(0.35, 0.8, t)), 0.5, BONE.jaw + s);
    }
  }
  /** Eyes: a row of four small ones, two large ones above, two at the corners of the head. */
  const eyes: readonly (readonly [number, number, number, number])[] = [
    [0.043, 0.247, 0.062, 0.036], [0.077, 0.186, 0.104, 0.025], [0.017, 0.268, 0.016, 0.0145], [0.05, 0.262, 0.012, 0.0125],
  ];
  const eyeAt: [V3, number][] = eyes.flatMap(([x, y, z, r]) => [-1, 1].map((s): [V3, number] => [[x * s, y, z], r]));
  for (const [at, r] of eyeAt) {
    const from = solid.length;
    ball(at, r, BONE.chest, KIND.eye, [0.004, 0.003, 0.003]);
    roundOff(at, from);
  }
  // Palps and legs: every segment is a tube along its bone's y.
  const tube = (l: number, r0: number, r1: number, bone: number, color: (t: number) => Rgb) => {
    mesh((t, a) => {
      const swell = 1 + 0.1 * Math.exp(-(((t - 0.05) / 0.09) ** 2)) + 0.08 * Math.exp(-(((t - 0.95) / 0.08) ** 2));
      const cap = Math.pow(clamp(1 - Math.pow(Math.abs(t * 2 - 1), 14), 0, 1), 0.5);
      const r = lerp(r0, r1, t) * swell * cap;
      return [Math.cos(a) * r, lerp(-r0 * 0.5, l + r1 * 0.5, t), Math.sin(a) * r];
    }, 9, 9, bone, KIND.skin, (_p, t) => under(color(t)));
  };
  const coat = (n: number, l: number, r0: number, r1: number, bone: number, long: number, color: (t: number) => Rgb) => {
    for (let i = 0; i < n; i++) {
      const [t, a] = [rnd(), rnd() * Math.PI * 2];
      const r = lerp(r0, r1, t);
      const nrm: V3 = [Math.cos(a), 0, Math.sin(a)];
      const wild = rnd() < 0.14;
      strand([nrm[0] * r, t * l, nrm[2] * r], nrm, [0, 1, 0], wild ? 0.6 : 0.88, long * (wild ? 1.1 : 0.85) * (0.75 + 0.5 * rnd()), 0.0075, wild ? 0.8 : 0.35, blend(color(t), wild ? SAND : color(t), 0.15), 0.45, bone);
    }
  };
  for (const s of [0, 1]) for (let k = 0; k < 3; k++) {
    const [r0, r1] = [[0.032, 0.029], [0.029, 0.027], [0.03, 0.017]][k];
    const color = (t: number) => blend(SAND, DARK, k === 2 ? 0.45 + 0.5 * t : 0.7 * bump(t, 0.85, 0.3));
    tube(PALP_LENGTHS[k], r0, r1, palpBone(s, k), color);
    coat(75, PALP_LENGTHS[k], r0, r1, palpBone(s, k), 0.05, color);
  }
  yield;
  const share = hairs / 12000;
  for (let leg = 0; leg < LEG_COUNT; leg++) {
    const { lengths, girth } = LEG[leg];
    lengths.forEach((l, k) => {
      const [r0, r1] = LEG_GIRTH[k].map((v) => v * girth);
      const color = (t: number) => legColor(k, t, leg);
      tube(l, r0, r1, legBone(leg, k), color);
      coat(Math.round([300, 120, 250, 200, 110][k] * share), l, r0, r1, legBone(leg, k), [0.05, 0.048, 0.046, 0.036, 0.026][k], color);
      // Black spines stand off the shins, as on every hunting spider.
      if (k === 2 || k === 3) for (let i = 0; i < 7; i++) {
        const a = Math.PI * (0.5 + (i % 2 ? 1 : -1) * (0.42 + 0.4 * rnd())) * sideOf(leg);
        const n: V3 = [Math.cos(a), 0, Math.sin(a)];
        const t = 0.12 + (i / 7) * 0.8;
        const r = lerp(r0, r1, t);
        strand([n[0] * r, t * l, n[2] * r], n, [0, 1, 0], 0.5, 0.075 + 0.03 * rnd(), 0.0095, 1, BLACK, 1, legBone(leg, k));
      }
    });
    if (leg % 2) yield;
  }
  const fur = (f: Surface, n: number, bone: number, color: (p: V3) => Rgb, long: (p: V3) => number, down: (p: V3) => V3) => {
    let left = n;
    for (let guard = n * 6; left > 0 && guard > 0; guard--) {
      const [t, a] = [0.015 + rnd() * 0.97, rnd() * Math.PI * 2];
      const p = f(t, a);
      // As many hairs as there is skin.
      if (rnd() > Math.hypot(p[0], p[2]) / 0.2) continue;
      if (bone === BONE.chest && eyeAt.some(([e, r]) => Math.hypot(p[0] - e[0], p[1] - e[1], p[2] - e[2]) < r * 1.3)) continue;
      const nrm = normalOf(f, t, a);
      const wild = rnd() < 0.13;
      const c = color(p);
      strand(p, nrm, down(p), wild ? 0.62 : 0.88, long(p) * (wild ? 1.25 : 0.85) * (0.75 + 0.5 * rnd()), 0.009, wild ? 0.7 : 0.3, wild ? blend(c, SAND, 0.18) : c, 0.42, bone);
      left--;
    }
  };
  fur(CHEST, Math.round(2100 * share), BONE.chest, chestColor, (p) => 0.04 + 0.02 * smoothstep(0.1, -0.2, p[1]), (p) => [p[0] * 1.6, p[1] > 0.2 ? 0.25 : -1, 0]);
  yield;
  fur(BELLY, Math.round(4000 * share), BONE.belly, bellyColor, (p) => 0.062 + 0.026 * smoothstep(-0.2, -0.55, p[1]), () => [0, -1, 0]);
  yield;
  // Any first part of the list is an even, thinner coat: for the mirror image and for phones.
  for (let i = hair.length - 1; i > 0; i--) {
    const k = Math.floor(rnd() * (i + 1));
    [hair[i], hair[k]] = [hair[k], hair[i]];
  }
  const packed = new Float32Array(hair.length * HAIR_STRIDE);
  hair.forEach((h, i) => packed.set(h, i * HAIR_STRIDE));
  return { solid: Float32Array.from(solid), index: Uint16Array.from(index), hair: packed, hairs: hair.length };
}
