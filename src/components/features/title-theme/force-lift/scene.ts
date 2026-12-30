/** Where everything is, from the measured hero. Pure. */
import { clamp, fromPicture, type PictureView, type Rect } from "../kit";
import type { Flat } from "./flat";
import { FIGURES_LEFT, FOOT, HORIZON, SIZE } from "./picture-shape";

export interface Scene {
  view: PictureView;
  ink: Rect;
  flat: Flat;
  /** Letter height over 84. */
  unit: number;
  room: number;
  text: [number, number, number, number];
  /** Boxes of the page's own text and buttons: nothing is picked up there. */
  busy: Rect[];
  phone: boolean;
  hide: boolean;
  hero: { width: number; height: number };
}

export interface Measured {
  view: PictureView;
  ink: Rect;
  /** Height of the big letters as a share of the ink. */
  tall: number;
  busy: Rect[];
  phone: boolean;
  width: number;
  height: number;
}

export function layScene({ view, ink, tall, busy, phone, width, height }: Measured): Scene {
  const unit = clamp((ink.height * tall) / 84, 0.35, 1.6);
  const base = ink.top + ink.height - 0.4;
  const right = ink.left + ink.width;
  const under = busy.filter((r) => r.top >= base - 4 && r.left < right).sort((a, b) => a.top - b.top)[0];
  const room = clamp(under ? under.top - base - 2 : 40 * unit, 6, 44 * unit);
  const horizon = fromPicture(view, 0, HORIZON).y;
  const bottom = Math.max(horizon + 8, Math.min(height, fromPicture(view, 0, SIZE.height).y));
  // A phone fades the picture out above its flat: there the title's own water is all there is.
  // On wide screens the still begins well right of the title: its own water only starts there.
  const still = view.x + view.crop[0] * SIZE.width * view.scale;
  const from = phone ? width * 4 : Math.min(Math.max(right + 12 * unit, still), width - 60);
  return {
    view,
    ink,
    unit,
    room,
    text: under ? [under.left, under.width, Math.max(0, ink.left - 34 * unit), ink.left + 4 * unit] : [0, 0, Math.max(0, ink.left - 34 * unit), ink.left + 4 * unit],
    busy,
    phone,
    hide: !phone && right < fromPicture(view, FIGURES_LEFT, 0).x,
    hero: { width, height },
    flat: { width, base, top: base - 16 * unit, depth: 92 * unit, horizon, far: bottom - horizon, foot: fromPicture(view, 0, FOOT).y, from, to: from + 130 * unit },
  };
}

/** Free of the page's own text. */
export const clear = (s: Scene, x: number, y: number) => !s.busy.some((r) => x > r.left - 8 && x < r.left + r.width + 8 && y > r.top - 6 && y < r.top + r.height + 6);

/** On the picture's water, where some of it can be drawn up. */
export const onFlat = (s: Scene, x: number, y: number) => !s.phone && x > s.flat.from + 50 && x < s.hero.width - 10 && y > s.flat.horizon + 4 && y < s.hero.height - 4 && clear(s, x, y);
