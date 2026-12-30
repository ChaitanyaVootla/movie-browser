/**
 * Pure: where everything is on this page. The title may be larger than the page's own logo box (it grows from the box's
 * foot), the two of the still keep clear of it, and the day ends between them. Still numbers are pixels of 1280 x 720.
 */
import type { Rect } from "../kit";
import { TITLE } from "./shape";

export const PICTURE_NAME = "iDkOMAAWWqDuDGSqZkI6dMZ3Km1";
/** The two, from the arm in front to the last sleeve, and the lower of their chins. */
export const TWO = { left: 700, right: 1140, chin: 436 };
/** The height of the logo in units, and the line its feet stand on. */
export const TALL = 100;
export const FOOT = 97;

export interface Measured {
  width: number;
  height: number;
  phone: boolean;
  box: Rect;
  logo: Rect;
  rows: readonly Rect[];
}
export interface Stage {
  width: number;
  height: number;
  phone: boolean;
  /** Css px of a unit; the title's upper left corner; the line its feet stand on. */
  u: number;
  left: number;
  top: number;
  foot: number;
  photo: { left: number; top: number; scale: number };
  /** Evening until `from`, day from `to` on; the same from below, 0 when the day ends sideways. */
  dusk: { from: number; to: number; low: number; high: number };
  quiet: { left: number; top: number; right: number };
  /** How far the wool may go, in units: the window's edges and the depth of the ground before the text. */
  room: { left: number; right: number; deep: number; up: number };
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export function stageOf(m: Measured): Stage {
  const { width, height, phone, box, logo } = m;
  const above = phone || box.left <= 0;
  const want = phone ? width - 36 : above ? Math.min(640, width * 0.74) : clamp(width * 0.47, 520, 700);
  const u = Math.max(logo.width, want) / TITLE;
  const left = phone ? (width - TITLE * u) / 2 : logo.left;
  const top = logo.top + logo.height - TALL * u;
  const foot = top + FOOT * u;
  const text = m.rows.filter((r) => r.top > foot - 4);
  const quiet = {
    left: Math.min(left, ...text.map((r) => r.left)),
    top: Math.min(height, ...text.map((r) => r.top)),
    right: Math.max(left + 60, ...text.map((r) => r.left + r.width)),
  };
  const photo = { left: box.left, top: box.top, scale: box.width / 1280 };
  let dusk: Stage["dusk"];
  if (!above) {
    const end = left + TITLE * u;
    // The picture moves to the right when the two would stand in the wool, never so far that one of them is lost.
    const need = end + 104 - (photo.left + TWO.left * photo.scale);
    photo.left += clamp(need, 0, Math.max(0, width - 6 - (photo.left + TWO.right * photo.scale)));
    const two = photo.left + TWO.left * photo.scale;
    dusk = { from: Math.min(end - 30, two - 190), to: two - 2, low: 0, high: 0 };
  } else {
    // Both faces stand over the title: the picture is as large as that allows, and never narrower than the window.
    photo.scale = Math.max(width / 1280, Math.min(phone ? photo.scale * 1.5 : photo.scale, (top - 6) / TWO.chin));
    photo.left = clamp(width / 2 - ((TWO.left + TWO.right) / 2) * photo.scale, width - 1280 * photo.scale, 0);
    photo.top = 0;
    dusk = { from: -9000, to: -8000, low: top + 46 * u, high: TWO.chin * photo.scale - 24 };
  }
  return {
    width, height, phone, u, left, top, foot, photo, dusk, quiet,
    room: { left: (4 - left) / u, right: (width - 4 - left) / u, deep: clamp((quiet.top - foot - 4) / u, 7, 17), up: -top / u },
  };
}

/** The still's own box moved to where we want it: css `transform` with its corner as origin. */
export function moveOf(s: Stage, box: Rect): string {
  const k = s.photo.scale / (box.width / 1280);
  if (Math.abs(k - 1) < 0.004 && Math.abs(s.photo.left - box.left) < 1 && Math.abs(s.photo.top - box.top) < 1) return "";
  return `translate(${(s.photo.left - box.left).toFixed(2)}px, ${(s.photo.top - box.top).toFixed(2)}px) scale(${k.toFixed(5)})`;
}
