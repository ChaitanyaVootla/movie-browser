/** Where everything stands: how the still is moved so that nobody lies under the title or the pan, and where the worktop, the pan and its handle are. Pure. */
import { clamp, type Rect } from "../kit";
import { onLevel, project, type View } from "./camera";
import type { Bounds } from "./pile";
import type { Table } from "./renderer";
import { RIM_R, RIM_Y, STAND } from "./shape";

export const PICTURE = "zeoaHdXRDd5IoUiMVsNhwTZm78B";
/** In the still, as shares of it: the tips of the fingers and the lowest part of the hand; the tip of the spoon. */
export const HAND = { left: 0.519, low: 0.815 } as const;

export interface Page {
  width: number;
  height: number;
  phone: boolean;
  /** The lettering, and the words under it (the tagline's box). */
  ink: Rect;
  words: Rect | null;
  /** The ratings and buttons under the words, their right end and top. */
  rest: { right: number; top: number } | null;
  /** The still as the page has it. */
  still: Rect;
}

export interface Aside {
  scale: number;
  y: number;
}

export interface Room extends Table {
  width: number;
  height: number;
  phone: boolean;
  /** Where the handle points, seen from above: 0 to the right, a quarter turn towards us. */
  spin: number;
  bounds: Bounds;
  /** The words, on the canvas: nothing comes to rest under them. */
  words: Rect;
}

/** The still made smaller, from its upper right corner, until title and pan have their place. */
export function stepAside(p: Page): Aside {
  const { still, ink, width } = p;
  if (p.phone) return { scale: 0.88, y: 0 };
  const left = still.left + HAND.left * still.width;
  const low = still.top + HAND.low * still.height;
  if (left < ink.left + ink.width) {
    // Under the title: whole, above it.
    const scale = Math.min(width / still.width, (ink.top - 26) / (low - still.top));
    return { scale, y: 0 };
  }
  // Beside the title: room for the pan between the last letter and the hand.
  const need = 190;
  const scale = clamp((width - ink.left - ink.width - need) / (width - left), 0.72, 1);
  return { scale, y: 0 };
}

const inflate = (r: Rect, by: number): Rect => ({ left: r.left - by, top: r.top - by, width: r.width + 2 * by, height: r.height + 2 * by });

export function roomFor(p: Page, aside: Aside): Room {
  const { ink, still, phone } = p;
  const right = still.left + still.width;
  const at = (u: number) => right - (1 - u) * still.width * aside.scale;
  const hand = { left: at(HAND.left), low: still.top + HAND.low * still.height * aside.scale };
  const inkRight = ink.left + ink.width;
  const foot = ink.top + ink.height;
  const words = inflate(p.words ?? { left: ink.left, top: foot, width: ink.width, height: 40 }, 6);
  const wide = !phone && hand.left > inkRight;

  let [cx, cy, scale, spin] = [0, 0, 0, 2.25];
  let height = p.height;
  // The far edge a little above the foot of the letters: they stand on it.
  let edge = foot - ink.height * 0.17;
  let endAt = Infinity;
  if (phone) {
    scale = 62;
    cx = 96;
    cy = ink.top - 3;
    edge = ink.top - 27;
    spin = 0.86;
    height = Math.round(foot + 34);
  } else if (wide) {
    const free = hand.left - inkRight;
    if (free > 290) {
      scale = Math.min(p.height * 0.275, free / 2.9, 190);
      cy = p.height - scale * 0.47;
      cx = inkRight + Math.min(free / 2, scale * 1.9);
    } else {
      // Not enough beside the title: under it, right of the ratings.
      scale = 92;
      cy = p.height - 40;
      cx = Math.max((p.rest?.right ?? 0) + scale * 1.75, hand.left - scale * 1.62);
    }
    endAt = 1.62;
  } else {
    // Right of the words, which reach far on a narrow page.
    scale = Math.min((p.height - ink.top) * 0.42, p.width * 0.15, (p.width - words.left - words.width - 6) / 2.36);
    cy = p.height - scale * 0.55;
    cx = p.width - scale * (p.width < 800 ? 1.3 : 1.45);
  }
  const width = endAt === Infinity ? p.width : Math.min(p.width, Math.ceil(cx + 2.35 * scale));
  const view: View = { cx, cy, scale, width, height };
  const far = onLevel(view, cx, edge, 0).z;
  const end = endAt === Infinity ? 99 : endAt;
  // Strays keep off the words and stay on the wood.
  const level = (x: number, y: number) => onLevel(view, x, y, 0);
  const bounds: Bounds = {
    x0: Math.max(level(Math.max(12, wide ? inkRight - 30 : 12), cy - scale * 0.4).x, -2.2),
    x1: Math.min(end - 0.06, level(width - 12, cy).x),
    z0: Math.max(far + 0.35, phone ? -0.6 : -1.5),
    z1: Math.min(1.5, level(cx, height - 8).z),
  };
  const dark: readonly [number, number] = phone ? [-2, -1] : wide ? [cx - scale * 2.6, cx - scale * 1.35] : [cx - scale * 3.4, cx - scale * 1.7];
  return { width, height, phone, view, far, end, dark, foot: phone ? 46 : Math.min(70, p.height * 0.1), ink, spin, bounds, words };
}

/** The pan where it stands, as a box on the canvas. */
export function panBox(v: View): Rect {
  const top = project(v, 0, STAND + RIM_Y, -RIM_R).y;
  const low = project(v, 0, STAND - 0.05, 0.9).y;
  const wide = project(v, RIM_R, STAND + RIM_Y, 0);
  const half = wide.x - v.cx;
  return { left: v.cx - half, top, width: 2 * half, height: low - top };
}
