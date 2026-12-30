/** Where the picture, its horizon and the sun are on the hero. Pure. */
import type { Rect } from "../kit";
import { HORIZON_V } from "./outline";

/** The sun comes up right over the cub, half behind his father's mane. */
export const SUN_U = 0.538;
/** The father's left side, as a share of the picture. */
const FATHER_U = 0.322;
/** Room kept over the sun: the navbar on wide screens, the fade under the status bar on phones. */
const HEAD = { wide: 56, phone: 15 };

export interface SunriseScene {
  /** The canvas, in layer px. */
  width: number;
  height: number;
  /** The whole picture on it (it may stick out). */
  pic: Rect;
  horizon: number;
  sunX: number;
  radius: number;
  /** How far over its foot the disc is folded by the hot air, px. */
  fold: number;
  phone: boolean;
  /** Where the picture runs into the page, px: it is there from the first, whole until the second, gone at the third. */
  edge: readonly [number, number, number];
  /** The logo's letters. */
  ink: Rect | null;
  /** Top and right end of the text on the picture, and 0..1: how much of it still lies on the father. */
  text: { top: number; right: number; over: number };
}

export function placeSunrise(o: { width: number; height: number; pic: Rect; top: number; phone: boolean; size: number; ink: Rect | null; text: Rect | null }): SunriseScene {
  const horizon = o.pic.top + HORIZON_V * o.pic.height;
  const room = horizon - (o.phone ? HEAD.phone : HEAD.wide);
  const radius = Math.max(24, Math.min(o.size * (o.phone ? 1.18 : 1) * o.pic.width, room / (1 + o.top)));
  // Where the page is narrow the title would lie on the father's back: the picture moves over, as far as the sun allows.
  const words = Math.max(o.ink ? o.ink.left + o.ink.width + 24 : 0, o.text ? o.text.left + o.text.width - 16 : 0);
  const wanted = words - (o.pic.left + FATHER_U * o.pic.width);
  const free = o.width - 24 - radius - (o.pic.left + SUN_U * o.pic.width);
  const shift = o.phone ? 0 : Math.max(0, Math.min(wanted, free));
  const pic = { ...o.pic, left: o.pic.left + shift };
  const over = o.phone ? 0 : Math.max(0, Math.min(1, (wanted - shift) / 60));
  const text = (over > 0 && o.ink) || o.text || o.ink;
  const right = Math.max(o.ink ? o.ink.left + o.ink.width : 0, o.text ? o.text.left + o.text.width : 0);
  const foot = Math.min(o.height, o.ink?.top ?? o.height);
  return {
    width: o.width,
    height: o.height,
    pic,
    horizon,
    sunX: pic.left + SUN_U * pic.width,
    radius,
    fold: radius * 0.1,
    phone: o.phone,
    // On phones the canvas lies over the page's fades (theirs would grey the sun and hide the cub), and the title's block starts over its foot.
    edge: o.phone ? [24, foot - 40, foot - 1] : [0.5, o.height * 2, o.height * 3],
    ink: o.ink,
    text: { top: text ? text.top : o.height, right, over },
  };
}
