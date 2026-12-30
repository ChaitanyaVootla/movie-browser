/** Time helpers and the wingbeat. Pure. */
import { clamp, lerp } from "../kit/geometry";
import { FOLDED, mixWing, type WingPose } from "./pose";

/** 0..1 with rest at both ends (how a limb goes from here to there). */
export const jerk = (t: number): number => {
  const x = clamp(t, 0, 1);
  return x * x * x * (10 - 15 * x + 6 * x * x);
};

/** Value along keys [time, value], resting at each key. */
export function keyed(t: number, keys: readonly (readonly [number, number])[]): number {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t1, v1] = keys[i];
    if (t < t1) {
      const [t0, v0] = keys[i - 1];
      return lerp(v0, v1, jerk((t - t0) / (t1 - t0)));
    }
  }
  return keys[keys.length - 1][1];
}

/** Up in `rise`, stays, gone in `fall`; 0 outside from..to. */
export const pulse = (t: number, from: number, to: number, rise: number, fall: number): number =>
  t <= from || t >= to ? 0 : Math.min(jerk((t - from) / rise), jerk((to - t) / fall));

/** Share of a beat that is the downstroke: slow and deep; the upstroke is a quick fold. */
export const DOWN = 0.57;
export const GLIDE: Readonly<WingPose> = { stroke: 0.16, sweep: 0.02, twist: 0.02, flex: 0.1, hand: 0.05, bend: 0.32, spread: 0.92 };

/** One wing at `phase` of a beat (0 = top). `amp` 0 = gliding, 1 = full, up to 1.3 for the heavy ones at take-off. */
export function beat(phase: number, amp: number): WingPose {
  const p = phase - Math.floor(phase);
  const [top, low] = [0.3 + 0.82 * amp, 0.12 - 0.92 * amp];
  let w: WingPose;
  if (p < DOWN) {
    const k = p / DOWN;
    const e = 0.5 - 0.5 * Math.cos(Math.PI * k ** 0.92);
    const push = Math.sin(Math.PI * k) ** 0.8;
    // The hand trails the arm, the tips bow up under the load.
    w = { stroke: lerp(top, low, e), sweep: lerp(-0.16, 0.34, e), twist: -0.24 * push, flex: 0.04 + 0.12 * (1 - push), hand: 0.42 * push - 0.18 * k ** 4, bend: 0.12 + 0.72 * push, spread: 1 };
  } else {
    const k = (p - DOWN) / (1 - DOWN);
    const e = 0.5 - 0.5 * Math.cos(Math.PI * k);
    const lift = Math.sin(Math.PI * k ** 0.85);
    // Wrists lead, hands hang and close.
    w = { stroke: lerp(low, top, e), sweep: lerp(0.34, -0.16, e) - 0.22 * lift, twist: 0.32 * lift, flex: 0.16 * (1 - k) + 0.04 + 0.52 * lift, hand: -0.18 * (1 - k) - 0.85 * lift, bend: 0.12 - 0.34 * lift, spread: 1 - 0.62 * lift };
  }
  return amp >= 1 ? w : mixWing(GLIDE, w, clamp(amp * 1.25, 0, 1));
}

/** How the trunk rides the beat: -1 low (start of the downstroke) .. 1 high. */
export const ride = (phase: number): number => -Math.cos((phase - 0.1) * Math.PI * 2);

/** From folded (0) to `open` (1): the wrist leads out, then the arm lifts, then the fan spreads. */
export function unfold(open: WingPose, k: number): WingPose {
  if (k <= 0) return { ...FOLDED };
  if (k >= 1) return open;
  const w = mixWing(FOLDED, open, k);
  w.flex = lerp(1, open.flex, jerk(k * 1.15));
  w.spread = open.spread * jerk((k - 0.25) / 0.75);
  return w;
}

export interface Beat {
  t0: number;
  ms: number;
  amp: number;
}

/** Phase and strength at `t` in a row of beats; between and after them he glides. */
export function beatAt(beats: readonly Beat[], t: number): { phase: number; amp: number } {
  for (let i = 0; i < beats.length; i++) {
    const b = beats[i];
    if (t < b.t0 || t >= b.t0 + b.ms) continue;
    const phase = (t - b.t0) / b.ms;
    const [last, next] = [beats[i - 1], beats[i + 1]];
    const before = last && b.t0 - last.t0 - last.ms < 1 ? last.amp : 0;
    const after = next && next.t0 - b.t0 - b.ms < 1 ? next.amp : 0;
    return { phase, amp: b.amp * Math.min(before ? 1 : jerk(phase / 0.3), after ? 1 : jerk((1 - phase) / 0.35)) + (before ? (before - b.amp) * (1 - jerk(phase * 2)) : 0) };
  }
  return { phase: 0, amp: 0 };
}
