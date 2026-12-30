/** The eye, the ground of the still and the way between them. Layer px, y down, z towards the visitor; z = 0 is the page. Pure. */
export interface View {
  width: number;
  height: number;
  /** Where straight ahead is, and how far in front of the page the eye is. */
  eye: [number, number, number];
  /** The photograph's box on the layer. */
  still: [number, number, number, number];
  /** The grass line, share of the still's height. */
  crest: number;
  /** The two men stand between these shares of its width. */
  men: [number, number];
  /** The middle of the red sky, a little behind the page. */
  sky: [number, number, number];
  /** Where the title ends and where the open field begins, x. */
  title: [number, number];
}
export interface V {
  x: number;
  y: number;
  z: number;
}

/** The crest of the field, where the men and the stake stand. Behind it the ground falls away. */
export const crestZ = (v: View): number => -0.28 * v.still[3];
export const crestY = (v: View): number => v.still[1] + v.crest * v.still[3];
export const scaleAt = (v: View, z: number): number => v.eye[2] / Math.max(40, v.eye[2] - z);

export function onScreen(v: View, p: V): { x: number; y: number; k: number } {
  const k = scaleAt(v, p.z);
  return { x: v.eye[0] + (p.x - v.eye[0]) * k, y: v.eye[1] + (p.y - v.eye[1]) * k, k };
}
/** The point at depth z that is seen at (x, y). */
export function atDepth(v: View, x: number, y: number, z: number): V {
  const k = scaleAt(v, z);
  return { x: v.eye[0] + (x - v.eye[0]) / k, y: v.eye[1] + (y - v.eye[1]) / k, z };
}

/** Where the ground at depth z is seen: on the crest, then down the dark slope towards us. */
export function groundLine(v: View, z: number): number {
  const near = Math.max(0, z - crestZ(v)) / v.still[3];
  return crestY(v) + v.still[3] * (0.12 * near + 0.09 * near * near);
}
/** The other way round: how near the ground is that is seen at height y. */
export function groundDepth(v: View, y: number): number {
  const low = Math.max(0, y - crestY(v)) / v.still[3];
  return crestZ(v) + (v.still[3] * (Math.sqrt(0.0144 + 0.36 * low) - 0.12)) / 0.18;
}
export function groundY(v: View, z: number): number {
  return v.eye[1] + (groundLine(v, z) - v.eye[1]) / scaleAt(v, z);
}
