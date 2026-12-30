/** The Niffler's skeleton at rest, on all fours: he looks along +x, y is up, +z is his left. About 100 units from bill to rump. */
import type { V3 } from "./vec";

export const TAIL_BONES = 3;
export const FINGERS = 4;
export const BONE = {
  pelvis: 0, loin: 1, chest: 2, neck: 3, head: 4, bill: 5, jaw: 6,
  thigh: 7, shin: 9, foot: 11, upperArm: 13, foreArm: 15, paw: 17, tail: 19,
  /** Per hand 4 fingers of 2 bones: knuckle, claw. */
  finger: 19 + TAIL_BONES,
} as const;
export const BONES = BONE.finger + FINGERS * 4;
export const fingerBone = (side: 0 | 1, finger: number, claw: 0 | 1): number => BONE.finger + side * FINGERS * 2 + finger * 2 + claw;

export const JOINT = {
  pelvis: [-22, 17.5, 0], loin: [-8, 19, 0], chest: [8, 17.5, 0], neck: [19, 18, 0], head: [26, 19.5, 0], bill: [42, 18.2, 0], jaw: [39, 15.6, 0],
  hip: [-20, 14, 8.5], knee: [-9, 8.5, 11.5], ankle: [-19, 3.2, 11], shoulder: [12, 13.5, 7.5], elbow: [4.5, 7, 11], wrist: [14.5, 3.4, 9.6], tail: [-38, 13.5, 0],
} satisfies Record<string, V3>;
export const TAIL_LINK = 7.4;
export const KNUCKLE = 7.2;
export const FINGER = 4.6;
export const mirrored = (p: V3, side: 0 | 1): V3 => (side ? [p[0], p[1], -p[2]] : [p[0], p[1], p[2]]);
/** Beside the middle of the hand, and how far each finger points outwards at rest. */
export const fingerAcross = (finger: number): number => (finger - 1.5) * 2.55;
export const fingerSpread = (finger: number): number => (finger - 1.5) * 0.17;

export const PIVOT: V3[] = (() => {
  const p: V3[] = [];
  for (const k of ["pelvis", "loin", "chest", "neck", "head", "bill", "jaw"] as const) p[BONE[k]] = JOINT[k];
  for (const s of [0, 1] as const) {
    p[BONE.thigh + s] = mirrored(JOINT.hip, s);
    p[BONE.shin + s] = mirrored(JOINT.knee, s);
    p[BONE.foot + s] = mirrored(JOINT.ankle, s);
    p[BONE.upperArm + s] = mirrored(JOINT.shoulder, s);
    p[BONE.foreArm + s] = mirrored(JOINT.elbow, s);
    const w = mirrored(JOINT.wrist, s);
    p[BONE.paw + s] = w;
    for (let f = 0; f < FINGERS; f++) {
      const z = w[2] + fingerAcross(f) * (s ? -1 : 1);
      p[fingerBone(s, f, 0)] = [w[0] + KNUCKLE, w[1] - 0.5, z];
      p[fingerBone(s, f, 1)] = [w[0] + KNUCKLE + FINGER, w[1] - 0.6, z];
    }
  }
  for (let i = 0; i < TAIL_BONES; i++) p[BONE.tail + i] = [JOINT.tail[0] - i * TAIL_LINK, JOINT.tail[1], 0];
  return p;
})();
