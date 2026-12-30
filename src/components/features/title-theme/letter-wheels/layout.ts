/**
 * Pure: where the wall of drums, the title and the still are on this page, in css px of the layer. Numbers of the still
 * are pixels of 1280 x 720, measured on it: a new image needs new ones.
 */
import { clamp, smoothstep, type Rect } from "../kit";

export const PICTURE_NAME = "px0FdEXQbItkjhlY3NLp8AyIl55";
export const PICTURE = { width: 1280, height: 720 };
/** The two and the rack beside them, from his sleeve over his head to the post at which the dark ends. */
export const PEOPLE: readonly (readonly [number, number])[] = [
  [378, 720], [390, 690], [396, 650], [398, 620], [404, 602], [425, 588], [470, 570], [520, 553], [545, 545], [565, 532], [590, 516],
  [620, 492], [645, 470], [662, 452], [668, 445], [668, 400], [664, 370], [660, 350], [656, 344], [645, 342], [632, 328], [624, 308],
  [621, 285], [619, 262], [623, 256], [630, 256], [634, 250], [628, 232], [623, 200], [622, 165], [627, 135], [637, 114], [650, 94],
  [663, 82], [682, 73], [710, 63], [745, 59], [780, 64], [810, 78], [830, 88], [850, 98], [870, 120], [885, 150], [890, 175], [893, 182],
  [893, -40], [1330, -40], [1330, 760], [378, 760],
];
/** His ear, her hair on the far side, the lower of their chins. */
const FACES = { left: 619, right: 1096, chin: 482 };

/** The title on the drums, and what they say on the third go: the question he opened his paper on the game with. */
export const TITLE = ["THE", "IMITATION", "GAME"] as const;
export const QUESTION = ["CAN", "MACHINES", "THINK?"] as const;
export const COLUMNS = 9;
/** Height of a row over the width of a drum. */
const TALL = 1.36;

export interface Measured {
  width: number;
  height: number;
  phone: boolean;
  /** The still's own box. */
  box: Rect;
  logo: Rect;
  /** The lines of text and the buttons. */
  rows: readonly Rect[];
}

export interface Stage {
  width: number;
  height: number;
  phone: boolean;
  /** Upper left corner of the title's first drum, width and height of a drum's place. */
  x: number;
  y: number;
  cw: number;
  rh: number;
  /** The drums there are: first column and row (the title starts at 0, 0) and how many. */
  grid: { c: number; r: number; cols: number; rows: number };
  photo: { left: number; top: number; scale: number };
  /** The still ends in the dark between these two heights; 0, 0 = the page's own fade does it. */
  fade: { from: number; to: number };
  /** The text under the title: nothing shines behind it. */
  text: { top: number; right: number };
  /** The title stands over the photo's lower part, not beside it. */
  above: boolean;
}

export function stageOf(m: Measured): Stage {
  const { width, height, phone, box, logo } = m;
  const above = phone || box.left <= 0;
  const foot = logo.top + logo.height;
  const under = m.rows.filter((r) => r.top > foot - 4);
  const textTop = Math.min(height, ...under.map((r) => r.top));
  const textRight = Math.max(logo.left + 200, ...under.map((r) => r.left + r.width));
  const wide = phone ? width - 16 : above ? clamp(width * 0.78, 520, 660) : clamp(width * 0.455, 500, 780);
  const bottom = Math.min(textTop - 8, foot + (phone ? 6 : 18));
  const cw = Math.min(wide / COLUMNS, (bottom - (phone ? 70 : 52)) / 3 / TALL);
  const rh = cw * TALL;
  const x = phone ? (width - COLUMNS * cw) / 2 : logo.left - 0.17 * cw;
  const y = bottom - 3 * rh;
  const photo = { left: box.left, top: box.top, scale: box.width / PICTURE.width };
  let fade = { from: 0, to: 0 };
  if (above) {
    // Both faces stand over the second line; the picture is as large as that allows, never narrower than the window.
    photo.scale = Math.max(width / PICTURE.width, Math.min(photo.scale * (phone ? 1.5 : 1), (y + rh - 4 - Math.max(0, box.top)) / FACES.chin));
    photo.left = 0;
    photo.top = Math.max(0, box.top);
    const end = photo.top + PICTURE.height * photo.scale;
    fade = { from: Math.min(end - 60, y + rh), to: Math.min(end - 2, y + 2 * rh) };
  } else {
    const need = x + COLUMNS * cw + 0.03 * width - (photo.left + FACES.left * photo.scale);
    photo.left += clamp(need, 0, Math.max(0, width - 8 - (photo.left + FACES.right * photo.scale)));
  }
  // Never fewer than the title needs; stacked, the wall runs from edge to edge.
  const end = above ? width : Math.max(x + COLUMNS * cw, photo.left + 893 * photo.scale);
  const c = Math.floor(-x / cw) - 1;
  const r = Math.floor(-y / rh);
  return {
    width, height, phone, x, y, cw, rh, photo, fade, above,
    grid: { c, r, cols: Math.ceil((Math.min(width, end) - x) / cw) - c + 1, rows: Math.ceil((height - y) / rh) - r },
    text: { top: textTop, right: textRight },
  };
}

