/**
 * Where everything is on this page: how large the still is shown so that all four stand clear of the title, and how
 * its red earth goes on to the feet of the letters. Pure; the still's own numbers are pixels of its 1280 x 720 version.
 */
import type { Rect } from "../kit";
import type { Room } from "./band";

export const PICTURE_NAME = "lxwzY9vNwjDgxWKt3zZ6zcU6rEJ";
export const PICTURE = { width: 1280, height: 720 };
/** The four from the boy's heel to the last boot, and the first face from above. */
export const FOUR = { left: 232, right: 1116, feet: 550, face: 78 };
/** Here the grass ends and the earth begins. */
export const EDGE = 510;
export const TITLE = 500;

export interface Measured {
  width: number;
  height: number;
  phone: boolean;
  /** The still as the page lays it. */
  box: Rect;
  logo: Rect;
  rows: readonly Rect[];
}
export interface Stage {
  width: number;
  height: number;
  /** The four stand beside the title, or above it. */
  kind: "beside" | "above";
  phone: boolean;
  /** Css px of a unit, and where the title's left foot is. */
  u: number;
  left: number;
  foot: number;
  photo: { left: number; top: number; scale: number };
  /** The upper edge of the earth: here under the four, there behind the letters; between the two it slopes. */
  edge: { far: number; near: number; from: number; to: number };
  /** The page's text; the earth is dark there. */
  quiet: { left: number; top: number; right: number };
  room: Room;
  /** What the letters may be drawn on, from the left edge of the page and its top. */
  sheet: { width: number; height: number };
}

const SLOPE = 0.16;
/** Room for a face under the page's own bar. */
const BAR = 52;

export function stageOf(m: Measured): Stage {
  const { width, height, phone, box, logo } = m;
  const u = logo.width / TITLE;
  const foot = logo.top + logo.height * (104 / 105);
  const end = logo.left + logo.width;
  const natural = box.width / PICTURE.width;
  const text = m.rows.filter((r) => r.top > foot - 4);
  const quiet = {
    left: Math.min(logo.left, ...text.map((r) => r.left)),
    top: Math.min(height, ...text.map((r) => r.top)),
    right: Math.max(logo.left + 60, ...text.map((r) => r.left + r.width)),
  };
  const kind = phone || box.left <= 0 ? "above" : "beside";
  let photo = { left: box.left, top: box.top, scale: natural };
  let edge: Stage["edge"];
  if (kind === "beside") {
    const near = foot - 11 * u;
    for (let s = natural; s > 0.2; s -= 0.002) {
      // The picture may lose its empty right margin, never one of the four.
      const spare = (PICTURE.width - FOUR.right - 12) * s;
      const over = Math.min(spare, Math.max(0, end + 24 - (width - (PICTURE.width - FOUR.left) * s)));
      const left = width + over - PICTURE.width * s;
      const heel = left + FOUR.left * s;
      const top = Math.max(0, BAR - FOUR.face * s);
      if (heel < end + 23 || EDGE * s + top > near + 4 + SLOPE * (heel - end - 20)) continue;
      photo = { left, top, scale: s };
      break;
    }
    const heel = photo.left + FOUR.left * photo.scale;
    edge = { far: photo.top + EDGE * photo.scale, near, from: heel - 8, to: end - 60 * u };
  } else {
    if (!phone) {
      const free = logo.top - 10;
      const s = Math.min(natural, (width - 24) / (FOUR.right - FOUR.left), (free - BAR + 14) / (FOUR.feet - FOUR.face));
      photo = { scale: s, left: width / 2 - ((FOUR.left + FOUR.right) / 2) * s, top: Math.min(0, free - FOUR.feet * s) };
    }
    const y = photo.top + EDGE * photo.scale;
    edge = { far: y, near: y, from: width, to: 0 };
  }
  const heel = photo.left + FOUR.left * photo.scale;
  const [l, r] = kind === "beside" ? [6, heel - 14] : [6, width - 6];
  const room: Room = {
    left: (l - logo.left) / u,
    right: (r - logo.left) / u,
    deep: kind === "beside" ? 8 : Math.min(56, (foot - edge.near - 22 * photo.scale) / u),
    most: 1,
  };
  room.most = Math.max(1.04, Math.min(1.7, 1 + (room.right - TITLE - room.left) / TITLE, (foot - 66) / logo.height));
  return {
    width, height, kind, phone, u, foot, left: logo.left, photo, edge, quiet, room,
    sheet: { width: kind === "beside" ? Math.min(width, heel + 30) : width, height: Math.min(height, foot + 34 * u) },
  };
}

/** The still's own box moved to where we want it: css `transform` with its corner as origin. */
export function moveOf(s: Stage, box: Rect): string {
  const k = s.photo.scale / (box.width / PICTURE.width);
  if (Math.abs(k - 1) < 0.004 && Math.abs(s.photo.left - box.left) < 1 && Math.abs(s.photo.top - box.top) < 1) return "";
  return `translate(${(s.photo.left - box.left).toFixed(2)}px, ${(s.photo.top - box.top).toFixed(2)}px) scale(${k.toFixed(5)})`;
}
