/**
 * Where the still, the rail and the pane go. Pure. The still belongs to one picture: a row of faces between black
 * bars. The faces stand clear to the right of the title (above it where the page is narrow); a cut lies in a bar.
 */
import { clamp, type Rect } from "../kit";

/** Part of the still's file name: other pictures get no pane. */
export const PICTURE_NAME = "uDtfNgvrNchmSYddv2qStDjNC1s";

export const RIBS = 7;

/** Shares of the picture: the first and the last face, how high they stand, and the bars one can cut in. */
const FACES = { left: 0.262, right: 0.947, top: 0.17, chin: 0.71 };
const BAR = 0.326;

export interface Hero {
  width: number;
  height: number;
  phone: boolean;
  /** The title's letters. */
  ink: Rect;
  /** The lines of text and buttons under it. */
  rows: readonly Rect[];
  /** The still as the page puts it. */
  photo: Rect;
}

export interface Still {
  x: number;
  y: number;
  scale: number;
  /** Share of the picture that is cut off at its left, in a bar; 0 = a soft edge instead. */
  cut: number;
  /** Whether its lower edge comes into sight. */
  foot: boolean;
}

export interface Scene extends Hero {
  still: Still;
  /** Size of the metal parts: 1 on a desktop. */
  s: number;
  pane: { half: number; top: number; bottom: number };
  rail: { top: number; bottom: number; left: number; right: number };
  wheel: { r: number; y: number; off: number };
  /** Ends of the way of the pane's middle, and where it rests. */
  min: number;
  max: number;
  rest: number;
  /** What the canvas covers. */
  view: Rect;
}

const right = (r: Rect) => r.left + r.width;
const bottom = (r: Rect) => r.top + r.height;

/** How the still is moved: aside, smaller and cut in a bar, or up, with every chin above `roof`. */
export function stillOf({ width, phone, ink, rows, photo }: Hero, roof: number): Still & { over: boolean } {
  const text = [ink, ...rows];
  if (phone) return { x: 0, y: -Math.round(clamp(photo.top + FACES.chin * photo.height - roof, 0.06 * photo.height, 0.15 * photo.height)), scale: 1, cut: 0, foot: true, over: true };
  const beside = Math.max(...text.filter((r) => r.top < photo.top + FACES.chin * photo.height).map(right)) + 10;
  const spare = width - (photo.left + FACES.right * photo.width) - 6;
  const x = Math.round(clamp(spare, 0, 0.026 * width));
  if (photo.left + x + FACES.left * photo.width > beside - 6) return { x, y: 0, scale: 1, cut: 0, foot: false, over: false };
  const w = (width - beside) / (FACES.right - BAR);
  if (w > 0.56 * width) {
    const scale = Math.min(1, w / photo.width);
    return { x: Math.round(beside - BAR * photo.width * scale - photo.left), y: 0, scale, cut: BAR, foot: scale < 0.98, over: false };
  }
  // No room beside it: the faces stand over the title.
  const scale = clamp((roof - photo.top) / (FACES.chin * photo.height), 0.3, 1);
  return { x: Math.round(width - photo.width * scale - photo.left + 6), y: 0, scale, cut: 0, foot: true, over: true };
}

export function sceneOf(h: Hero, rest = 0.402): Scene | null {
  const { width, phone, ink, rows, photo } = h;
  if (ink.width < 120 || ink.height < 24 || photo.width < 200) return null;
  const s = phone ? 0.62 : clamp(ink.width / 498, 0.8, 1.15);
  const half = 0.5 * RIBS * Math.round(ink.width / (phone ? 22 : 22.6));
  const under = Math.min(h.height, ...rows.filter((r) => r.top > bottom(ink) - 6).map((r) => r.top));
  const foot = Math.min(under - 6, bottom(ink) + 0.24 * ink.height);
  // Over a page too narrow for two columns, and on a phone, the faces look over the rail: a shorter pane.
  const short = foot - 1.62 * ink.height;
  const { over, ...still } = stillOf(h, short - 46 * s);
  // On a low hero the title is close to the page's links: smaller wheels, a shorter pane.
  const tall = over ? foot - short : Math.min(foot - 66 - 46 * s, 2.35 * ink.height);
  const tight = foot - tall > ink.top - 14 * s;
  const hook = tight ? ink.top - 10 : foot - tall;
  const m = tight ? 0.62 * s : s;
  const rail = { top: hook - 21 * m, bottom: hook - 12 * m };
  // The glass begins close under the rail.
  const top = hook - 7 * m;
  const r = 13 * m;
  const face = photo.left + still.x + (still.cut || FACES.left) * photo.width * still.scale;
  const end = Math.min(over ? width + 40 : face - 12, right(ink) + 2 * half + 74 * s);
  const off = 0.6 * half;
  const min = ink.left + half - (phone ? 14 : 24) * s;
  const max = Math.max(ink.left + 0.62 * ink.width, Math.min(end - 16 * m, width - 4) - half);
  const stopLeft = min - off - r - 9 * m;
  const stopRight = max + off + r + 9 * m;
  const view = { left: 0, top: Math.floor(rail.top - 2 * r - 6 * m), width: Math.ceil(Math.min(width, Math.max(end + 14, right(ink) + 24))), height: 0 };
  view.height = Math.ceil(foot + 20 * s) - view.top;
  return {
    ...h,
    still,
    s: m,
    pane: { half, top, bottom: foot },
    rail: { ...rail, left: Math.min(-20, stopLeft - 30), right: Math.max(end, stopRight + 16 * m) },
    wheel: { r, y: rail.top - r + 0.5, off },
    min,
    max,
    rest: clamp(ink.left + rest * ink.width, min, max),
    view,
  };
}
