/** How the necklace moves: a pendulum with a slow twist; the slip, the fall, the sinking, the return. Pure. */
import { clamp, smoothstep, stepPendulum, stepSpring, type Spring } from "../kit";

export type Phase = "hang" | "slip" | "fall" | "sink" | "gone" | "return";
export interface Necklace {
  phase: Phase;
  /** Seconds in the phase. */
  t: number;
  /** Angle of the chain, radians (positive = pendant to the right). */
  swing: Spring;
  /** The pendant's own turn about the chain. */
  yaw: Spring;
  /** The pendant's lean against the chain, and the bow of the chain: both lag behind. */
  lean: Spring;
  /** Slipping: the bail's shift, px. In free flight: the stone's middle relative to where it hangs. */
  x: number;
  y: number;
  vx: number;
  vy: number;
  spin: number;
  roll: number;
}
export const REST_YAW = -0.2;
/** From the stone's middle up to the chain, stone units. */
export const BAIL = 0.97;
export const createNecklace = (): Necklace => ({ phase: "hang", t: 0, swing: { x: 0, v: 0 }, yaw: { x: REST_YAW, v: 0 }, lean: { x: 0, v: 0 }, x: 0, y: 0, vx: 0, vy: 0, spin: 0, roll: 0 });

const to = (n: Necklace, phase: Phase): void => {
  n.phase = phase;
  n.t = 0;
};
/** A hand passing by: `near` 0..1, velocity in px/s. */
export function brush(n: Necklace, near: number, vx: number, dx: number): void {
  if (n.phase !== "hang" || near <= 0) return;
  n.swing.v = clamp(n.swing.v + clamp(vx / 900, -1.4, 1.4) * near * 0.5, -2.6, 2.6);
  // Less and less the further it has turned: edge-on it is only a line.
  const turned = (n.yaw.x - REST_YAW) * Math.sign(vx);
  n.yaw.v = clamp(n.yaw.v + clamp(vx / 700, -1.5, 1.5) * near * (dx > 0 ? 0.24 : 0.17) * clamp(1 - turned / 0.55, 0, 1), -0.85, 0.85);
}
export function slip(n: Necklace): boolean {
  if (n.phase !== "hang") return false;
  to(n, "slip");
  n.yaw.v += 0.4;
  return true;
}
export interface HeartRoom {
  /** Chain length and the way from the bail at rest down to the water for the pendant's middle, px. */
  drop: number;
  toWater: number;
  unit: number;
}
export const SLIP_S = 0.34;
export const SINK_S = 3.3;
export const GONE_S = 1.5;
export const RETURN_S = 1.6;

/** One step. Returns true while anything moves; `event` tells when it hits the water. */
export function stepNecklace(n: Necklace, dt: number, room: HeartRoom): { moving: boolean; splash: boolean } {
  n.t += dt;
  let splash = false;
  if (n.phase !== "sink" && n.phase !== "gone") stepSpring(n.yaw, REST_YAW, dt, 0.17, 0.28);
  if (n.phase === "hang" || n.phase === "return" || n.phase === "slip") {
    stepPendulum(n.swing, dt, room.drop + room.unit * 1.3, 2300, 0.85);
    stepSpring(n.lean, clamp(-n.swing.v * 0.09, -0.3, 0.3), dt, 1.9, 0.3);
    if (n.phase === "slip") {
      // The chain runs out over the end of the hook: a small give, then nothing holds it.
      n.y = room.unit * 0.16 * smoothstep(0, SLIP_S, n.t);
      n.x = room.unit * 0.1 * smoothstep(0.05, SLIP_S, n.t);
      if (n.t >= SLIP_S) {
        const arm = BAIL * room.unit;
        n.roll = n.swing.x + n.lean.x;
        n.x += Math.sin(n.swing.x) * room.drop + Math.sin(n.roll) * arm;
        n.y += Math.cos(n.swing.x) * room.drop + Math.cos(n.roll) * arm - room.drop - arm;
        n.vx = n.swing.v * room.drop * 0.7 + 14;
        n.vy = 40;
        n.spin = 0.7;
        to(n, "fall");
      }
    } else if (n.phase === "return" && n.t >= RETURN_S) to(n, "hang");
  } else if (n.phase === "fall") {
    n.vy += 1500 * dt;
    n.x += n.vx * dt;
    n.y += n.vy * dt;
    n.roll += n.spin * dt;
    n.yaw.x += 0.7 * dt;
    if (n.y >= room.toWater) {
      splash = true;
      n.vy = Math.min(n.vy, 300) * 0.4;
      n.vx *= 0.25;
      n.spin = -0.5;
      to(n, "sink");
    }
  } else if (n.phase === "sink") {
    // Water takes the speed at once; then it goes down slowly, turning.
    n.vy += (room.unit * 0.17 - n.vy) * (1 - Math.exp(-6 * dt));
    n.x += (n.vx + 5 * Math.sin(n.t * 1.9)) * dt;
    n.y += n.vy * dt;
    n.spin += (0.42 * Math.cos(n.t * 1.3) - n.spin) * (1 - Math.exp(-2 * dt));
    n.roll += n.spin * dt;
    n.yaw.x += 0.95 * Math.cos(n.t * 1.25) * dt;
    if (n.t >= SINK_S) to(n, "gone");
  } else if (n.t >= GONE_S) {
    const swing = { x: 0.1, v: 0.1 };
    Object.assign(n, createNecklace(), { phase: "return", swing, yaw: { x: REST_YAW - 0.7, v: 0.5 } });
  }
  const still = Math.abs(n.swing.x) < 0.0025 && Math.abs(n.swing.v) < 0.012 && Math.abs(n.yaw.x - REST_YAW) < 0.01 && Math.abs(n.yaw.v) < 0.012 && Math.abs(n.lean.v) < 0.01;
  return { moving: n.phase !== "hang" || !still, splash };
}
/** How deep it looks: 0 at the surface, 1 where it is lost. */
export const depthOf = (n: Necklace): number => (n.phase === "sink" ? clamp(n.t / SINK_S, 0, 1) : n.phase === "gone" ? 1 : 0);
/** The pendant's size and opacity on its way down and back. */
export function lookOf(n: Necklace): { scale: number; opacity: number; deep: number } {
  const d = depthOf(n);
  if (n.phase === "gone") return { scale: 0.4, opacity: 0, deep: 1 };
  if (n.phase === "return") return { scale: 1, opacity: smoothstep(0, RETURN_S * 0.8, n.t), deep: 0 };
  return { scale: 1 - 0.56 * d ** 0.8, opacity: 1 - smoothstep(0.62, 1, d), deep: n.phase === "sink" ? smoothstep(0, 0.3, n.t) : 0 };
}
