/**
 * The third go: the whole title is drawn back into the depth like a stretched band, held for a breath and let go. It
 * shoots out towards us, lands with a squash and swings a little. Pure: where every letter is at a time, and what that does to its rubber.
 */
import { smoothstep } from "../kit";

export interface Room {
  /** The free strip of the page (title units): nothing of ours is ever drawn beyond it. */
  left: number;
  right: number;
  /** How far up the ground goes back behind the title. */
  deep: number;
  /** The largest the title may come. */
  most: number;
}
export interface Pose {
  /** Size, and where the letter's middle and its feet are. */
  s: number;
  x: number;
  y: number;
}
export const BACK = 0.8;
export const HOLD = 0.26;
export const BAND_LASTS = 2.8;
const DEEPEST = 0.55;
const SWING = 2 * Math.PI * 1.75;
const LOSS = 2.2;
/** When it is home again after the shot. What is left of the swing then goes into the rubber. */
export const LANDS = BACK + HOLD + (1.5 * Math.PI) / SWING;
const AFTER = 0.3;

/** The title's size at a time: 1 at home, less in the depth, more when it comes at us. */
export function sizeAt(t: number, most: number): number {
  if (t <= 0 || t >= BAND_LASTS) return 1;
  if (t < BACK) return 1 - DEEPEST * (1 - (1 - t / BACK) ** 2.1);
  if (t < BACK + HOLD) return 1 - DEEPEST - 0.012 * Math.sin((t - BACK) * 74) * smoothstep(0, 0.1, t - BACK);
  const u = t - BACK - HOLD;
  const d = (t > LANDS ? AFTER : 1) * -DEEPEST * Math.exp(-LOSS * u) * Math.cos(SWING * u) * (1 - smoothstep(BAND_LASTS - BACK - HOLD - 0.7, BAND_LASTS - BACK - HOLD, u));
  // The first swing out reaches as far as the page has room.
  const first = DEEPEST * Math.exp(-LOSS * (Math.PI / SWING));
  return 1 + (d > 0 ? d * Math.min(1.35, (most - 1) / first) : d);
}

/** The middle of the word goes first and farthest. */
export function poseAt(t: number, mid: number, width: number, room: Room): Pose {
  const bow = 1 - ((mid / width) * 2 - 1) ** 2;
  const s0 = sizeAt(t - (1 - bow) * 0.018, room.most);
  const s = s0 < 1 ? 1 - (1 - s0) * (0.82 + 0.22 * bow) : s0;
  if (s0 === 1) return { s: 1, x: mid, y: 0 };
  // Out towards us it spreads into the free strip only.
  const eye = s0 > 1 ? Math.min(Math.max(width / 2, width - (room.right - width) / (s0 - 1)), Math.max(0, -room.left) / (s0 - 1)) : width * 0.55;
  const y = s0 < 1 ? -room.deep * ((1 - s0) / DEEPEST) : 0;
  return { s, x: eye + (mid - eye) * s0, y };
}
