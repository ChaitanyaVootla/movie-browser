/** Where we stand below the board and how a place on it comes to the screen (pure). */
import type { SurfaceScene } from "../kit/surface/measure";

export interface Camera {
  eye: readonly [number, number, number];
  yaw: number;
  pitch: number;
  /** Px per slope and the px where the look goes to. */
  lens: readonly [number, number, number];
  lamp: readonly [number, number, number];
  /** How far the lamp goes to the right in the finale. */
  sweep: number;
  rim: readonly [number, number, number, number];
}

/** The best of the board, from the queen to the rook, lies between these when the hero is 1440 wide. */
const [FROM, TO, MIDDLE] = [560, 960, 700];

/** The men hang in the dark between the title and her. Where there is no room they hang behind the title and end before her. */
export function cameraOf(s: SurfaceScene): Camera {
  const her = Math.min(s.width, ...s.people.filter((p) => p.y < s.still.top + s.still.height * 0.5).map((p) => p.x));
  const gap = her - 20 - (s.phone ? 8 : s.ink.left + s.ink.width + 28);
  const k = s.phone ? gap / (TO - FROM) : Math.min(Math.max(0.7, gap / (TO - FROM)), (s.height / 540) * 1.06);
  const lift = s.phone ? 2 : k < 0.8 ? 44 : 0;
  return {
    eye: [4.85, 2.75, -8.55], yaw: -0.6, pitch: 0.12, lens: [980 * k, her - 20 - (TO - MIDDLE) * k, 385 * k - lift],
    lamp: [2.3, 2.45, -5.5], sweep: -7.5, rim: [her - 30, s.phone ? 60 : 230, 5, 3.1],
  };
}

export interface View {
  uniforms: { uEye: readonly number[]; uRight: readonly number[]; uDown: readonly number[]; uAway: readonly number[]; uLens: readonly number[] };
  /** Screen x, y and px per square there. */
  project(x: number, y: number, z: number): readonly [number, number, number];
}

/** `look` 0..1: how far we have gone in between them, towards the king who is mated. */
export function viewOf(c: Camera, look: number): View {
  const [yaw, pitch] = [c.yaw + look * 0.1, c.pitch];
  const [cy, sy, cp, sp] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)];
  const uRight = [cy, 0, -sy] as const;
  const uAway = [sy * cp, -sp, cy * cp] as const;
  const uDown = [sy * sp, cp, cy * sp] as const;
  const uEye = [c.eye[0] - look * 1.6, c.eye[1] - look * 0.25, c.eye[2] + look * 1.9];
  const [f, ax, ay] = c.lens;
  return {
    uniforms: { uEye, uRight, uDown, uAway, uLens: c.lens },
    project(x, y, z) {
      const d = [x - uEye[0], y - uEye[1], z - uEye[2]];
      const dot = (a: readonly number[]) => a[0] * d[0] + a[1] * d[1] + a[2] * d[2];
      const w = Math.max(0.3, dot(uAway));
      return [ax + (f * dot(uRight)) / w, ay + (f * dot(uDown)) / w, f / w];
    },
  };
}
