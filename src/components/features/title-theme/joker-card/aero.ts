/**
 * How a playing card falls: a quasi-steady thin-plate model in the card's plane
 * of motion, after Andersen, Pesavento & Wang ("Unsteady aerodynamics of
 * fluttering and tumbling plates", JFM 2005), reduced and tuned for the eye.
 *
 * The card is a plate whose chord is its long side. In its plane of motion it
 * has a horizontal velocity `u`, a vertical velocity `v` (screen: + down), a
 * chord angle `th` (0 = lying flat, PI/2 = on edge) and a pitch rate `om`.
 * Forces per unit mass, from the card's velocity relative to the air:
 * - drag, strong across the plate and weak along it: a flat card falls slowly,
 *   a card on edge falls fast ("slows when flat, speeds when on edge");
 * - lift from circulation: the translational part (angle of attack) makes it
 *   glide, the rotational part (Magnus-like, from `om`) makes a tumbling card
 *   slide sideways;
 * - a torque that turns the plate broadside to the flow (the Munk moment),
 *   rotational damping, and an autorotation drive that, when strong enough,
 *   carries the card over the top into a full tumble. The drive wanders slowly
 *   (`drive`), so one card flutters for a swoop or two (rocking side to side),
 *   catches, tumbles end over end while it slides, and stalls again.
 *
 * Pure: time and layout come in as arguments, randomness from a seeded `Rng`.
 */

export type Rng = () => number;

/** Mulberry32: small, fast, seedable. */
export function createRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (e0: number, e1: number, v: number) => {
  const t = clamp((v - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};

/** The air's constants for a card of length L (px). */
export interface Aero {
  L: number;
  /** Gravity, px/s^2. */
  g: number;
  /** Drag across and along the plate, 1/px. */
  kn: number;
  kc: number;
  /** Translational and rotational circulation (dimensionless). */
  ct: number;
  cr: number;
  /** Torques per unit inertia (dimensionless): broadside, damping (by speed, quadratic), autorotation. */
  km: number;
  kd: number;
  kd2: number;
  ka: number;
}

export type AeroTune = Partial<Pick<Aero, "ct" | "cr" | "km" | "kd" | "kd2" | "ka">>;

/**
 * Terminal speeds in card lengths per second: flat about 1.25 L/s, on edge about
 * 5 L/s. The time scale is a slow-motion one (several times slower than a real
 * card), so a fall takes 5 to 7 s across a hero and every turn reads.
 */
export function aeroFor(L: number, tune: AeroTune = {}): Aero {
  const g = 3.3 * L;
  const vFlat = 1.0 * L;
  const vEdge = 4.2 * L;
  return {
    L,
    g,
    kn: g / (vFlat * vFlat),
    kc: g / (vEdge * vEdge),
    ct: 0.6,
    cr: 0.18,
    km: 2.2,
    kd: 2.5,
    kd2: 0.08,
    ka: 2.4,
    ...tune,
  };
}

/** The plate in its plane of motion. */
export interface PlateState {
  /** Horizontal and vertical velocity, px/s (v + down, like the screen). */
  u: number;
  v: number;
  /** Chord angle (0 = flat, PI/2 = on edge) and its rate, rad and rad/s. */
  th: number;
  om: number;
  /** 0..1.5: how strongly it autorotates now (low: flutters; high: tumbles). */
  drive: number;
}

/** One step. Mutates `s`; dt in seconds; air velocity in screen px/s (y + down). */
export function stepPlate(s: PlateState, dt: number, a: Aero, airU: number, airV: number): void {
  const L = a.L;
  // Inside, y is up: the card's v (+ down) becomes -v.
  const wu = s.u - airU;
  const wv = -(s.v - airV);
  const c = Math.cos(s.th);
  const sn = Math.sin(s.th);
  const wc = wu * c + wv * sn; // along the chord
  const wn = -wu * sn + wv * c; // across it
  const w = Math.hypot(wu, wv) + 1e-6;
  // Drag. Normal n = (-sin, cos), chord = (cos, sin).
  const dn = -a.kn * Math.abs(wn) * wn;
  const dc = -a.kc * Math.abs(wc) * wc;
  let fx = dn * -sn + dc * c;
  let fy = dn * c + dc * sn;
  // Lift, Kutta-Joukowski for a body moving through still air: F = Gamma * (-wv, wu).
  // Translational: a plate gliding with its leading edge up gets lift up. Rotational: Magnus.
  const gamma = (-a.ct * wc * wn) / (w * L) + a.cr * s.om;
  fx += gamma * -wv;
  fy += gamma * wu;
  fy -= a.g;
  // Torques per unit inertia: broadside (Munk), damping, and the autorotation drive.
  const munk = (-a.km * wc * wn) / (L * L);
  const damp = (-a.kd * s.om * w) / L - a.kd2 * s.om * Math.abs(s.om);
  const auto = ((a.ka * s.drive * w * w) / (L * L)) * Math.tanh(s.om * 2);
  s.u += fx * dt;
  s.v -= fy * dt;
  s.om += (munk + damp + auto) * dt;
  s.th += s.om * dt;
}
