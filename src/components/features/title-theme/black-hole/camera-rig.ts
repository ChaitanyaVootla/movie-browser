/**
 * The black hole's camera rig: what the visitor's pointer, finger, phone tilt
 * and scroll ask of the camera, and the springs that carry the camera there.
 * Pure (no DOM), so it is unit-tested; black-hole-canvas.tsx feeds it events.
 *
 * The camera stays a real observer at r0 = 50 rs looking at the hole; the
 * renderer re-traces every frame from wherever the rig puts it:
 * - elevation: height above the disk plane. Going below 0 shows the disk's
 *   underside and flips which way the lensed far side arcs (the film's flyby).
 * - azimuth: the orbit around the spin axis. The disk is axisymmetric, so what
 *   changes is its turbulence and, behind it, the lensed starfield sweeping
 *   round the Einstein ring.
 * - zoom: a narrower field of view ("leaning in"), not a dolly: the geodesic
 *   tables are integrated for one camera distance.
 * - timeRate: how fast the disk's turbulence evolves. Pressing and holding
 *   slows it, the film's "time runs slower near Gargantua".
 */

export interface CameraPose {
  elevationDeg: number;
  azimuthDeg: number;
  rollDeg: number;
  zoom: number;
  timeRate: number;
}

export interface RigInput {
  /** Authored camera elevation (the look's `tilt`). */
  tilt: number;
  /** Authored roll of the image. */
  roll: number;
  /** Largest azimuth swing the pointer asks for, degrees (0 = no orbit). */
  orbit: number;
  /**
   * Pointer offset from the hole's centre, -1..1 out to the hero's visible
   * edge on each side; null when the pointer is not over the hero.
   */
  pointer: { x: number; y: number } | null;
  /** Extra azimuth from a horizontal finger drag or the phone's tilt, degrees. */
  extraAzimuth: number;
  /** Extra elevation from the phone's tilt, degrees. */
  extraElevation: number;
  /** 0 = hero at the top, 1 = scrolled a hero's height away. */
  scroll: number;
  /** True while the visitor holds a press on the hero (falling in). */
  falling: boolean;
}

export const ELEVATION_MIN = -14;
export const ELEVATION_MAX = 26;
/** Pointer at the hero's top / bottom edge moves the camera this far. */
const POINTER_ELEVATION = 18;
const POINTER_ROLL = 5;
/** Degrees of climb per degree of orbit (the orbit's tilt). */
const ORBIT_CLIMB = 0.24;
/** Scrolling away lifts the camera over the disk and pulls back. */
const SCROLL_ELEVATION = 22;
const SCROLL_ZOOM = 0.22;
const FALL_ZOOM = 2.3;
const FALL_TIME_RATE = 0.18;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
/** Soft saturation: linear near 0, levels off toward ±1. */
const soft = (v: number) => Math.tanh(v * 1.1);

/** The pose the inputs ask for. With no input it is exactly the authored pose. */
export function targetPose(input: RigInput): CameraPose {
  const px = input.pointer ? soft(input.pointer.x) : 0;
  const py = input.pointer ? soft(input.pointer.y) : 0;
  const scroll = clamp(input.scroll, 0, 1);
  // Pointer above the hole (py < 0) looks down from higher up; below it dips
  // under the disk plane.
  const azimuth = px * input.orbit + input.extraAzimuth;
  // The orbit runs on a tilted great circle, not round the spin axis alone:
  // swinging right climbs over the disk, left dips under it. Round the axis
  // alone an axisymmetric disk would only slide its turbulence.
  const elevation = clamp(
    input.tilt - py * POINTER_ELEVATION + azimuth * ORBIT_CLIMB + input.extraElevation + scroll * SCROLL_ELEVATION,
    ELEVATION_MIN,
    ELEVATION_MAX
  );
  return {
    elevationDeg: elevation,
    azimuthDeg: azimuth,
    rollDeg: input.roll + px * POINTER_ROLL * Math.sign(input.orbit),
    zoom: (input.falling ? FALL_ZOOM : 1) * (1 - SCROLL_ZOOM * scroll),
    timeRate: input.falling ? FALL_TIME_RATE : 1,
  };
}

export type PoseKey = keyof CameraPose;
export const POSE_KEYS: readonly PoseKey[] = ["elevationDeg", "azimuthDeg", "rollDeg", "zoom", "timeRate"];

