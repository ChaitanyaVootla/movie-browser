/**
 * The gauntlet as separate plates. Each part has a shape for the shader (kind +
 * half sizes) and a home pose. Object space: y up, the palm looks along +z, the
 * thumb is at +x (a right hand held up). The foot of the forearm is at FOOT_Y.
 */
import { add, axisAngle, IDENTITY, mul, turn, type Quat, type V3 } from "./quat";

/** What the shader draws: a finger link, a curved plate, the palm, the repulsor, a ribbed core. */
export const KIND = { link: 0, plate: 1, palm: 2, lens: 3, core: 4 } as const;
export const TONE = { gold: 0, red: 1, steel: 2, lens: 3 } as const;

export interface Part {
  name: string;
  kind: number;
  tone: number;
  /** link: half width, half length, half depth. plate: half angle, half height, radius. palm, core: half sizes. lens: radius, -, depth. */
  size: V3;
  /** link: taper to the tip. plate: how much the radius grows upward per unit. */
  taper: number;
  at: V3;
  turn: Quat;
  /** Radius of a sphere round it (skips it cheaply in the shader). */
  bound: number;
  /** 0 = never moves by itself, 1 = badly seated: it shivers at the pointer. */
  loose: number;
}
export const FOOT_Y = -1.14;
export const TOP_Y = 1.2;

const X: V3 = [1, 0, 0];
const Y: V3 = [0, 1, 0];
const Z: V3 = [0, 0, 1];
const boxBound = (s: V3) => Math.hypot(s[0], s[1], s[2]) * 1.04 + 0.015;

function finger(name: string, base: V3, splay: number, curls: readonly number[], lengths: readonly number[], w: number, loose: readonly number[], tones: readonly number[]): Part[] {
  const out: Part[] = [];
  let at = base;
  let q = axisAngle(Z, splay);
  lengths.forEach((len, i) => {
    q = mul(q, axisAngle(X, curls[i]));
    const k = 1 - i * 0.07;
    const size: V3 = [w * k, len / 2, w * k * 0.92];
    out.push({
      name: `${name}${i}`,
      kind: KIND.link,
      tone: tones[i],
      size,
      taper: i === lengths.length - 1 ? 0.42 : 0.08,
      at: add(at, turn(q, [0, len / 2, 0])),
      turn: q,
      bound: boxBound(size),
      loose: loose[i],
    });
    at = add(at, turn(q, [0, len * 0.97, 0]));
  });
  return out;
}
/** A plate on the forearm: `a` = where round the arm (0 = palm side), `r` = the arm's radius there. */
function plate(name: string, a: number, y: number, half: V3, taper: number, tone: number, loose: number): Part {
  const q = axisAngle(Y, a);
  const chord = half[2] * Math.sin(Math.min(half[0], Math.PI / 2));
  const sag = half[2] * (1 - Math.cos(Math.min(half[0], Math.PI)));
  return { name, kind: KIND.plate, tone, size: half, taper, at: add([0, y, 0], turn(q, [0, 0, half[2]])), turn: q, bound: Math.hypot(chord, half[1], sag) * 1.05 + 0.03, loose };
}
const G = TONE.gold;
const R = TONE.red;
const S = TONE.steel;

function build(): Part[] {
  const core = (name: string, y: number, size: V3, taper: number): Part => ({ name, kind: KIND.core, tone: S, size, taper, at: [0, y, 0], turn: IDENTITY, bound: Math.hypot(size[0] * 1.15, size[1]) + 0.03, loose: 0 });
  return [
    core("arm", -0.62, [0.255, 0.5, 0.255], -0.1),
    core("wrist", -0.09, [0.2, 0.12, 0.17], 0),
    { name: "palm", kind: KIND.palm, tone: R, size: [0.3, 0.28, 0.095], taper: 0, at: [0, 0.27, 0], turn: IDENTITY, bound: 0.47, loose: 0 },
    { name: "lens", kind: KIND.lens, tone: TONE.lens, size: [0.125, 0.125, 0.05], taper: 0, at: [0.0, 0.25, 0.07], turn: IDENTITY, bound: 0.19, loose: 0 },
    { name: "heel", kind: KIND.link, tone: R, size: [0.1, 0.2, 0.1], taper: 0.24, at: [0.225, 0.14, 0.06], turn: mul(axisAngle(Z, -0.5), axisAngle(X, 0.12)), bound: 0.27, loose: 0.5 },
    ...finger("index", [0.215, 0.525, 0.012], -0.14, [0.06, 0.14, 0.2], [0.27, 0.2, 0.17], 0.064, [0, 0.4, 0.9], [R, R, R]),
    ...finger("middle", [0.073, 0.56, 0.012], -0.035, [0.1, 0.2, 0.24], [0.29, 0.22, 0.18], 0.066, [0, 0, 0.5], [R, G, R]),
    ...finger("ring", [-0.072, 0.55, 0.012], 0.065, [0.16, 0.3, 0.3], [0.27, 0.2, 0.17], 0.063, [0.3, 0, 0.8], [R, R, R]),
    ...finger("little", [-0.205, 0.49, 0.012], 0.2, [0.24, 0.36, 0.32], [0.21, 0.155, 0.145], 0.055, [0, 0.6, 0], [R, G, R]),
    ...finger("thumb", [0.31, 0.265, 0.08], -0.62, [0.2, 0.24], [0.225, 0.2], 0.071, [0, 0.7], [G, R]),
    plate("collar", 0.1, -0.13, [1.3, 0.085, 0.25], -0.22, G, 0.3),
    plate("armL", -0.5, -0.6, [0.66, 0.37, 0.315], -0.13, G, 0.6),
    plate("armR", 0.78, -0.52, [0.56, 0.28, 0.33], -0.13, R, 1),
    plate("low", 0.7, -0.965, [0.74, 0.145, 0.385], -0.13, G, 0.4),
    plate("sideR", 1.78, -0.6, [0.5, 0.38, 0.312], -0.13, G, 0.5),
    plate("sideL", -1.72, -0.62, [0.5, 0.4, 0.33], -0.13, R, 0.2),
    plate("back", Math.PI, -0.62, [0.85, 0.42, 0.325], -0.13, G, 0),
  ];
}
export const PARTS: readonly Part[] = build();
