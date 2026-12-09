/**
 * The cassette's tape transport, pure (no DOM): how full each reel is, how fast
 * each turns, and how the motor, the scroll "wind" and the tape's ends move it.
 *
 * Units: the cassette is 100 units wide (a real one is ~100 mm), so a unit is
 * ~1 mm. The tape is one number, `p`: the share of it wound on the take-up
 * (right) reel. A pack's area grows with the tape on it, so its radius is
 * sqrt(hub² + p·(full² − hub²)), and with one tape speed for both reels each
 * turns at ω = tape speed / its radius: the emptier reel spins faster.
 *
 * Play is a forward motor; play/pause starts with a little jerk (the motor
 * overshoots) and stops with a settle (the tape springs back a hair). Scroll is
 * fast-forward / rewind layered on top: it spins up fast and coasts down. At
 * either end of the tape the reels stop dead (a thunk the runner shows).
 */

/** Cassette face: 100 × 63.8 units (a real one is 100.4 × 63.8 mm). */
export const FACE_W = 100;
export const FACE_H = 63.8;
/** Reel centres (42.5 mm apart, as in a real cassette). */
export const HUB_LEFT = { x: 28.75, y: 30.5 };
export const HUB_RIGHT = { x: 71.25, y: 30.5 };
/** The white hub's outer radius: the radius of an empty reel. */
export const HUB_R = 5.8;
/** The hole in the hub (you can see through it). */
export const HUB_HOLE_R = 3.3;
/** A full reel's pack radius. */
export const FULL_R = 22.5;

/**
 * Tape length in units per unit of `p` (a short, "visual" tape): at play speed
 * the take-up reel at p = 0.35 turns once in ~3 s, and one side plays in ~6 min.
 */
export const TAPE_K = 11000;
/** Play speed, share of the tape per second (one side in 6 minutes). */
export const V_PLAY = 1 / 360;
/** Fastest fast-forward / rewind the scroll may ask for (share per second). */
export const V_WIND_MAX = 1.4;
/** Share of the tape wound per CSS pixel scrolled (the hero scrolled away ≈ a third of the tape). */
export const WIND_PER_PX = 0.35 / 520;
/** Auto-rewind speed after the tape has played to its end. */
const V_REWIND = 0.32;

export function clamp01(x: number): number {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}

/** Radius of a pack holding share `f` of the tape. */
export function packRadius(f: number): number {
  return Math.sqrt(HUB_R * HUB_R + clamp01(f) * (FULL_R * FULL_R - HUB_R * HUB_R));
}

/** Angular speed (rad/s) of a reel of radius `r` at tape speed `v` (share/s). Positive = clockwise on screen. */
export function reelOmega(v: number, r: number): number {
  // Forward tape motion turns both reels counter-clockwise (seen from side A).
  return (-v * TAPE_K) / r;
}

export interface Transport {
  /** Share of the tape on the take-up (right) reel, 0..1. */
  p: number;
  /** The motor's tape speed (share/s) and its rate of change (second order: jerk and settle). */
  vm: number;
  am: number;
  /** The wind's tape speed (scroll fast-forward / rewind, share/s). */
  vw: number;
  /** The scroll's wish for the wind, decays when the scroll stops. */
  windTarget: number;
  playing: boolean;
  /** At the end of the tape: waiting, then rewinding to the start. */
  ended: number | null;
  rewinding: boolean;
  /** Reel angles (rad, clockwise positive). */
  angleL: number;
  angleR: number;
}

export function createTransport(start: number, playing = true): Transport {
  return {
    p: clamp01(start),
    vm: playing ? V_PLAY : 0,
    am: 0,
    vw: 0,
    windTarget: 0,
    playing,
    ended: null,
    rewinding: false,
    angleL: 0.4,
    angleR: 1.3,
  };
}

/** Total tape speed (share/s). */
export function tapeSpeed(t: Transport): number {
  return t.vm + t.vw;
}

/** Each reel's angular speed in turns per second (absolute), for the motion blur. */
export function reelTurnsPerSecond(t: Transport): { left: number; right: number } {
  const v = tapeSpeed(t);
  return {
    left: Math.abs(reelOmega(v, packRadius(1 - t.p))) / (2 * Math.PI),
    right: Math.abs(reelOmega(v, packRadius(t.p))) / (2 * Math.PI),
  };
}

/** Play / pause. Starting kicks the motor (a little jerk); stopping lets it settle. */
export function togglePlay(t: Transport): boolean {
  t.rewinding = false;
  t.ended = null;
  t.playing = !t.playing;
  if (t.playing) {
    if (t.p >= 0.999) t.p = 0.999;
    t.am += V_PLAY * 34; // the capstan grabs: a jerk forward
  } else {
    t.am -= t.vm * 6; // the brake bites
  }
  return t.playing;
}

