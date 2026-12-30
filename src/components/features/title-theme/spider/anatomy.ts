/**
 * Our spider's build, in body lengths: a wolf spider's body and eyes, a huntsman's stance. Its own frame:
 * x to its right, y forward, z out of its back; the origin is the middle of the front body.
 * A leg is numbered pair * 2 + side (side 0 = its left).
 */
import type { V3 } from "./vec";

export const LEG_COUNT = 8;
/** Femur, patella, tibia, metatarsus, tarsus. */
export const SEGMENTS = 5;
/** How high the front body stands. */
export const STAND = 0.2;
/** Where the silk leaves it, and where the narrow waist is. */
export const SPINNERET: V3 = [0, -0.8, 0.03];
export const WAIST: V3 = [0, -0.2, 0.02];

export interface LegBuild {
  hip: V3;
  /** Where the foot stands at rest (z is the ground). */
  home: V3;
  lengths: readonly [number, number, number, number, number];
  /** Radius of the thigh. */
  girth: number;
  /** The leg's plane leans: the knee goes forward (+) or back. */
  lean: number;
}
interface Pair {
  hip: V3;
  home: V3;
  lengths: readonly [number, number, number, number, number];
  girth: number;
  lean: number;
}
const PAIRS: readonly Pair[] = [
  { hip: [0.12, 0.14, -0.045], home: [0.56, 1.06, 0], lengths: [0.47, 0.2, 0.41, 0.38, 0.19], girth: 0.05, lean: -0.1 },
  { hip: [0.155, 0.045, -0.05], home: [1.05, 0.5, 0], lengths: [0.45, 0.19, 0.38, 0.36, 0.18], girth: 0.048, lean: -0.16 },
  { hip: [0.155, -0.055, -0.05], home: [0.95, -0.42, 0], lengths: [0.4, 0.17, 0.32, 0.34, 0.17], girth: 0.045, lean: 0.16 },
  { hip: [0.125, -0.145, -0.045], home: [0.72, -1.2, 0], lengths: [0.49, 0.19, 0.44, 0.5, 0.21], girth: 0.048, lean: 0.12 },
];
/** No animal stands like an emblem: small lasting differences per leg (x, y). */
const UNEVEN: readonly (readonly [number, number])[] = [[-0.05, 0.05], [0.04, -0.05], [0.05, 0.06], [-0.04, -0.02], [-0.05, -0.05], [0.05, 0.03], [0.02, 0.07], [-0.05, -0.05]];

export const LEG: readonly LegBuild[] = PAIRS.flatMap((p, pair) =>
  ([-1, 1] as const).map((side, s): LegBuild => {
    const [dx, dy] = UNEVEN[pair * 2 + s];
    return { ...p, hip: [p.hip[0] * side, p.hip[1], p.hip[2]], home: [(p.home[0] + dx) * side, p.home[1] + dy, 0], lean: p.lean };
  }));

/** The two sets of four that take turns: left 1, right 2, left 3, right 4 against the others. */
export const SET_A: readonly number[] = [0, 3, 4, 7];
export const pairOf = (leg: number): number => leg >> 1;
export const sideOf = (leg: number): -1 | 1 => (leg & 1 ? 1 : -1);

/** Bones, in the order the shader gets them. */
export const BONE = { chest: 0, belly: 1, jaw: 2, palp: 4, leg: 10 } as const;
const PALP_SEGMENTS = 3;
export const BONES = BONE.leg + LEG_COUNT * SEGMENTS;
export const legBone = (leg: number, segment: number): number => BONE.leg + leg * SEGMENTS + segment;
export const palpBone = (side: number, segment: number): number => BONE.palp + side * PALP_SEGMENTS + segment;
export const JAW_AT: V3 = [0.052, 0.235, -0.005];
export const PALP_AT: V3 = [0.092, 0.225, -0.05];
export const PALP_LENGTHS = [0.13, 0.11, 0.12] as const;
