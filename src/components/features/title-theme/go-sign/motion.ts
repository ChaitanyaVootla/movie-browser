/** The sign leans on a letter, wobbles, gets twirled, and now and then slips. Pure. Angles in radians, lengths in sign heights. */
import { clamp, lerp, smoothstep, stepSpring, type Spring } from "../kit";

export type Phase = "leaning" | "twirl" | "crooked" | "rising";
export interface Sign {
  phase: Phase;
  t: number;
  /** Turn about its stick, on top of the rest pose. */
  yaw: Spring;
  /** Tipped away from the letter: 0 = touching it, only positive. */
  tip: number;
  tipV: number;
  /** 0 = standing, 1 = slid down crooked. */
  down: Spring;
  /** Set for the twirl: whether this one will slip. */
  slips: boolean;
}
export interface Pose {
  yaw: number;
  pitch: number;
  /** Positive = its top to the left, onto the letter. */
  roll: number;
  /** Of its middle, from where it leans. */
  dx: number;
  dy: number;
  /** Where the stick's end is off to the right, on the floor. */
  foot: number;
}
export const TWIRL = 1.55;
/** How far it falls over: the card's lower corner and the stick both on the pavement. */
const FALLEN = 0.62;
export const REST = { yaw: -0.3, pitch: 0.03, roll: 0.095 };
export const createSign = (): Sign => ({ phase: "leaning", t: 0, yaw: { x: 0, v: 0 }, tip: 0, tipV: 0, down: { x: 0, v: 0 }, slips: false });

/** Starts the twirl, or picks a fallen sign up. False when it is busy. */
export function twirl(s: Sign, slips: boolean): boolean {
  if (s.phase === "crooked") {
    Object.assign(s, { phase: "rising", t: 0 });
    return true;
  }
  if (s.phase !== "leaning") return false;
  Object.assign(s, { phase: "twirl", t: 0, slips, tipV: 0 });
  return true;
}
/** A push along the pavement: it twists on its stick and tips off the letter. */
export function nudge(s: Sign, push: number): void {
  if (s.phase !== "leaning") return;
  s.yaw.v = clamp(s.yaw.v + push * 2.4, -5, 5);
  s.tipV = clamp(s.tipV + Math.abs(push) * 0.85, 0, 0.52);
}

export function stepSign(s: Sign, dt: number): { moving: boolean; event: "landed" | "slipped" | null } {
  let event: "landed" | "slipped" | null = null;
  s.t += dt;
  if (s.phase === "twirl" && s.t >= TWIRL) {
    event = s.slips ? "slipped" : "landed";
    s.yaw = { x: 0, v: s.slips ? 1.2 : 2.9 };
    if (s.slips) Object.assign(s, { phase: "crooked", t: 0, tip: 0, down: { x: 0, v: 5 } });
    else Object.assign(s, { phase: "leaning", t: 0, tip: 0.01, tipV: 0.42 });
  } else if (s.phase === "rising" && s.down.x < 0.01 && Math.abs(s.down.v) < 0.05) Object.assign(s, { phase: "leaning", t: 0, down: { x: 0, v: 0 } });
  if (s.phase === "crooked") {
    stepSpring(s.down, 1.2, dt, 1.5, 0.3);
    if (s.down.x >= 1) {
      s.down.x = 1;
      s.down.v = s.down.v > 0.9 ? -s.down.v * 0.34 : 0; // the corner knocks on the pavement
    }
  }
  if (s.phase === "rising") stepSpring(s.down, 0, dt, 1.15, 0.9);
  if (s.phase !== "twirl") {
    stepSpring(s.yaw, 0, dt, 1.25, 0.15);
    if (s.tip > 0 || s.tipV > 0) {
      s.tipV -= 1.7 * dt;
      s.tip += s.tipV * dt;
      if (s.tip <= 0) {
        s.tip = 0;
        s.tipV = s.tipV < -0.12 ? -s.tipV * 0.42 : 0; // knocks on the letter
      }
    }
  }
  const swinging = Math.abs(s.yaw.x) > 0.006 || Math.abs(s.yaw.v) > 0.04;
  if (!swinging) s.yaw = { x: 0, v: 0 };
  const settling = s.phase === "crooked" ? s.down.x < 1 || s.down.v !== 0 : s.phase !== "leaning";
  return { moving: settling || swinging || s.tip > 0 || s.tipV > 0, event };
}

/** Slow into it, fast through the middle, caught at the end. */
const flick = (k: number): number => 0.35 * k + 0.65 * smoothstep(0, 1, k);

export function poseOf(s: Sign): Pose {
  if (s.phase !== "twirl") {
    const d = s.down.x;
    return { yaw: REST.yaw + s.yaw.x + d * 0.16, pitch: REST.pitch, roll: REST.roll - s.tip + d * FALLEN, dx: 0, dy: 0, foot: d * 0.74 };
  }
  // A dip, then up off the pavement: two turns about the stick and one head over heels, then the catch.
  const dip = smoothstep(0, 0.09, s.t) * (1 - smoothstep(0.1, 0.24, s.t));
  const k = clamp((s.t - 0.14) / (TWIRL - 0.2), 0, 1);
  const air = Math.sin(Math.PI * clamp((s.t - 0.14) / (TWIRL - 0.14), 0, 1));
  const turn = flick(k);
  const over = smoothstep(0.12, 0.8, k);
  const wobble = 1 - smoothstep(0, 0.25, s.t); // whatever it was doing when it was grabbed
  return {
    yaw: REST.yaw + turn * Math.PI * 4 + dip * 0.35 + s.yaw.x * wobble,
    pitch: REST.pitch + 0.26 * Math.sin(k * Math.PI * 2) * air,
    roll: lerp(REST.roll, REST.roll - Math.PI * 2, over) + dip * 0.06 - s.tip * wobble,
    dx: 0.2 * Math.sin(Math.PI * clamp(k * 1.02, 0, 1)) ** 0.7,
    dy: 0.045 * dip - 0.15 * air,
    foot: 0,
  };
}
