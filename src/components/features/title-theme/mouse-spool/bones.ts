/** The mouse's skeleton at rest: it looks along +x, y is up, +z is its left side. About 82 units from nose to rump. */
import type { V3 } from "./vec";

export const TAIL_BONES = 12;
/** Pairs: left side (+z) first, then its mirror. */
export const BONE = {
  pelvis: 0, loin: 1, chest: 2, neck: 3, head: 4, snout: 5, ear: 6,
  thigh: 8, shin: 10, foot: 12, upperArm: 14, foreArm: 16, paw: 18, whisk: 20, tail: 22,
} as const;
export const BONES = BONE.tail + TAIL_BONES;

/** Where each bone turns. */
export const JOINT = {
  pelvis: [-20, 18, 0], loin: [-8, 20, 0], chest: [7, 18, 0], neck: [15.5, 18, 0], head: [22, 19, 0], snout: [36, 17, 0], ear: [20.6, 25.2, 5.4],
  hip: [-19, 15.5, 8], knee: [-7.5, 10, 10.6], ankle: [-17.5, 3.6, 9.2], shoulder: [10, 12.5, 6], elbow: [4.2, 7.2, 7.6], wrist: [11.5, 2.4, 6.2],
  whisk: [39.5, 16.2, 2.4], tail: [-35.5, 14, 0],
} satisfies Record<string, V3>;
export const TAIL_LINK = 6.9;
/** From the ankle or the wrist to the place on the floor under the ball of the foot: that place is what stands still. */
export const HIND_BALL: V3 = [11.5, -3.6, 0];
export const FRONT_BALL: V3 = [4.2, -2.4, 0];
export const mirrored = (p: V3, side: 0 | 1): V3 => (side ? [p[0], p[1], -p[2]] : [p[0], p[1], p[2]]);

export const PIVOT: V3[] = (() => {
  const p: V3[] = [];
  for (const k of ["pelvis", "loin", "chest", "neck", "head", "snout"] as const) p[BONE[k]] = JOINT[k];
  const pairs = [["ear", "ear"], ["thigh", "hip"], ["shin", "knee"], ["foot", "ankle"], ["upperArm", "shoulder"], ["foreArm", "elbow"], ["paw", "wrist"], ["whisk", "whisk"]] as const;
  for (const s of [0, 1] as const) for (const [bone, joint] of pairs) p[BONE[bone] + s] = mirrored(JOINT[joint], s);
  for (let i = 0; i < TAIL_BONES; i++) p[BONE.tail + i] = [JOINT.tail[0] - i * TAIL_LINK, JOINT.tail[1], 0];
  return p;
})();
