/** Where the ink may be: round the title, off the tagline, and never on the woman in the picture. Pure; numbers in, numbers out. */
import type { Rect } from "../kit";
import { clamp } from "../kit/geometry";
import { FOOT, LOGO, type Bounds, type Vec } from "./space";

/** The figure in the still, in shares of the picture: hair to hem, umbrella handle to elbow. */
export const FIGURE = { u0: 0.372, u1: 0.598, v0: 0.2 } as const;

export interface InkRoom {
  /** Layer px per unit. */
  scale: number;
  /** The letters' box on the layer. */
  ink: Rect;
  /** What the canvas shows, in units. */
  view: Bounds;
  /** Her box in units (nothing outside the title's own band may enter it), or null. */
  figure: Bounds | null;
  /** The free strip over the title, and the room to its right (null = none). */
  strip: Bounds;
  beside: Bounds | null;
  /** She stands over the strip: between x0 and x1 only below y. */
  under: { x0: number; x1: number; y: number } | null;
  /** Far lightning on the layer: centre and radii, px. */
  glow: { x: number; y: number; rx: number; ry: number };
  phone: boolean;
}

export interface Measured {
  ink: Rect;
  width: number;
  /** The figure's box on the layer, px. */
  figure: { left: number; right: number; top: number; bottom: number } | null;
  /** Nothing above this (the navbar), nothing from here down (the tagline). */
  top: number;
  bottom: number;
  phone: boolean;
}

export function roomFor(m: Measured): InkRoom {
  const { ink, width, figure, phone } = m;
  const scale = ink.width / LOGO.w;
  const X = (x: number) => (x - ink.left) / scale;
  const Y = (y: number) => (y - ink.top) / scale;
  const right = ink.left + ink.width;
  const inkBottom = ink.top + ink.height;
  // She stands right of the title, behind it, or (narrow windows) over it.
  const sheIsRight = figure !== null && figure.left > right;
  const sheBlocksRight = figure !== null && !sheIsRight && figure.right > right;
  const x1 = Math.min(width, right + (sheBlocksRight ? 10 : 245 * scale), sheIsRight ? figure.left - 4 : Infinity);
  const view: Bounds = {
    x0: Math.max(X(0), -140),
    x1: X(x1),
    y0: Math.max(Y(m.top), -156),
    y1: Math.min(LOGO.h + 26, Y(m.bottom)),
  };
  const her = figure && { x0: X(figure.left), x1: X(figure.right), y0: Y(figure.top), y1: Y(figure.bottom) };
  const strip: Bounds = { x0: Math.max(view.x0 + 12, -26), x1: 500, y0: view.y0, y1: -8 };
  let under: InkRoom["under"] = null;
  if (her && her.y1 > view.y0 && her.x1 > 0 && her.x0 < 500) {
    if (-her.y1 > 24) under = { x0: her.x0 - 8, x1: her.x1 + 8, y: her.y1 + 4 };
    else if (her.x0 > 500 - her.x1) strip.x1 = her.x0 - 6;
    else strip.x0 = her.x1 + 6;
  }
  const beside = view.x1 - 500 > 60 ? { x0: 500, x1: view.x1, y0: view.y0, y1: view.y1 } : null;
  const glow =
    figure && figure.left < width * 0.3 && !phone
      ? { x: figure.right + (width - figure.right) * 0.62, y: 0, rx: (width - figure.right) * 0.56, ry: ink.top * 0.9 }
      : { x: (figure?.left ?? width * 0.5) * 0.36, y: ink.top * 0.35, rx: (figure?.left ?? width * 0.5) * 0.62, ry: inkBottom * 0.95 };
  return { scale, ink, view, figure: her, strip, beside, under, glow, phone };
}

/** Whether a point off the letters' own band would lie on her. */
export function onHer(room: InkRoom, x: number, y: number): boolean {
  const f = room.figure;
  if (!f || (y > -6 && y < FOOT + 22 && x < 506)) return false;
  return x > f.x0 && x < f.x1 && y > f.y0 && y < f.y1;
}

/** Keeps a point in view and off her: it slides to the nearer side. */
export function keepClear(room: InkRoom, p: Vec, margin = 10): Vec {
  const { view: v, figure: f } = room;
  let x = clamp(p.x, v.x0 + margin, v.x1 - margin);
  let y = clamp(p.y, v.y0 + margin, v.y1 - margin * 0.7);
  if (f && onHer(room, x, y)) {
    const [l, r, d] = [x - f.x0, f.x1 - x, y < 0 ? -y : Infinity];
    if (d <= Math.min(l, r)) y = -4;
    else x = clamp(l < r ? f.x0 - margin : f.x1 + margin, v.x0 + margin, v.x1 - margin);
    if (onHer(room, x, y)) y = -4;
  }
  return { x, y };
}