/** The scroll moved by `dy` CSS px over `dtMs`: down = fast-forward, up = rewind. */
export function scrollWind(t: Transport, dy: number, dtMs: number): void {
  if (dy === 0) return;
  const v = (dy * WIND_PER_PX) / Math.max(16, dtMs) * 1000;
  const next = Math.max(-V_WIND_MAX, Math.min(V_WIND_MAX, v));
  // A burst of wheel ticks: keep the strongest recent wish (it decays in stepTransport).
  if (Math.sign(next) !== Math.sign(t.windTarget) || Math.abs(next) > Math.abs(t.windTarget)) t.windTarget = next;
  else t.windTarget += (next - t.windTarget) * 0.5;
  t.rewinding = false;
  t.ended = null;
}

export type TransportEvent = "end" | "start" | null;

/**
 * Advances the transport by `dt` seconds at time `now` (ms). Returns "end" when
 * the tape hit one of its ends this step (the runner jolts the cassette) and
 * "start" when it began playing again after an auto-rewind.
 */
export function stepTransport(t: Transport, dt: number, now: number): TransportEvent {
  let event: TransportEvent = null;
  // After the tape played out: a beat, then rewind to the start, then play.
  if (t.ended !== null && !t.rewinding && now - t.ended > 1500) {
    t.rewinding = true;
    t.windTarget = -V_REWIND;
  }
  if (t.rewinding) t.windTarget = -V_REWIND;

  // Motor: underdamped (ζ ≈ 0.32), so it overshoots a little on start and rocks back on stop.
  const w0 = 17;
  const zeta = 0.32;
  const target = t.playing ? V_PLAY : 0;
  t.am += (w0 * w0 * (target - t.vm) - 2 * zeta * w0 * t.am) * dt;
  t.vm += t.am * dt;

  // Wind: spins up fast, coasts down; the scroll's wish fades in ~0.12 s.
  const tau = Math.abs(t.windTarget) > Math.abs(t.vw) ? 0.07 : 0.26;
  t.vw += (t.windTarget - t.vw) * (1 - Math.exp(-dt / tau));
  if (!t.rewinding) t.windTarget *= Math.exp(-dt / 0.12);
  if (Math.abs(t.windTarget) < 1e-4) t.windTarget = 0;
  // Below a twentieth of play speed the wind is invisible: stop it (lets the loop rest).
  if (Math.abs(t.vw) < V_PLAY * 0.05 && t.windTarget === 0) t.vw = 0;

  const v = t.vm + t.vw;
  let p = t.p + v * dt;
  if (p >= 1 && v > 0) {
    p = 1;
    event = "end";
    t.vw = 0;
    t.windTarget = 0;
    t.vm = 0;
    t.am = -V_PLAY * 8; // a small bounce back off the leader
    if (t.playing) {
      t.playing = false;
      t.ended = now;
    }
  } else if (p <= 0 && v < 0) {
    p = 0;
    event = "end";
    t.vw = 0;
    t.windTarget = 0;
    t.vm = 0;
    t.am = V_PLAY * 8;
    if (t.rewinding) {
      t.rewinding = false;
      t.ended = null;
      t.playing = true;
      t.am += V_PLAY * 34;
      event = "start";
    }
  }
  const vEff = (p - t.p) / Math.max(1e-6, dt);
  t.p = p;
  t.angleL += reelOmega(vEff, packRadius(1 - p)) * dt;
  t.angleR += reelOmega(vEff, packRadius(p)) * dt;
  // Keep the angles small (precision over a long visit).
  const TAU = Math.PI * 2;
  if (Math.abs(t.angleL) > 1e4) t.angleL %= TAU;
  if (Math.abs(t.angleR) > 1e4) t.angleR %= TAU;
  return event;
}

/** True when nothing is changing but steady play (or a settled pause): the frame loop can hand over to CSS. */
export function transportSettled(t: Transport): boolean {
  if (t.rewinding || t.windTarget !== 0 || t.vw !== 0) return false;
  const target = t.playing ? V_PLAY : 0;
  return Math.abs(t.vm - target) < V_PLAY * 0.01 && Math.abs(t.am) < V_PLAY * 0.05;
}

/** Ends the motor's transient exactly at its target (before handing the spin to CSS). */
export function settleTransport(t: Transport): void {
  t.vm = t.playing ? V_PLAY : 0;
  t.am = 0;
}
