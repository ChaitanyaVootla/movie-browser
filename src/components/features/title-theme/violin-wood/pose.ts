/** How the violin lies before us (pure): millimetres on it, x along the strings (bridge 0, tail +), y across (+ = towards us), z up from its edge; and where that is on the page. */
import { clamp, type Rect } from "../kit/geometry";
import type { SurfaceScene } from "../kit/surface/measure";
import type { Move } from "../nailed-door/aside";

export type Vec3 = readonly [number, number, number];

/** What the page shows of it. Angles in degrees; `at` = where the bridge stands, `eye` = the point we look at (css px). */
export interface View {
  pitch: number;
  yaw: number;
  far: number;
  lens: number;
  at: readonly [number, number];
  eye: readonly [number, number];
}

export interface Pose {
  view: View;
  /** Our eye on the violin, and the page's right, up and away. */
  from: Vec3;
  right: Vec3;
  up: Vec3;
  away: Vec3;
  /** Page x, y and distance of a point. */
  see(p: Vec3): Vec3;
}

export function poseOf(view: View): Pose {
  const [p, a] = [(view.pitch * Math.PI) / 180, (view.yaw * Math.PI) / 180];
  const [cp, sp, ca, sa] = [Math.cos(p), Math.sin(p), Math.cos(a), Math.sin(a)];
  const { far, lens, at, eye } = view;
  const [ox, ou] = [((at[0] - eye[0]) / lens) * far, (-(at[1] - eye[1]) / lens) * far];
  const see = ([x, y, z]: Vec3): Vec3 => {
    const [X, Y] = [x * ca + y * sa, -x * sa + y * ca];
    const [U, D] = [z * cp - Y * sp + ou, -Y * cp - z * sp + far];
    return [eye[0] + (lens * (X + ox)) / D, eye[1] - (lens * U) / D, D];
  };
  /** Turns a way on the page (right, up, away) into one on the violin. */
  const back = (X: number, U: number, D: number): Vec3 => {
    const Y = -U * sp - D * cp;
    return [X * ca - Y * sa, X * sa + Y * ca, U * cp - D * sp];
  };
  return { view, see, from: back(-ox, -ou, -far), right: back(1, 0, 0), up: back(0, 1, 0), away: back(0, 0, 1) };
}

/** Holmes in the still: shares of its width. */
const HE = { left: 0.37, wide: 0.31 };

/** He sits far enough right for the violin to lie between the title and him. */
export function heBeside(hero: { width: number; height: number }, still: Rect, titleRight: number): Move {
  const free = hero.width - titleRight - 20;
  const scale = clamp(free / (still.width * (HE.wide + 0.02)), 0.62, 1);
  const w = still.width * scale;
  const gap = clamp((free - HE.wide * w) * 0.97, 14, 560);
  // On a very wide page the wall still has to reach the right side.
  return { left: Math.max(titleRight + gap - HE.left * w, hero.width - w), top: still.top, scale };
}

export function viewOf(s: SurfaceScene): View {
  const { ink, still, width: W } = s;
  // He and his wall above by themselves; the far rim and the strings are the upper edge of what lies before us.
  if (s.phone) return { pitch: 36, yaw: 3, far: 150, lens: 300, at: [W * 0.84, ink.top + 68], eye: [W * 0.35, ink.top + 84] };
  const he = still.left + HE.left * still.width;
  const right = ink.left + ink.width;
  const k = clamp(ink.width / 500, 0.7, 1.3);
  // Beside the title there is only so much room: its rim ends before him, however wide the page is.
  const hands = still.top + 0.8 * still.height;
  if (hands > ink.top + 70) {
    const fit = Math.min(k, (he - right) / 530);
    return { pitch: 45, yaw: 4, far: 260, lens: 640 * fit, at: [right + 34 * fit, ink.top + 50 * k], eye: [right + 34 * fit - 253 * fit, ink.top + 50 * k + 68 * fit] };
  }
  // He sits next to the title here: low enough for the tailpiece to pass under his hands.
  return { pitch: 30, yaw: 3, far: 170, lens: 391 * k, at: [Math.min(right - 40, he - 60), ink.top + 148], eye: [right * 0.5, ink.top + 190] };
}

/** The table under it: how far it goes to the right and away (mm on the page's axes). */
export const TABLE = [165, 128] as const;
/** The page column behind which there is only his room. */
export function roomFrom(pose: Pose, height: number): number {
  let most = 0;
  const [ca, sa] = [pose.right[0], pose.right[1]];
  for (let y = -TABLE[1]; y < 260; y += 6) {
    const [px, py, d] = pose.see([TABLE[0] * ca - y * sa, TABLE[0] * sa + y * ca, -32]);
    if (d < 20 || py > height) break;
    most = Math.max(most, px);
  }
  return most;
}

/** Across the strings at the bridge, how thick they are (mm), and their height there. */
export const STRINGS = [
  { y: 16.5, r: 0.34, z: 44.4 },
  { y: 5.6, r: 0.46, z: 46.6 },
  { y: -5.6, r: 0.58, z: 46.6 },
  { y: -16.5, r: 0.72, z: 44.8 },
] as const;
/** The nut, where they end on the left. */
export const NUT = -328;
export const stringAt = (i: number, x: number): Vec3 => {
  const s = STRINGS[i];
  return x <= 0 ? [x, s.y * (1 + x / 600), s.z + x * 0.045] : [x, s.y * (1 - x * 0.007), s.z - x * 0.27];
};

/** The point of a string that the page shows at `px`; the page's left edge may lie behind the nut. */
export function alongTo(pose: Pose, i: number, px: number): Vec3 {
  let [a, b] = [NUT, 0];
  for (let n = 0; n < 22; n++) {
    const m = (a + b) / 2;
    const [x, , d] = pose.see(stringAt(i, m));
    if (d < 12 || x < px) a = m;
    else b = m;
  }
  return stringAt(i, b);
}
