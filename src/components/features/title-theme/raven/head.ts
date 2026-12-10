/**
 * The raven's head: where it looks, and how it gets there. A bird's eyes
 * barely move in the skull, so the HEAD jumps to a new direction and then
 * holds. This one is old and unhurried: a turn of a third to half a second,
 * then a long unblinking stare (one to two seconds) before it will move again. Pure.
 *
 * Angles, in the bird's own frame (it faces +x on screen, the viewer is at +z):
 *   yaw   0 = looking forward (profile), PI/2 = looking at the viewer, PI = looking back.
 *   pitch + = up.   tilt = roll about the line of sight (the corvid's cocked head).
 */

export interface HeadPose {
  yaw: number;
  pitch: number;
  tilt: number;
}

export const YAW_MIN = -0.2;
export const YAW_MAX = 2.75;
export const PITCH_MAX = 0.6;
/** The "depth" of the pointer in front of the picture plane, in body lengths. */
export const LOOK_DEPTH = 1.1;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Where the head must point to look at (dx, dy): body lengths from the head, dx forward, dy down. */
export function lookAt(dx: number, dy: number): HeadPose {
  const yaw = clamp(Math.atan2(LOOK_DEPTH, dx), YAW_MIN, YAW_MAX);
  const pitch = clamp(Math.atan2(-dy, Math.hypot(dx, LOOK_DEPTH)), -PITCH_MAX, PITCH_MAX);
  return { yaw, pitch, tilt: 0 };
}

/** A point of the head (lateral toward the viewer's side, up, forward; in head radii) on screen: x forward, y DOWN, z toward the viewer. */
export function projectHead(h: HeadPose, lateral: number, up: number, forward: number): { x: number; y: number; z: number } {
  const cy = Math.cos(h.yaw);
  const sy = Math.sin(h.yaw);
  const cp = Math.cos(h.pitch);
  const sp = Math.sin(h.pitch);
  // forward f = (cy cp, sp, sy cp); lateral l = (-sy, 0, cy); up u = (-cy sp, cp, -sy sp)
  const X = lateral * -sy + up * -cy * sp + forward * cy * cp;
  const Y = up * cp + forward * sp;
  const Z = lateral * cy + up * -sy * sp + forward * sy * cp;
  const ct = Math.cos(h.tilt);
  const st = Math.sin(h.tilt);
  return { x: X * ct + Y * st, y: -(Y * ct - X * st), z: Z };
}

export interface HeadMotion {
  pose: HeadPose;
  from: HeadPose;
  to: HeadPose;
  /** ms timestamps. */
  t0: number;
  t1: number;
  holdUntil: number;
}

export function createHead(pose: HeadPose, now = 0): HeadMotion {
  return { pose: { ...pose }, from: { ...pose }, to: { ...pose }, t0: now, t1: now, holdUntil: now };
}

export function headDistance(a: HeadPose, b: HeadPose): number {
  return Math.hypot(a.yaw - b.yaw, a.pitch - b.pitch, (a.tilt - b.tilt) * 0.7);
}

/**
 * Asks the head to look at `target`. It starts a new jump only when it is not
 * mid-jump, its hold is over, and the target is more than `threshold` away
 * (small pointer moves do not twitch it). Returns true when a jump started.
 * `rand` in 0..1 varies the jump and the hold.
 */
export function aimHead(m: HeadMotion, target: HeadPose, now: number, rand: number, threshold = 0.2): boolean {
  if (now < m.t1 || now < m.holdUntil) return false;
  const d = headDistance(m.to, target);
  if (d < threshold) return false;
  m.from = { ...m.pose };
  m.to = { ...target };
  m.t0 = now;
  // Deliberate, never a twitch: it turns, and then it stares.
  m.t1 = now + 260 + Math.min(260, d * 130) + rand * 60;
  m.holdUntil = m.t1 + 900 + rand * 1300;
  return true;
}

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** Advances the head to `now`. Returns true while it is still turning. */
export function stepHead(m: HeadMotion, now: number): boolean {
  if (now >= m.t1) {
    m.pose = { ...m.to };
    return false;
  }
  const k = easeInOut(clamp((now - m.t0) / Math.max(1, m.t1 - m.t0), 0, 1));
  m.pose = {
    yaw: m.from.yaw + (m.to.yaw - m.from.yaw) * k,
    pitch: m.from.pitch + (m.to.pitch - m.from.pitch) * k,
    tilt: m.from.tilt + (m.to.tilt - m.from.tilt) * k,
  };
  return true;
}
