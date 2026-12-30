/** Sand on the ground: where its canvas lies on the still and how a gust reaches one place after the other. Pure. */
import { clamp, fromPicture, type PictureView } from "../kit";
import { SAND_Y, SIZE } from "./people";

/** Seconds a gust needs from the right edge to the left, and the places it is told for. */
export const CROSSING = 1.05;
export const SPOTS = 8;
const TICK = 0.035;
const TICKS = Math.round(CROSSING / TICK);

export interface Air {
  /** The wind of the last second, newest first. */
  line: Float32Array;
  part: number;
}
export const createAir = (): Air => ({ line: new Float32Array(TICKS + 2), part: 0 });

export function feedAir(a: Air, gust: number, dt: number): void {
  for (a.part += dt / TICK; a.part >= 1; a.part--) {
    a.line.copyWithin(1, 0);
    a.line[0] = gust;
  }
}
/** The wind at `spot` (0 = right edge, SPOTS - 1 = left edge). */
export function airAt(a: Air, spot: number): number {
  const f = clamp((spot / (SPOTS - 1)) * TICKS - a.part, 0, TICKS);
  const i = Math.floor(f);
  return a.line[i] + (a.line[i + 1] - a.line[i]) * (f - i);
}
/** Below this the sand lies still. */
export const STIR = 0.07;
export const airBusy = (a: Air): boolean => a.line.some((v) => v > STIR);

/** Picture px over the sand line that the canvas covers: the low waves need 90 css px on a desktop, the far curtain a little more. */
const OVER = 190;

export interface Band {
  /** On the layer, whole css px. */
  left: number;
  top: number;
  width: number;
  height: number;
  /** The sand line, and how far the sand reaches down from it. */
  ground: number;
  deep: number;
  /** How large grains and waves are: 1 on a desktop. */
  size: number;
  /** Between these two (px from its left edge) the sand fades in: words are left of it. */
  fade: readonly [number, number];
}
/** The part of the hero with sand in it; null when the still shows none. `words` = right edge of the text beside it (0 = none). */
export function bandOf(v: PictureView, hero: { width: number; height: number }, words: number): Band | null {
  const [l, t, r, b] = v.crop;
  const [from, to] = [fromPicture(v, l * SIZE.width, t * SIZE.height), fromPicture(v, r * SIZE.width, b * SIZE.height)];
  const line = fromPicture(v, 0, SAND_Y).y;
  const left = Math.floor(Math.max(from.x, words > 0 ? words - 40 : 0));
  const top = Math.floor(Math.max(from.y, line - OVER * v.scale));
  const [width, height] = [Math.floor(Math.min(to.x, hero.width)) - left, Math.ceil(Math.min(to.y, hero.height)) - top];
  if (width < 80 || height < 20 || line > top + height - 4) return null;
  const size = clamp(v.scale / 0.75, 0.5, 1.35);
  const start = words > 0 ? Math.max(0, words + 6 - left) : 0;
  return { left, top, width, height, ground: line - top, deep: Math.min(to.y, fromPicture(v, 0, SIZE.height).y) - line, size, fade: [start, start + (words > 0 ? 150 : 46) * size] };
}
