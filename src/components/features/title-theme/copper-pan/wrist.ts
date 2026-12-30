/** What a wrist does with a pan, over time: the pan's place over the ring and how it is tipped. The slices know nothing of it, they only feel the metal move. Pure. */
import { STAND } from "./shape";
import { setTurn, type Pose } from "./solid";

/** Away from the hand (along the handle), up, and tipped: positive lifts the far side. Rolled: positive lifts the side right of the handle's far end. */
export interface Hold {
  away: number;
  up: number;
  side: number;
  tip: number;
  roll: number;
}

type Key = readonly [t: number, away: number, up: number, tip: number];

/** One lazy wave, as it does by itself; a flick of the wrist; the same, harder. */
const MOVES = {
  nudge: [[0, 0, 0, 0], [0.1, 0.03, 0.02, -0.01], [0.17, -0.01, 0.07, 0.04], [0.3, 0, 0.03, 0], [0.42, 0, 0, 0]],
  wave: [[0, 0, 0, 0], [0.16, 0.13, 0.05, -0.05], [0.27, 0.16, 0.08, -0.03], [0.41, -0.05, 0.5, 0.25], [0.52, -0.09, 0.56, 0.15], [0.74, -0.03, 0.36, 0], [0.98, 0, 0.2, -0.01], [1.2, 0, 0.14, 0], [1.5, 0, 0, 0]],
  flick: [[0, 0, 0, 0], [0.11, 0.16, 0.04, -0.07], [0.2, 0.2, 0.08, -0.04], [0.33, -0.06, 0.66, 0.3], [0.44, -0.11, 0.74, 0.18], [0.68, -0.04, 0.44, 0], [0.98, 0, 0.24, -0.02], [1.24, 0, 0.16, 0], [1.56, 0, 0, 0]],
} satisfies Record<string, readonly Key[]>;

export type Move = keyof typeof MOVES;
export const lasts = (move: Move): number => MOVES[move][MOVES[move].length - 1][0];

/** Where the pan should be at `t` seconds into a move: through all keys without a corner (monotone cubic). */
export function wrist(move: Move, t: number, strength: number, out: Hold): Hold {
  const keys: readonly Key[] = MOVES[move];
  let i = 0;
  while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
  const [a, b] = [keys[i], keys[i + 1]];
  const [before, after] = [keys[Math.max(0, i - 1)], keys[Math.min(keys.length - 1, i + 2)]];
  const wide = b[0] - a[0];
  const u = Math.max(0, Math.min(1, (t - a[0]) / wide));
  const at = (k: 1 | 2 | 3) => {
    const slope = (b[k] - a[k]) / wide;
    const bend = (s0: number, s1: number) => (s0 * s1 <= 0 ? 0 : (2 * s0 * s1) / (s0 + s1));
    const m0 = i === 0 ? 0 : bend((a[k] - before[k]) / (a[0] - before[0]), slope);
    const m1 = i === keys.length - 2 ? 0 : bend(slope, (after[k] - b[k]) / (after[0] - b[0]));
    const [u2, u3] = [u * u, u * u * u];
    return ((2 * u3 - 3 * u2 + 1) * a[k] + (u3 - 2 * u2 + u) * wide * m0 + (3 * u2 - 2 * u3) * b[k] + (u3 - u2) * wide * m1) * strength;
  };
  out.away = at(1);
  out.up = at(2);
  out.tip = at(3);
  out.side = 0;
  out.roll = 0;
  return out;
}

/** The pan held like that. (ax, az) points away from the hand, along the handle. */
export function held(h: Hold, ax: number, az: number, pose: Pose): void {
  // It tips over the edge nearer the hand's side of the middle.
  pose.x = ax * h.away - az * h.side;
  pose.z = az * h.away + ax * h.side;
  pose.y = STAND + h.up;
  // Lifting the far side turns about the line across the handle.
  const x = -az * h.tip + ax * h.roll;
  const z = ax * h.tip + az * h.roll;
  const angle = Math.hypot(x, z);
  if (angle < 1e-6) setTurn(pose, 1, 0, 0, 0);
  else setTurn(pose, x / angle, 0, z / angle, angle);
}