/** The still moved to where we want it: css `transform` for its <img>, whose own corner is the origin. `whole` is the uncropped picture. */
export function moveOf(s: Stage, whole: Rect, img: Rect = whole): string {
  const k = s.photo.scale / (whole.width / PICTURE.width);
  const x = s.photo.left - img.left - k * (whole.left - img.left);
  const y = s.photo.top - img.top - k * (whole.top - img.top);
  return Math.abs(k - 1) < 0.004 && Math.abs(x) < 1 && Math.abs(y) < 1 ? "" : `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) scale(${k.toFixed(5)})`;
}

/** The two on this page. Stacked, they stand behind the wall from the title's second row on. */
export function outlineOf(s: Stage): (readonly [number, number])[] {
  const low = s.above ? s.y + s.rh : Infinity;
  return PEOPLE.map(([px, py]) => [s.photo.left + px * s.photo.scale, Math.min(low, s.photo.top + py * s.photo.scale)] as const);
}
/** Whether a drum stands in front of the still. */
export const inFront = (s: Stage, c: number, r: number): boolean => titleAt(c, r) !== "" || (s.above && r > 0 && r < 3);

/** The letter the title has in this place, or "". */
export const titleAt = (c: number, r: number): string => (r >= 0 && r < 3 && c >= 0 ? TITLE[r].charAt(c) : "");
/** The drum at a point of the layer. */
export const cellAt = (s: Stage, x: number, y: number): { c: number; r: number } => ({ c: Math.floor((x - s.x) / s.cw), r: Math.floor((y - s.y) / s.rh) });

/** Distance to an outline, 0 inside it. */
export function awayFrom(poly: readonly (readonly [number, number])[], x: number, y: number): number {
  let inside = false;
  let best = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, ay] = poly[j];
    const [bx, by] = poly[i];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
    const [dx, dy] = [bx - ax, by - ay];
    const t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    best = Math.min(best, Math.hypot(ax + dx * t - x, ay + dy * t - y));
  }
  return inside ? 0 : best;
}

/** How bright the wall looks here, 0..1: a pool of light round the title, his shadow, the dark behind the text. */
export function lightAt(s: Stage, outline: readonly (readonly [number, number])[], x: number, y: number): number {
  const [cx, cy] = [s.x + 0.62 * COLUMNS * s.cw, s.y + 1.2 * s.rh];
  const pool = 0.42 + 0.58 * Math.exp(-(((x - cx) / (0.7 * COLUMNS * s.cw)) ** 2) - ((y - cy) / (2.6 * s.rh)) ** 2);
  const foot = s.y + 3 * s.rh;
  const low = 1 - (s.above ? 1 : 0.9) * smoothstep(foot - 0.12 * s.rh, foot + 0.22 * s.rh, y);
  const beside = s.above ? 0 : smoothstep(s.text.right - 0.3 * s.cw, s.text.right + 4 * s.cw, x);
  const ends = (1 - smoothstep(s.height - 2.1 * s.rh, s.height - 4, y)) * (0.45 + 0.55 * smoothstep(-0.2 * s.rh, 0.9 * s.rh, y));
  const shadow = 0.16 + 0.84 * (s.above && y > s.y + s.rh ? 1 : smoothstep(-0.1 * s.cw, 1.7 * s.cw, awayFrom(outline, x, y)));
  // No letter to be read into the title from its left.
  const before = s.phone ? 1 : 0.4 + 0.6 * smoothstep(s.x - 0.12 * s.cw, s.x + 0.06 * s.cw, x);
  return pool * Math.max(low, beside) * ends * shadow * before;
}
