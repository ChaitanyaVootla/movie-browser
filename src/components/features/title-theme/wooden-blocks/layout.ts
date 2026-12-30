/** Where the row of blocks stands, and how far the picture steps aside for it (pure). All in css px of the hero. */
import { clamp, type Rect } from "../kit/geometry";
import { DEEP } from "./material";

/** Six blocks with their gaps, in blocks. */
export const ROW = 6.66;
/** In shares of the still: what of it is cut by its own left edge; the cowboy's left hand. */
const CUT = 0.036;
const COWBOY = 0.283;

/** How wide a block is, before the texts below have their say. */
const sizeFor = (width: number, height: number, phone: boolean, room: number): number => (phone ? clamp(room / ROW, 40, 51) : clamp(Math.min(width * 0.0555, height * 0.15), 52, 96));

/** The still, `natural` px wide where the page hangs it on the right: how it is made smaller and moved. */
export function aside(width: number, height: number, natural: number, left: number): { scale: number; shift: number } {
  const end = left + sizeFor(width, height, false, width) * ROW;
  const scale = clamp((width - end + 0.036 * natural) / natural, 0.86, 1);
  const wide = natural * scale;
  const start = width - wide;
  // Not enough room for all of them: it begins with the cowboy.
  if (start + CUT * wide >= end - 12) return { scale, shift: 0 };
  return { scale, shift: Math.max(0, Math.round(end + 10 - COWBOY * wide - start)) };
}

/** On a phone the still goes up by this much: the toys' faces stay clear of the blocks. */
export const LIFT = 20;

export interface Place {
  /** One block, css px. */
  u: number;
  /** Left end of the row, and the line it stands on. */
  left: number;
  foot: number;
  /** The eye: x, the horizon, focal length, height above the boards in blocks. */
  cam: readonly [number, number, number, number];
  /** Where the picture itself begins. */
  seam: number;
  whole: boolean;
  /** On a phone: where the picture ends and the lower step begins. */
  step: number;
}

export function placeFor(s: { width: number; height: number; phone: boolean; ink: Rect; still: Rect; texts: readonly Rect[] }): Place {
  const { width: W, height: H, phone, still } = s;
  const room = W - 2 * 14;
  const text = s.texts.reduce((m, r) => (r.top > s.ink.top ? Math.min(m, r.top) : m), H);
  let u = sizeFor(W, H, phone, room);
  const left = phone ? (W - u * ROW) / 2 : s.ink.left;
  const deck = { back: still.top + 0.583 * still.height, front: still.top + 0.785 * still.height };
  const foot = phone ? text - 12 : clamp(text - 12, deck.back + 0.2 * (deck.front - deck.back), deck.front - 6);
  if (!phone) u = Math.min(u, (foot - 72) / 2.12);
  const line = phone ? foot - 1.9 * u : still.top + 0.41 * still.height;
  const end = left + u * ROW;
  // A tall hero has the title so low that the toys look over the blocks.
  const over = foot - 2.3 * u >= still.top + 0.55 * still.height;
  const whole = !phone && (over || still.left + CUT * still.width >= end - 14);
  return {
    u, left, foot, whole, step: still.top + 0.955 * still.height,
    cam: [phone ? W * 0.5 : left + u * ROW * 1.08, line, u * DEEP, (foot - line) / u],
    seam: phone ? -1e3 : whole ? still.left + CUT * still.width : end + 4,
  };
}
