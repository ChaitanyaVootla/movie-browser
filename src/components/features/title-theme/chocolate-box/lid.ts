/** The lid: shut on the box, or leaning behind it, and the way between. Pure. */
import { clamp } from "../kit";
import type { Room } from "./layout";
import { about, mul, setPose, spin, type Pose, type V3 } from "./solid";
import { LID } from "./sorts";

export interface Lid {
  /** 0 shut, 1 leaning behind the box (or out of the picture). */
  u: number;
  going: "open" | "shut" | null;
  /** Seconds on its way. */
  t: number;
  /** How far it still rocks where it has come to rest, and since when. */
  rock: number;
  since: number;
}
export const newLid = (): Lid => ({ u: 0, going: null, t: 0, rock: 0, since: 9 });

const [OPENS, SHUTS] = [1.05, 0.66];
const ease = (t: number) => t * t * t * (t * (6 * t - 15) + 10);

/** One step. Says when it has just come to rest: open or shut. */
export function stepLid(l: Lid, dt: number): "open" | "shut" | null {
  l.since += dt;
  if (!l.going) return null;
  l.t += dt;
  const t = clamp(l.t / (l.going === "open" ? OPENS : SHUTS), 0, 1);
  // Lifted off with care, but it falls by its own weight.
  l.u = l.going === "open" ? ease(t) : 1 - (0.35 * t + 0.65 * t * t);
  if (t < 1) return null;
  const done = l.going;
  l.u = done === "open" ? 1 : 0;
  l.going = null;
  l.rock = done === "open" ? 0.05 : 0.045;
  l.since = 0;
  return done;
}
export const lidRests = (l: Lid): boolean => !l.going && l.since > 1.1;

/** Where it is: over the box, up and back, down on its long edge. */
export function lidPose(l: Lid, room: Room, into: Pose): void {
  const { x, z, lean, yaw } = room.lid;
  const u = l.u;
  const rocking = l.since < 1.2 ? l.rock * Math.exp(-l.since * 5) * Math.abs(Math.sin(l.since * 13)) : 0;
  const open: V3 = room.gone ?? [x, LID.z * Math.sin(lean) + 0.01, z - LID.z * Math.cos(lean) * 0.35];
  const shut: V3 = [0, LID.over + (u === 0 ? rocking * 1.2 : 0), 0];
  const over: V3 = room.gone ? [room.gone[0] * 0.12, 2.6, -0.6] : [x * 0.3, 3.1, -0.9];
  const [a, b, c] = [(1 - u) ** 2, 2 * u * (1 - u), u * u];
  const at: V3 = [a * shut[0] + b * over[0] + c * open[0], a * shut[1] + b * over[1] + c * open[1], a * shut[2] + b * over[2] + c * open[2]];
  const tip = lean * clamp((u - 0.12) / 0.88, 0, 1) ** 1.25 - (u === 1 ? rocking : 0);
  const q = mul(about(1, room.yaw + yaw * u), about(0, tip));
  setPose(into, spin(about(1, room.yaw), at), q);
}
