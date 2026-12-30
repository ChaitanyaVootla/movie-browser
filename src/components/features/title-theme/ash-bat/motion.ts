/** How the bat moves: one knock, and its three strokes. Pure functions of the time since it began. */
import { clamp, type Rect } from "../kit";
import { along, behind, type Bat, type Camera, type Pose, type V3 } from "./layout";

export type Stroke = "drive" | "chop" | "cue";
/** The first three goes in order; after that whatever was not last. */
export const strokeFor = (go: number): Stroke => (["drive", "chop", "cue"] as const)[go % 3];

/** x y z yaw pitch roll */
export type Six = readonly [number, number, number, number, number, number];
type Key = readonly [number, Six];
export const six = (p: Pose, roll: number): Six => [p.x, p.y, p.z, p.yaw, p.pitch, roll];
export const pose = (s: Six): Pose => ({ x: s[0], y: s[1], z: s[2], yaw: s[3], pitch: s[4] });

/** A smooth way through the keys (cubic, never past a turning point). */
export function through(keys: readonly Key[], t: number): Six {
  const n = keys.length - 1;
  if (t <= keys[0][0]) return keys[0][1];
  if (t >= keys[n][0]) return keys[n][1];
  let i = 0;
  while (t > keys[i + 1][0]) i++;
  const h = keys[i + 1][0] - keys[i][0];
  const u = (t - keys[i][0]) / h;
  const slope = (j: number, k: number) => (keys[j + 1][1][k] - keys[j][1][k]) / (keys[j + 1][0] - keys[j][0]);
  const at = (j: number, k: number) => {
    if (j === 0 || j === n) return 0;
    const [a, b] = [slope(j - 1, k), slope(j, k)];
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  };
  const one = (k: number) => {
    const [p, q, m, w] = [keys[i][1][k], keys[i + 1][1][k], at(i, k) * h, at(i + 1, k) * h];
    return p + u * (m + u * (3 * (q - p) - 2 * m - w + u * (m + w - 2 * (q - p))));
  };
  return [one(0), one(1), one(2), one(3), one(4), one(5)];
}

/** Lift, hang, drop: 0..1 of the lift at `t`; it hits at KNOCK.hit and jumps once more. */
export const KNOCK = { up: 0.36, hit: 0.53, done: 0.68 } as const;
export function knockLift(t: number): number {
  if (t <= 0 || t >= KNOCK.done) return 0;
  if (t < KNOCK.up) {
    const u = t / KNOCK.up;
    return u * u * (3 - 2 * u);
  }
  if (t < KNOCK.hit) return 1 - ((t - KNOCK.up) / (KNOCK.hit - KNOCK.up)) ** 2;
  const u = (t - KNOCK.hit) / (KNOCK.done - KNOCK.hit);
  return 0.09 * 4 * u * (1 - u);
}
/** Each knock of a round: how far it lifts (radians), how much nearer it comes, how hard it lands, the wait before it. */
export const ROUND = [
  { lift: 0.034, near: 0, power: 0.34, wait: 0 },
  { lift: 0.06, near: 0.035, power: 0.62, wait: 0.17 },
  { lift: 0.105, near: 0.075, power: 1, wait: 0.24 },
] as const;

/** Held at `hands`: how to turn it so that its end is seen at (sx, sy), on our side of the title. */
export function turnTo(c: Camera, hands: V3, length: number, sx: number, sy: number): { yaw: number; pitch: number } {
  let [lo, hi] = [1, 6];
  let to = behind(c, sx, sy, lo);
  for (let i = 0; i < 24; i++) {
    const s = (lo + hi) / 2;
    to = behind(c, sx, sy, s);
    if (Math.hypot(to[0] - hands[0], to[1] - hands[1], to[2] - hands[2]) < length) lo = s;
    else hi = s;
  }
  return { yaw: Math.atan2(to[2] - hands[2], to[0] - hands[0]), pitch: Math.asin(clamp((hands[1] - to[1]) / length, -1, 1)) };
}

export interface Plan {
  keys: readonly Key[];
  /** It meets the letters. */
  hit: number;
  /** From here on it is behind the letters / in front again. */
  behind: readonly [number, number];
  /** It lies on the letters again (with a knock). */
  end: number;
  stroke: Stroke;
}

