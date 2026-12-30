/**
 * The lamp on its cord: a weight on a string of fixed length (a circle's path, the true period, slack when it is
 * lifted), the shade that follows late, and the cord's own bow. Pure; css px and seconds.
 */
import { clamp, stepSpring, type Spring } from "../kit";
import { PERIOD, WIRE_AT, type Hang, type Scene } from "./layout";

const SUB = 1 / 240;
/**
 * Air on the shade, 1/s, and the hook the cord rubs in (a share of the lamp's weight). A narrow swing loses all of
 * itself to the hook, but as a drag and not as dry friction, or it would stick beside its plumb line and never sleep.
 */
const AIR = 0.105;
const RUB = 0.0072;
/** The hook lets it swing a touch faster towards the wall, so the narrow oval of its path slowly turns. */
const ASIDE = 1.035;

export interface Swing {
  hang: Hang;
  g: number;
  /** The end of the cord from where it hangs at rest, and its speed. */
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** The shade against the plumb line, radians: to the right, and to and from the wall. */
  roll: Spring;
  pitch: Spring;
  /** It turns on its cord. */
  yaw: Spring;
  /** The cord's bow, px to the right at its middle. */
  bow: Spring;
  /** Where the hand wants it (from the rest place). */
  hand: { x: number; y: number } | null;
  /** Pushed by air or by a hand that comes near, px/s^2. */
  push: { x: number; z: number };
  still: boolean;
}

export function createSwing(hang: Hang): Swing {
  return {
    hang,
    g: hang.cord * ((2 * Math.PI) / PERIOD) ** 2,
    x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0,
    roll: { x: 0, v: 0 }, pitch: { x: 0, v: 0 }, yaw: { x: 0.3, v: 0 }, bow: { x: 0, v: 0 },
    hand: null, push: { x: 0, z: 0 }, still: true,
  };
}

/** A push that swings it out to about `far` px, a little of it towards the wall. */
export function nudge(s: Swing, far: number, aside = 0.16): void {
  const w = (2 * Math.PI) / PERIOD;
  s.vx += far * w;
  s.vz += Math.abs(far) * w * aside;
  s.yaw.v += far * 0.006;
  s.still = false;
}

function sub(s: Swing, reach: { left: number; right: number }): void {
  const L = s.hang.cord;
  const w = Math.sqrt(s.g / L);
  const wide = Math.hypot(s.x, s.z, s.vx / w, s.vz / w);
  const drag = AIR + (s.hand ? 0 : (1.27 * RUB * s.g) / (w * (wide + 0.01 * L)));
  let [ax, ay, az] = [s.push.x - drag * s.vx, s.g - AIR * s.vy, s.push.z - drag * s.vz];
  az -= (ASIDE - 1) * (s.g / L) * s.z;
  if (s.hand) {
    // A hand is strong but the lamp has weight: it comes after.
    const k = 420;
    const c = 34;
    ax += k * (s.hand.x - s.x) - c * s.vx;
    ay += k * (s.hand.y - s.y) - c * s.vy - s.g;
    az -= 60 * s.z + 12 * s.vz;
  }
  s.vx += ax * SUB;
  s.vy += ay * SUB;
  s.vz += az * SUB;
  s.x += s.vx * SUB;
  s.y += s.vy * SUB;
  s.z += s.vz * SUB;
  // The cord does not stretch; it can only go slack.
  const [dx, dy, dz] = [s.x, s.y + L, s.z];
  const r = Math.hypot(dx, dy, dz);
  if (r > L) {
    const [nx, ny, nz] = [dx / r, dy / r, dz / r];
    s.x = nx * L;
    s.y = ny * L - L;
    s.z = nz * L;
    const out = s.vx * nx + s.vy * ny + s.vz * nz;
    if (out > 0) {
      const back = out > 60 ? 1.12 : 1;
      s.vx -= out * nx * back;
      s.vy -= out * ny * back;
      s.vz -= out * nz * back;
    }
  }
  // His face stays free: near the end of its room the air is thick.
  for (const [over, sign] of [[s.x - reach.right, 1], [reach.left - s.x, -1]] as const) {
    if (over <= 0) continue;
    s.vx -= sign * over * 90 * SUB;
    if (s.vx * sign > 0) s.vx *= 1 - 9 * SUB;
    if (over > 26) s.x -= sign * (over - 26);
  }
  const deep = s.hang.z * 0.34;
  if (Math.abs(s.z) > deep) {
    s.z = Math.sign(s.z) * deep;
    s.vz *= -0.2;
  }
}

/** Steps it. Returns true while it moves. */
export function stepSwing(s: Swing, dt: number, scene: Pick<Scene, "reach" | "lamp">): boolean {
  if (s.still && !s.hand && !s.push.x && !s.push.z) return false;
  s.still = false;
  const reach = { left: scene.reach.left - s.hang.x, right: scene.reach.left + scene.reach.width - s.hang.x };
  let left = Math.min(dt, 0.1);
  while (left > 1e-5) {
    const before = s.vx;
    sub(s, reach);
    const jerk = (s.vx - before) / SUB;
    const L = s.hang.cord;
    const at = Math.atan2(s.x, s.y + L);
    const slack = 1 - Math.hypot(s.x, s.y + L, s.z) / L;
    // Hangs along the cord when that is tight, plumb in the hand.
    const lean = s.hand ? clamp((s.x - s.hand.x) * 0.02, -0.5, 0.5) + at * 0.3 : at;
    stepSpring(s.roll, -lean, SUB, 2.3, s.hand ? 0.45 : 0.1);
    stepSpring(s.pitch, s.z / L, SUB, 2.3, 0.2);
    stepSpring(s.yaw, 0.3, SUB, 0.11, 0.12);
    const sag = slack > 0.0008 ? L * Math.sqrt(0.375 * slack) * (s.bow.x < 0 ? -1 : 1) : 0;
    s.bow.v -= jerk * 0.16 * SUB;
    stepSpring(s.bow, sag, SUB, 2.9, 0.16);
    s.bow.x = clamp(s.bow.x, -L * 0.3, L * 0.3);
    left -= SUB;
  }
  const quick = Math.hypot(s.vx, s.vy, s.vz);
  const off = Math.hypot(s.x, s.z);
  const bent = Math.abs(s.roll.x) + Math.abs(s.roll.v) * 0.15 + Math.abs(s.bow.x) * 0.01 + Math.abs(s.yaw.v) * 0.5;
  if (!s.hand && !s.push.x && !s.push.z && quick < 1.4 && off < 0.5 && bent < 0.012) {
    Object.assign(s, { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, still: true });
    Object.assign(s.roll, { x: 0, v: 0 });
    Object.assign(s.pitch, { x: 0, v: 0 });
    Object.assign(s.bow, { x: 0, v: 0 });
    s.yaw.v = 0;
  }
  return !s.still;
}

/** The end of the cord on the page. */
export const jointOf = (s: Swing) => ({ x: s.hang.x + s.x, y: s.hang.y + s.y, z: s.hang.z + s.z });
/** The glowing wire: where the light comes from. */
export function wireOf(s: Swing): { x: number; y: number; z: number } {
  const at = jointOf(s);
  const d = WIRE_AT * s.hang.size;
  return { x: at.x - Math.sin(s.roll.x) * d, y: at.y + Math.cos(s.roll.x) * d, z: at.z + Math.sin(s.pitch.x) * d };
}

/** How wide it swings now, px. */
export function widthOf(s: Swing): number {
  const w = (2 * Math.PI) / PERIOD;
  return Math.hypot(s.x, s.vx / w);
}
