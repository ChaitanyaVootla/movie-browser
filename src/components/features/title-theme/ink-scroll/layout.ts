/** Ink scroll: where the paper lies and where its signs stand. Pure. */
import { clamp, type Point, type Rect } from "../kit/geometry";

export const PICTURE = "mpsYIytXhDXjI9yYC1Fp1S3PxsS";
/** Where the first of the three people begins, share of the picture's width. */
const PEOPLE_FROM = 0.3;

export interface ScrollScene {
  width: number;
  height: number;
  phone: boolean;
  /** The middle line of the paper at x = 0, how it climbs to the right, and half the paper's height. */
  mid: number;
  climb: number;
  half: number;
  /** Where the roll lies when the scroll is open, and its radius. */
  open: number;
  r: number;
  /** Where signs stand (their middles) and how big they are; the last one is written anew now and then. */
  signs: readonly Point[];
  size: number;
  ink: Rect;
}

export const midAt = (s: Pick<ScrollScene, "mid" | "climb">, x: number): number => s.mid - x * s.climb;

export function placeScroll(width: number, height: number, ink: Rect, picture: Rect, textTop: number): ScrollScene {
  const phone = width < 768;
  const climb = phone ? 0.012 : 0.028;
  const right = ink.left + ink.width;
  const r = phone ? 15 : clamp(ink.height * 0.16, 24, 42);
  // The people are never covered: the roll lies left of them, also where that is in the middle of the title.
  const most = phone ? width - r - 7 : Math.min(picture.left + PEOPLE_FROM * picture.width - r - 30, right + ink.width * 0.62);
  const open = Math.max(most, 70);
  const bottom = Math.min(ink.top + ink.height + (phone ? 10 : 14), textTop - (phone ? 8 : open < right ? r + 12 : 16));
  const top = Math.max(ink.top - (phone ? 16 : ink.height * 0.24), phone ? 0 : 30);
  const half = (bottom - top) / 2 - (climb * open) / 4;
  const mid = (top + bottom) / 2 + (climb * open) / 2;
  const size = phone ? 0 : clamp(half * 0.36, 30, 58);
  const signs: Point[] = [];
  const [from, to] = [right + size * 0.75, open - r - size * 0.75];
  const columns = size ? Math.max(0, Math.min(3, Math.floor((to - from) / (size * 1.22)) + 1)) : 0;
  // Written the old way: columns from the right to the left, each from the top down.
  for (let c = 0; c < columns; c++) {
    const x = columns === 1 ? (from + to) / 2 : to - (c * (to - from)) / (columns - 1);
    const rows = c === columns - 1 && columns > 1 ? 3 : 4;
    const step = (half * 2 - size * 1.05) / 4;
    for (let i = 0; i < rows; i++) signs.push({ x, y: midAt({ mid, climb }, x) + (i - 1.5) * step });
  }
  return { width, height, phone, mid, climb, half, open, r, signs, size, ink };
}
