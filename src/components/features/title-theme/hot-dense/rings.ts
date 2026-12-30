/** The three rings in space: which way each lies, how it slowly turns, and how the whole atom tilts to the hand. Pure. */
export interface Basis {
  /** Column-major 3x3, one column per ring. */
  u: number[];
  v: number[];
}
/** Lean in the picture plane as in the logo, how open the ring is to the eye, and which side is nearer. */
const RINGS = [
  { lean: -80, open: 17, spin: 0.21 },
  { lean: 37, open: -18, spin: -0.17 },
  { lean: -27, open: 16, spin: 0.13 },
] as const;
const DEG = Math.PI / 180;

export function ringBases(clock: number, tiltX: number, tiltY: number): Basis {
  const u: number[] = [];
  const v: number[] = [];
  const [cx, sx, cy, sy] = [Math.cos(tiltX), Math.sin(tiltX), Math.cos(tiltY), Math.sin(tiltY)];
  const turn = (x: number, y: number, z: number): [number, number, number] => {
    const x1 = cy * x + sy * z;
    const z1 = -sy * x + cy * z;
    return [x1, cx * y - sx * z1, sx * y + cx * z1];
  };
  RINGS.forEach((r, i) => {
    const lean = (r.lean + 7 * Math.sin(clock * r.spin + i)) * DEG;
    const open = (r.open + Math.sign(r.open) * 6 * Math.sin(clock * r.spin * 1.7 + i * 2)) * DEG;
    // u lies in the picture plane along the lean, v leaves it: that is what gives the ring a near and a far side.
    u.push(...turn(Math.cos(lean), Math.sin(lean), 0));
    v.push(...turn(-Math.sin(lean) * Math.sin(open), Math.cos(lean) * Math.sin(open), Math.cos(open)));
  });
  return { u, v };
}