/** Where it goes in a stroke. `power` 0.7..1.3; `target` = the middle of the letter the cue is after. */
export function planStroke(stroke: Stroke, from: Six, bat: Bat, c: Camera, ink: Rect, target: V3, power: number): Plan {
  const L = bat.length;
  const r = six(bat.rest, REST_ROLL);
  const mid = ink.top + ink.height * 0.46;
  const raised = (dx: number, dy: number, dz: number, yaw: number, pitch: number, roll: number): Six => [r[0] + dx * L, r[1] + dy * L, r[2] + dz * L, yaw, pitch, roll];
  if (stroke === "drive") {
    // Drawn back until its end looks us in the eye, then round and away through the title.
    const hands: V3 = [ink.left + ink.width * 0.27, ink.top + ink.height * 0.62, 0.02 * L];
    const eye = (x: number, y: number, roll: number): Six => {
      const t = turnTo(c, hands, L, ink.left + ink.width * x, y);
      return [hands[0], hands[1], hands[2], t.yaw, t.pitch, roll];
    };
    const high = Math.max(ink.top * 0.52, ink.top - ink.height * 1.6);
    return {
      stroke, hit: 0.68, behind: [0.86, 2.02], end: 2.62,
      keys: [
        [0, from],
        [0.14, raised(0.01, -0.015, 0.02, r[3] - 0.1, r[4] + 0.05, r[5] + 0.1)],
        [0.42, eye(0.62, high, r[5] - 1.0)],
        [0.55, eye(0.5 - 0.06 * power, high * 0.94, r[5] - 1.2)],
        [0.68, [ink.left + ink.width * 0.02, mid, 0.03 * L, 0.18, 0.0, r[5] + 0.3]],
        [0.76, [r[0] + 0.02 * L, mid - 0.03 * L, -0.02 * L, -0.8, 0.1, r[5] + 1.2]],
        [0.95, raised(0.02, 0.0, -0.05, -1.32, 0.3, r[5] + 1.9)],
        [1.25, raised(0.02, 0.0, -0.06, -1.24, 0.25, r[5] + 1.75)],
        [1.86, raised(0.01, 0.0, -0.05, -1.05, 0.27, r[5] + 1.5)],
        [2.1, raised(0.0, -0.02, -0.01, -0.2, 0.32, r[5] + 0.6)],
        [2.36, raised(0, -0.03, 0, r[3] - 0.05, r[4] + 0.15, r[5] + 0.05)],
        [2.48, raised(0, -0.012, 0, r[3], r[4] + 0.12, r[5])],
        [2.62, r],
      ],
    };
  }
  if (stroke === "chop") {
    // Up over our heads, then straight down.
    const hands: V3 = [r[0] + 0.03 * L, ink.top + ink.height * 0.2, 0.02 * L];
    const over = (x: number, y: number, roll: number): Six => {
      const t = turnTo(c, hands, L, ink.left + ink.width * x, y);
      return [hands[0], hands[1], hands[2], t.yaw, t.pitch, roll];
    };
    const top = Math.max(ink.top * 0.36, ink.top - ink.height * 2.2);
    return {
      stroke, hit: 0.7, behind: [0.8, 1.72], end: 2.2,
      keys: [
        [0, from],
        [0.14, raised(0, 0.0, 0.02, r[3], r[4] - 0.02, r[5])],
        [0.44, over(1.0, top, r[5] + 0.35)],
        [0.57, over(0.92, top * (1 - 0.25 * power), r[5] + 0.45)],
        [0.7, [r[0] + 0.02 * L, mid - 0.05 * L, 0.02 * L, 0.52, -0.03, r[5]]],
        [0.75, [r[0] + 0.02 * L, mid - 0.04 * L, 0.02 * L, 0.52, -0.06, r[5]]],
        [0.95, raised(0.01, 0.0, -0.02, -0.5, 0.2, r[5] - 0.5)],
        [1.6, raised(0.01, 0.0, -0.03, -0.75, 0.24, r[5] - 0.7)],
        [1.95, raised(0, -0.03, 0, r[3] - 0.08, r[4] + 0.16, r[5])],
        [2.07, raised(0, -0.012, 0, r[3], r[4] + 0.12, r[5])],
        [2.2, r],
      ],
    };
  }
  // Taken by its end like a billiard cue: two short ones to aim, then through.
  const [yaw, pitch] = [-0.92, -0.2];
  const d = along(yaw, pitch);
  const aim = (gap: number, roll: number): Six => {
    const k = L * (1 + gap);
    return [target[0] - d[0] * k, target[1] - d[1] * k, target[2] - d[2] * k, yaw, pitch, roll];
  };
  return {
    stroke, hit: 1.12, behind: [9, 9], end: 2.78,
    keys: [
      [0, from],
      [0.16, raised(0, -0.03, 0.03, r[3] - 0.12, r[4] + 0.1, r[5])],
      [0.46, aim(0.09, r[5] + 0.5)],
      [0.58, aim(0.17, r[5] + 0.5)],
      [0.7, aim(0.045, r[5] + 0.5)],
      [0.95, aim(0.3 + 0.08 * power, r[5] + 0.6)],
      [1.03, aim(0.33 + 0.08 * power, r[5] + 0.62)],
      [1.12, aim(0.0, r[5] + 0.6)],
      [1.19, aim(-0.13, r[5] + 0.6)],
      [1.27, aim(-0.11, r[5] + 0.6)],
      [1.5, aim(0.2, r[5] + 0.45)],
      [1.86, aim(0.26, r[5] + 0.42)],
      [2.2, raised(-0.1, -0.1, 0.02, 0.0, 0.14, r[5] + 0.2)],
      [2.5, raised(0, -0.03, 0.01, r[3] - 0.08, r[4] + 0.15, r[5])],
      [2.64, raised(0, -0.012, 0, r[3], r[4] + 0.12, r[5])],
      [2.78, r],
    ],
  };
}
export const REST_ROLL = 0.4;

/** Power of a throw or a pull: 0.75 .. 1.35. */
export const strength = (pull: number, speed: number): number => clamp(0.72 + pull * 0.5 + speed * 0.00022, 0.75, 1.35);
