/**
 * The cassette's body motion, pure (no DOM).
 *
 * - The zero-g float: a slow drift of ~6 px and a roll of ±4° on a 16 s beat,
 *   with a little pitch and yaw so the edges catch the light. A pure function of
 *   time with a 32 s period, so the runner can hand it to the compositor as a
 *   looping Web Animation and still know where it is.
 * - The tilt toward the pointer (up to 12°), a spring with a touch of overshoot;
 *   jolts (play, pause, the tape's end) are kicks to the same spring.
 */

export const FLOAT_PERIOD_S = 32;
/** The resting 3D attitude (degrees): turned a little so its edges show. */
export const REST_TILT = { x: 9, y: -13 };
/** Largest pointer tilt (degrees) on top of the resting attitude. */
export const MAX_TILT = 12;

export interface FloatPose {
  /** Drift, CSS px. */
  x: number;
  y: number;
  /** Roll about the view axis, pitch, yaw: degrees (the roll excludes the authored base roll). */
  roll: number;
  pitch: number;
  yaw: number;
}

const TAU = Math.PI * 2;

/** The float at time `t` seconds. `amp` scales the drift (phone: smaller). Periodic in FLOAT_PERIOD_S. */
export function floatPose(t: number, amp = 1): FloatPose {
  const w = TAU / FLOAT_PERIOD_S; // harmonics of 1/32 s
  return {
    x: amp * (2.4 * Math.sin(w * t + 0.6) + 0.8 * Math.sin(3 * w * t + 2.1)),
    y: amp * (6 * Math.sin(2 * w * t) + 1.1 * Math.sin(5 * w * t + 0.4)),
    roll: 4 * Math.sin(2 * w * t + 1.3) + 0.6 * Math.sin(7 * w * t),
    pitch: 3 * Math.sin(w * t + 2.4) + 0.9 * Math.sin(4 * w * t + 0.7),
    yaw: 3.6 * Math.sin(3 * w * t + 0.2) + 1.2 * Math.sin(w * t + 4.0),
  };
}

export interface TiltState {
  /** Degrees about the X (pitch) and Y (yaw) axes, and a roll kick about Z. */
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** A small translation kick (px), for the jolts. */
  dy: number;
  vdy: number;
}

export function createTilt(): TiltState {
  return { x: REST_TILT.x, y: REST_TILT.y, z: 0, vx: 0, vy: 0, vz: 0, dy: 0, vdy: 0 };
}

function smoothstep(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/**
 * Where the pointer asks the cassette to turn: its face toward the pointer,
 * stronger the nearer it is (fully within ~1.3 cassette widths, nothing past ~3.4).
 * `dx`, `dy` = pointer minus the cassette's centre, CSS px; `size` = cassette width.
 */
export function tiltTarget(dx: number, dy: number, size: number, present: boolean): { x: number; y: number } {
  if (!present) return { x: REST_TILT.x, y: REST_TILT.y };
  const d = Math.hypot(dx, dy);
  const near = 1 - smoothstep(size * 1.3, size * 3.4, d);
  const reach = size * 1.1;
  const ux = Math.max(-1, Math.min(1, dx / reach));
  const uy = Math.max(-1, Math.min(1, dy / reach));
  // rotateY(+) turns the face to the right; rotateX(+) turns it up. Face the pointer.
  return {
    x: REST_TILT.x + near * (-uy * MAX_TILT - REST_TILT.x * 0.6),
    y: REST_TILT.y + near * (ux * MAX_TILT - REST_TILT.y * 0.6),
  };
}

/** Steps the tilt spring toward `target` (ζ ≈ 0.5: one soft overshoot). */
export function stepTilt(s: TiltState, target: { x: number; y: number }, dt: number): void {
  const w = 10;
  const c = 2 * 0.5 * w;
  s.vx += (w * w * (target.x - s.x) - c * s.vx) * dt;
  s.vy += (w * w * (target.y - s.y) - c * s.vy) * dt;
  s.x += s.vx * dt;
  s.y += s.vy * dt;
  // The kicks ring a little longer (ζ ≈ 0.22): a jolt, then a wobble that dies away.
  const wk = 16;
  const ck = 2 * 0.22 * wk;
  s.vz += (-wk * wk * s.z - ck * s.vz) * dt;
  s.z += s.vz * dt;
  s.vdy += (-wk * wk * s.dy - ck * s.vdy) * dt;
  s.dy += s.vdy * dt;
}

/** A jolt: `kind` sets its feel. */
export function kickTilt(s: TiltState, kind: "play" | "pause" | "end"): void {
  if (kind === "play") {
    s.vz -= 40;
    s.vdy -= 30;
  } else if (kind === "pause") {
    s.vz += 26;
    s.vdy += 18;
  } else {
    s.vz += 55;
    s.vx += 40;
    s.vdy += 26;
  }
}

/** True when the tilt has come to rest at `target` (the frame loop may stop). */
export function tiltSettled(s: TiltState, target: { x: number; y: number }): boolean {
  return (
    Math.abs(s.x - target.x) < 0.05 &&
    Math.abs(s.y - target.y) < 0.05 &&
    Math.abs(s.vx) + Math.abs(s.vy) < 0.2 &&
    Math.abs(s.z) < 0.02 &&
    Math.abs(s.vz) < 0.2 &&
    Math.abs(s.dy) < 0.02 &&
    Math.abs(s.vdy) < 0.2
  );
}

/** The link click's pop lasts this long (ms): out toward the viewer, then eased back. */
export const POP_MS = 520;

/**
 * The pop toward the viewer at `t` ms after the click, 0..1: a quick ease-out
 * rise (130 ms), then a damped return that settles through a small dip below rest, 0 at POP_MS.
 */
export function popEnvelope(t: number): number {
  if (t <= 0 || t >= POP_MS) return 0;
  if (t < 130) return 1 - (1 - t / 130) ** 3;
  const u = (t - 130) / (POP_MS - 130);
  const e = Math.cos(1.25 * Math.PI * u) * (1 - u) ** 1.5;
  return e < 0 ? e * 0.35 : e;
}

/** The window's flash at `t` ms after the click, 0..1: up in 70 ms, then dies away. */
export function flashEnvelope(t: number): number {
  if (t <= 0 || t >= POP_MS) return 0;
  return t < 70 ? t / 70 : Math.exp(-(t - 70) / 110);
}
