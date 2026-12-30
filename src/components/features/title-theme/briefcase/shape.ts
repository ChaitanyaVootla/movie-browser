/** Our own case, in case widths: its measures, how its parts are placed, and the gap the light leaves by. Pure. */
import type { V3 } from "./view";

export const HX = 0.5;
export const HZ = 0.33;
/** Corner radius seen from above, and how round every edge is. */
export const CORNER = 0.042;
export const EDGE = 0.011;
export const FOOT = 0.006;
export const RIM = FOOT + 0.152;
export const LID = 0.064;
/** The lining and the opening stand in from the outside by this much. */
export const INSET = 0.014;
export const LATCH_X = 0.315;
export const HANDLE_X = 0.108;
export const HANDLE_Y = RIM - 0.054;
/** Where a hasp turns: on the lid's front, this high over the rim. */
export const HASP_Y = 0.03;
/** The front looks this far to the left, towards the title. */
export const TURN = 0.44;
/** The stay inside holds the lid here: nobody ever sees what is in it. */
export const STAY = 0.5;
/** Never quite shut any more: the latches are worn. */
export const AJAR = 0.017;

export const PARTS = { base: 0, lid: 1, handle: 2, left: 3, right: 4 } as const;

export interface Pose {
  /** The lid, radians. */
  open: number;
  /** Turned on the table, on top of TURN. */
  yaw: number;
  /** Off the table; its front raised, and leaning sideways (radians). */
  lift: number;
  pitch: number;
  roll: number;
  handle: number;
  hasps: readonly [number, number];
}
export const REST: Pose = { open: AJAR, yaw: 0, lift: 0, pitch: 0, roll: 0, handle: 0, hasps: [0, 0] };

/** Three rows of four: a turn and a place. */
export type M34 = readonly number[];
const mul = (a: M34, b: M34): M34 => {
  const out: number[] = [];
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 4; c++) out.push(a[r * 4] * b[c] + a[r * 4 + 1] * b[4 + c] + a[r * 4 + 2] * b[8 + c] + (c === 3 ? a[r * 4 + 3] : 0));
  return out;
};
const move = (x: number, y: number, z: number): M34 => [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z];
const aboutX = (a: number): M34 => [1, 0, 0, 0, 0, Math.cos(a), -Math.sin(a), 0, 0, Math.sin(a), Math.cos(a), 0];
const aboutZ = (a: number): M34 => [Math.cos(a), -Math.sin(a), 0, 0, Math.sin(a), Math.cos(a), 0, 0, 0, 0, 1, 0];
const aboutY = (a: number): M34 => [Math.cos(a), 0, -Math.sin(a), 0, 0, 1, 0, 0, Math.sin(a), 0, Math.cos(a), 0];
/** Turns about a line along x through (y, z). */
const hinge = (y: number, z: number, a: number): M34 => mul(mul(move(0, y, z), aboutX(a)), move(0, -y, -z));

export const apply = (m: M34, p: V3): V3 => [
  m[0] * p[0] + m[1] * p[1] + m[2] * p[2] + m[3],
  m[4] * p[0] + m[5] * p[1] + m[6] * p[2] + m[7],
  m[8] * p[0] + m[9] * p[1] + m[10] * p[2] + m[11],
];

/** Base, lid, handle, left and right hasp: from the case's own space (shut) into the room's. */
export function placeParts(p: Pose): M34[] {
  const base = mul(mul(move(0, p.lift, 0), aboutY(TURN + p.yaw)), mul(hinge(0, -HZ, -p.pitch), aboutZ(p.roll)));
  const lid = mul(base, hinge(RIM, -HZ, -p.open));
  const hasp = (a: number) => mul(lid, hinge(RIM + HASP_Y, HZ + 0.011, -a));
  return [base, lid, mul(base, hinge(HANDLE_Y, HZ + 0.012, -p.handle)), hasp(p.hasps[0]), hasp(p.hasps[1])];
}

/** The opening: front rim left and right, the lid's front edge right and left, the hinge right and left. */
export function gapCorners(parts: readonly M34[]): V3[] {
  const [x, z] = [HX - INSET, HZ - INSET];
  return [
    apply(parts[0], [-x, RIM, z]), apply(parts[0], [x, RIM, z]),
    apply(parts[1], [x, RIM, z]), apply(parts[1], [-x, RIM, z]),
    apply(parts[0], [x, RIM, -z]), apply(parts[0], [-x, RIM, -z]),
  ];
}

/** What shines lies this deep under the rim, in the middle. */
export const DEEP = 0.05;
/**
 * The steepest and the flattest the bright middle can be seen from outside, as rise over run: the front rim hides
 * it from below, the lid's edge from above. This is why the light climbs the letters as the lid goes up.
 */
export function sweep(open: number): readonly [number, number] {
  const reach = 2 * HZ - INSET;
  const run = reach * Math.cos(open) - HZ;
  const rise = reach * Math.sin(open) + DEEP;
  return [DEEP / (HZ - INSET), run > 0.02 ? rise / run : 60];
}