/**
 * Spring constants per channel: stiffness (1/s²) and damping ratio. Slightly
 * under-damped camera angles overshoot a touch and settle, like a camera on a
 * rig; the fall-in is slow and heavy, the release slower still.
 */
const SPRING: Record<PoseKey, { k: number; zeta: number }> = {
  elevationDeg: { k: 26, zeta: 0.72 },
  azimuthDeg: { k: 22, zeta: 0.72 },
  rollDeg: { k: 18, zeta: 0.8 },
  zoom: { k: 9, zeta: 0.9 },
  timeRate: { k: 6, zeta: 1 },
};

export interface RigState {
  pose: CameraPose;
  velocity: CameraPose;
}

export function restingRig(pose: CameraPose): RigState {
  return { pose: { ...pose }, velocity: { elevationDeg: 0, azimuthDeg: 0, rollDeg: 0, zoom: 0, timeRate: 0 } };
}

/**
 * Advances every channel toward the target by dt seconds (semi-implicit Euler,
 * sub-stepped so a long frame never explodes). Mutates and returns `state`.
 */
export function stepRig(state: RigState, target: CameraPose, dt: number): RigState {
  const total = clamp(dt, 0, 0.1);
  const steps = Math.max(1, Math.ceil(total / (1 / 120)));
  const h = total / steps;
  for (const key of POSE_KEYS) {
    const { k, zeta } = SPRING[key];
    const c = 2 * zeta * Math.sqrt(k);
    let x = state.pose[key];
    let v = state.velocity[key];
    for (let i = 0; i < steps; i++) {
      v += (k * (target[key] - x) - c * v) * h;
      x += v * h;
    }
    state.pose[key] = x;
    state.velocity[key] = v;
  }
  return state;
}

/** True when the camera has settled on the target (nothing left to animate). */
export function rigAtRest(state: RigState, target: CameraPose): boolean {
  const near = (a: number, b: number, eps: number) => Math.abs(a - b) < eps;
  return (
    near(state.pose.elevationDeg, target.elevationDeg, 0.02) &&
    near(state.pose.azimuthDeg, target.azimuthDeg, 0.02) &&
    near(state.pose.rollDeg, target.rollDeg, 0.02) &&
    near(state.pose.zoom, target.zoom, 0.001) &&
    near(state.pose.timeRate, target.timeRate, 0.002) &&
    POSE_KEYS.every((key) => Math.abs(state.velocity[key]) < 0.02)
  );
}

/** How fast the camera is moving, in degrees per second (zoom counted as 30°). */
export function rigSpeed(state: RigState): number {
  const v = state.velocity;
  return Math.abs(v.elevationDeg) + Math.abs(v.azimuthDeg) + Math.abs(v.rollDeg) + Math.abs(v.zoom) * 30;
}

/**
 * Phone tilt as camera offsets. The neutral attitude is whatever the visitor
 * holds: `base` follows the reading slowly (time constant `TILT_RECENTER_S`),
 * so only a deliberate tilt moves the camera, and it drifts home when held.
 */
export const TILT_RECENTER_S = 3.5;
const TILT_AZIMUTH_PER_DEG = 1.4;
const TILT_ELEVATION_PER_DEG = 0.6;
const TILT_MAX_AZIMUTH = 40;
const TILT_MAX_ELEVATION = 12;

export interface TiltState {
  base: { beta: number; gamma: number } | null;
}

export function tiltOffsets(
  state: TiltState,
  beta: number,
  gamma: number,
  dt: number
): { azimuth: number; elevation: number } {
  if (!state.base) state.base = { beta, gamma };
  const a = 1 - Math.exp(-clamp(dt, 0, 1) / TILT_RECENTER_S);
  state.base.beta += (beta - state.base.beta) * a;
  state.base.gamma += (gamma - state.base.gamma) * a;
  return {
    azimuth: clamp((gamma - state.base.gamma) * TILT_AZIMUTH_PER_DEG, -TILT_MAX_AZIMUTH, TILT_MAX_AZIMUTH),
    elevation: clamp((state.base.beta - beta) * TILT_ELEVATION_PER_DEG, -TILT_MAX_ELEVATION, TILT_MAX_ELEVATION),
  };
}

/** A horizontal finger drag (css px) as azimuth, at most ±`orbit` degrees. */
export function dragAzimuth(dxPx: number, widthPx: number, orbit: number): number {
  if (widthPx <= 0) return 0;
  return soft((dxPx / widthPx) * 1.6) * orbit;
}
