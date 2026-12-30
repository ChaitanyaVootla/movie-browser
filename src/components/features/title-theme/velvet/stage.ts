/**
 * Pure: where everything is on this page. Wide windows: the curtain hangs from above behind the title and ends just past
 * it, the two stand whole in the free sky beside it. Phones and tall windows, where the picture is above the title: the
 * velvet hangs over the padded rail of a theatre box, under the picture. Still numbers are shares of the picture.
 */
import type { Rect } from "../kit";

export const PICTURE_NAME = "mVaaQUAtAsKajU0CXd4Dw79lua2";
/** The two, from his shoe to hers and from her hair to his sole. */
export const TWO = { left: 0.29, right: 0.744, top: 0.066, bottom: 0.748 };
/** How far the cloth's leading edge stands off the title, and how far it may swing out of its place. */
const PAST = 50;
/** What the leading edge needs beside it: it flares out at the hem, and the air has to move it. */
const CLEAR = 40;
const SWING = 150;
/** The part of the cloth that goes round the rail, in rail radii. */
export const ROUND = 2;

export interface Measured {
  width: number;
  height: number;
  phone: boolean;
  /** The still's own box, the logo's, the lines of text under it. */
  box: Rect;
  logo: Rect;
  rows: readonly Rect[];
}
export interface Stage {
  width: number;
  height: number;
  phone: boolean;
  /** The velvet hangs over a rail under the picture instead of from above beside it. */
  rail: boolean;
  photo: { left: number; top: number; scale: number };
  /** The cloth: its sides, where it hangs from, its hem (the gold begins there), how long the fringe is, the rail's radius. */
  left: number;
  right: number;
  top: number;
  hem: number;
  fringe: number;
  round: number;
  /** Where the hem is when the curtain is up. */
  open: number;
  /** The free edge never swings further than this. */
  far: number;
  /** What the sheet we draw on covers. */
  sheet: Rect;
  logo: Rect;
  /** All the text under the title. */
  text: Rect;
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export function stageOf(m: Measured): Stage {
  const { width, height, phone, box, logo } = m;
  const rail = phone || box.left <= 0 || width < 960;
  const rows = m.rows.filter((r) => r.top > logo.top + logo.height - 4);
  const text: Rect = {
    left: Math.min(logo.left, ...rows.map((r) => r.left)),
    top: Math.min(height - 60, ...rows.map((r) => r.top)),
    width: 0,
    height: 0,
  };
  text.width = Math.max(logo.left + logo.width, ...rows.map((r) => r.left + r.width)) - text.left;
  text.height = Math.max(text.top + 40, ...rows.map((r) => r.top + r.height)) - text.top;
  const fringe = phone ? 22 : clamp(height * 0.058, 24, 36);
  const hem = height - fringe - (phone ? 3 : 5);
  // The page's own bar lies over the first 64 px, except on phones.
  const free = phone ? 10 : 74;
  if (rail) {
    const round = phone ? 8 : 13;
    const top = logo.top - round * 2 - (phone ? 5 : 20);
    const tall = (TWO.bottom - TWO.top) * 720;
    const scale = Math.max(width / 1280, Math.min((top - free - 2) / tall, (width - 60) / ((TWO.right - TWO.left) * 1280)));
    const mid = ((TWO.left + TWO.right) / 2) * 1280 * scale;
    const photo = { left: clamp(width / 2 - mid, width - 1280 * scale, 0), top: phone ? Math.min(0, top - 2 - TWO.bottom * 720 * scale) : Math.min(free - TWO.top * 720 * scale, top - 5 - TWO.bottom * 720 * scale), scale };
    const sheet = { left: 0, top: top - 24, width, height: height - top + 24 };
    return { width, height, phone, rail, photo, left: -20, right: width + 20, top, hem, fringe, round, open: top + round, far: 1e6, sheet, logo, text };
  }
  const right = Math.max(logo.left + logo.width, text.left + text.width) + clamp(width * 0.035, 30, PAST);
  const room = width - right - CLEAR - 10;
  const scale = Math.min(box.width / 1280, room / ((TWO.right - TWO.left) * 1280));
  const mid = ((TWO.left + TWO.right) / 2) * 1280 * scale;
  const photo = {
    left: Math.max(right + CLEAR + room / 2 - mid, width - 1280 * scale),
    top: Math.max(free - TWO.top * 720 * scale, height - 720 * scale),
    scale,
  };
  // It may swing out into the sky, but not over the two.
  const far = Math.min(right + SWING - 46, photo.left + TWO.left * 1280 * scale - 6);
  const sheet = { left: 0, top: 0, width: Math.min(width, right + SWING), height };
  return { width, height, phone, rail, photo, left: -34, right, top: -12, hem, fringe, round: 0, open: Math.min(logo.top - 20, height * 0.27), far, sheet, logo, text };
}

/** The still's own box moved to where we want it: css `transform` with its corner as origin. */
export function moveOf(s: Stage, box: Rect): string {
  const k = s.photo.scale / (box.width / 1280);
  return `translate(${(s.photo.left - box.left).toFixed(2)}px, ${(s.photo.top - box.top).toFixed(2)}px) scale(${k.toFixed(5)})`;
}

/** Css mask of the still: its edges inside the window melt into the sky we paint behind it. */
export function maskOf(s: Stage): string {
  const { left, top, scale } = s.photo;
  const parts: string[] = [];
  if (left > 0) parts.push("linear-gradient(90deg, transparent 0%, #000 17%)");
  if (top > 0) parts.push(`linear-gradient(180deg, transparent 0%, #000 ${((TWO.top - 0.008) * 100).toFixed(1)}%)`);
  // Under the rail hangs the velvet, and behind the velvet is our sky, not the still's streets.
  const rail = (s.top - top) / (720 * scale);
  if (s.rail) parts.push(`linear-gradient(180deg, #000 ${((rail + 6 / (720 * scale)) * 100).toFixed(1)}%, transparent ${((rail + 0.045) * 100).toFixed(1)}%)`);
  else if (top + 720 * scale < s.height - 1) parts.push("linear-gradient(0deg, transparent 0%, #000 12%)");
  return parts.join(", ");
}
