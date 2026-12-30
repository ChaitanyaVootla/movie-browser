/** Where arrows can hit the title, how long they are, and where the parachute comes down. Pure. */
import { clamp, type Circle, type LogoLedge, type Point, type Rect } from "../kit";

export interface Slot extends Point {
  /** Direction from the hole to the nock, radians (negative = up). */
  angle: number;
}
export interface ArrowScene {
  length: number;
  /** Half the shaft's thickness. */
  r: number;
  slots: Slot[];
  /** The canvas the stuck arrows are drawn on. */
  region: Rect;
  /** A fallen arrow is lost in the undergrowth here. */
  floor: number;
  chute: { x: number; from: number; to: number; size: number };
  width: number;
  height: number;
}
/** Solid places near the right end of the two lines of letters, as shares of the logo's ink box. */
const HITS = [
  { x: 0.982, y: 0.868, turn: 0 },
  { x: 0.968, y: 0.33, turn: 0.13 },
  { x: 0.945, y: 0.652, turn: -0.09 },
] as const;

/** The parachute falls through the dark between the title and Katniss: a share of the picture, clear of her face, bow and quiver. */
export const CHUTE_AT = 0.455;

/** `sky` = the x of that dark on screen. An arrow whose feathers would lie on a face stands steeper and is shorter. */
export function placeArrows(l: LogoLedge, size: number, sky = l.width * 0.64, faces: readonly Circle[] = []): ArrowScene {
  const usual = arrowsAt(l, size, sky, -0.5);
  const on = faces.some((f) => usual.slots.some((s) => [0.7, 0.85, 1].some((k) => Math.hypot(s.x + Math.cos(s.angle) * k * usual.length - f.x, s.y + Math.sin(s.angle) * k * usual.length - f.y) < f.r + 14)));
  return on ? arrowsAt(l, size * 0.84, sky, -0.92) : usual;
}
function arrowsAt(l: LogoLedge, size: number, sky: number, desk: number): ArrowScene {
  const ink = l.ink ?? { left: l.width * 0.034, top: l.height * 0.27, width: l.width * 0.347, height: l.height * 0.33 };
  const length = l.phone ? 104 * size : clamp(l.height * 0.48 * size, 170, 380);
  const r = l.phone ? length * 0.0185 : length * 0.0142;
  const lean = l.phone ? -0.92 : desk;
  const slots = HITS.map((h) => ({ x: ink.left + ink.width * h.x, y: ink.top + ink.height * h.y, angle: lean + h.turn * (l.phone ? 0.5 : 1) }));
  const reach = length * 1.04;
  const left = ink.left + ink.width * 0.9;
  const top = Math.max(0, Math.min(...slots.map((s) => s.y + Math.sin(s.angle) * reach)) - r * 12);
  const right = Math.min(l.width, Math.max(...slots.map((s) => s.x + Math.cos(s.angle) * reach)) + r * 10);
  const bottom = Math.min(l.height, ink.top + ink.height + length * 0.36);
  return {
    length,
    r,
    slots,
    region: { left, top, width: right - left, height: bottom - top },
    floor: l.height * (l.phone ? 0.8 : 0.93),
    chute: l.phone ? { x: sky, from: -30, to: l.height * 0.3, size: 15 } : { x: sky, from: -56, to: l.height * 0.5, size: 27 },
    width: l.width,
    height: l.height,
  };
}
