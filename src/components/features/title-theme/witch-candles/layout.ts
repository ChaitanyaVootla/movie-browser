/** Where the five candles stand (stone units: y up, z toward us) and how that lands on the page. Pure. */
import type { Rect } from "../kit";

export interface Candle {
  x: number;
  z: number;
  /** Radius and height of the wax. */
  r: number;
  h: number;
}
/** Back tall one, left, right taper, the stub in front, far right. */
export const CANDLES: readonly Candle[] = [
  { x: -0.07, z: -0.16, r: 0.108, h: 0.84 },
  { x: -0.36, z: 0.03, r: 0.122, h: 0.5 },
  { x: 0.2, z: -0.1, r: 0.082, h: 0.63 },
  { x: 0.07, z: 0.2, r: 0.13, h: 0.25 },
  { x: 0.46, z: 0.07, r: 0.104, h: 0.38 },
];
/** The eye looks down on the stone by this much (radians). */
export const TILT = 0.2;
const C = Math.cos(TILT), S = Math.sin(TILT);
/** Height of the wick's end over the wax. */
export const WICK = 0.05;
export const FLAME = 0.2;
/** What the group takes up, in stone units on the page: left, right, up, down from its middle. */
export const SPAN = { left: 0.66, right: 0.74, up: 1.09, down: 0.21 };
export const ASPECT = (SPAN.left + SPAN.right) / (SPAN.up + SPAN.down);

/** A place on the stone, as px right of and above the group's middle for `unit` px. */
export const onPage = (x: number, y: number, z: number, unit: number): { x: number; y: number } => ({ x: x * unit, y: (y * C - z * S) * unit });

export interface Group {
  unit: number;
  /** The group's middle, in the canvas (px from its corner, y down). */
  x: number;
  y: number;
  /** The wicks' ends in the canvas. */
  wicks: { x: number; y: number }[];
  /** How high smoke and feathers may go, and how much fog lies there (1 = all): less on a phone, where her face is above and the letters below. */
  air: number;
  fog: number;
}
export function groupIn(body: Rect, stage: Rect, phone = false): Group {
  const unit = body.height / (SPAN.up + SPAN.down);
  const x = body.left - stage.left + SPAN.left * unit, y = body.top - stage.top + SPAN.up * unit;
  const wicks = CANDLES.map((c) => {
    const p = onPage(c.x + 0.012, c.h + WICK, c.z, unit);
    return { x: x + p.x, y: y - p.y };
  });
  return { unit, x, y, wicks, air: phone ? 0.36 : 1, fog: phone ? 0.2 : 1 };
}
