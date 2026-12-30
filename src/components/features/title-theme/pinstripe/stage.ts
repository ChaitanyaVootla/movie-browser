/**
 * Pure: where the cloth ends, where its lapel lies, and where the still must go so that he stands clear of it. In a wide
 * window the suit's front hangs at the left and its opening runs down at a slant; in a narrow one the cloth lies under the
 * picture and ends above the title. Still numbers are pixels of 1280 x 720.
 */
import type { Point, Rect } from "../kit";

export const PICTURE_NAME = "jqRnvgLC7mdGGNLQMwnFWQyWpQm";
/** Him: his sleeves, his hair and his chin. */
export const HIM = { left: 764, right: 1112, hair: 88, chin: 262 };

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
  /** The cloth ends sideways (with a lapel), else upwards. */
  side: boolean;
  /** The end of the cloth: x = a + b y + c y^2 when it ends sideways, y = a + b x + c x^2 when upwards. */
  end: readonly [number, number, number];
  /** The lapel's outline; empty when there is none. */
  lapel: readonly Point[];
  /** Where the collar meets the lapel, from the notch to the fold. */
  gorge: readonly [Point, Point] | null;
  /** Css px of a yarn. */
  yarn: number;
  /** 1 on a hero 540 px tall: how large needle, stitches and bullets are. */
  u: number;
  photo: { left: number; top: number; scale: number };
  /** The canvas: the cloth and its shade on the picture. */
  sheet: Rect;
  logo: Rect;
  rows: readonly Rect[];
  /** The part of the cloth that carries neither title nor text. */
  free: Rect;
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** How far the cloth's shade falls on the picture. */
const SHADE = 96;

/** Distance to the end of the cloth, more than 0 beyond it (close enough for lines as straight as this one). */
export function beyond(s: Pick<Stage, "side" | "end">, x: number, y: number): number {
  const [a, b, c] = s.end;
  const [t, v] = s.side ? [y, x] : [x, y];
  const at = a + b * t + c * t * t;
  const slope = b + 2 * c * t;
  return ((s.side ? v - at : at - v) / Math.sqrt(1 + slope * slope));
}
const endAt = (end: Stage["end"], t: number) => end[0] + end[1] * t + end[2] * t * t;

/** The lapel's outline for this opening: collar, notch, peak, and the long edge down to the button. */
function lapelOf(end: Stage["end"], height: number, u: number, peak: number, wide: number): { lapel: Point[]; gorge: [Point, Point] } {
  const x = (y: number) => endAt(end, y);
  const foot = height * 1.16;
  const w = (y: number) => wide * Math.pow(clamp(1 - (y - peak) / (foot - peak), 0, 1), 0.72) + 5 * u;
  const notch = { x: x(peak + 30 * u) - wide * 0.5, y: peak + 27 * u };
  const lapel: Point[] = [
    { x: x(-60) + 300, y: -60 },
    { x: x(-60) - wide * 0.4, y: -60 },
    { x: x(peak) - wide * 0.61, y: peak - 14 * u },
    notch,
    { x: x(peak) - wide, y: peak },
  ];
  for (const k of [0.12, 0.3, 0.5, 0.72, 1]) {
    const y = peak + (foot - peak) * k;
    lapel.push({ x: x(y) - w(y), y });
  }
  lapel.push({ x: x(foot) + 300, y: foot });
  return { lapel, gorge: [notch, { x: x(peak + 4 * u) + 30, y: peak - 22 * u }] };
}

/** The opening of a jacket at different slants: steep at the chest, rolling out towards the button. Tried from the finest to the straightest. */
const SLANTS = [[0.15, 0.13], [0.12, 0.09], [0.08, 0.05], [0.04, 0.02]] as const;
/** He keeps this far from the window's right side. */
const CLEAR = 14;

function sideways(m: Measured, [lean, roll]: readonly [number, number], u: number): { stage: Stage; gap: number } {
  const { width, height, box, logo, rows } = m;
  const wide = 146 * u;
  const peak = Math.max(70, 74 * u);
  // The lapel's edge passes the last letter and the longest line of text with some air.
  const past = (y: number, edge: number) => edge + 13 * u + wide * Math.pow(clamp(1 - (y - peak) / (height * 1.16 - peak), 0, 1), 0.72) - lean * y - (roll / height) * y * y;
  const a = Math.max(past(logo.top + logo.height * 0.16, logo.left + logo.width), ...rows.map((r) => past(r.top, r.left + r.width)));
  const end = [a, lean, roll / height] as const;
  // The picture begins under the cloth and reaches the window's right side.
  const from0 = a - 40;
  const scale = Math.max(box.width / 1280, Math.min((width - from0) / 1280, (box.width / 1280) * 1.3));
  const left = clamp(Math.min(from0, width - CLEAR - HIM.right * scale), width - 1280 * scale, from0);
  const under = rows.filter((r) => r.top > logo.top + logo.height);
  const lines = under.filter((r) => r.left + r.width > logo.left + logo.width * 0.75);
  const top = Math.max(logo.top + logo.height, ...lines.map((r) => r.top + r.height)) + 12;
  const from = Math.max(logo.left, ...under.filter((r) => r.top + r.height > top).map((r) => r.left + r.width)) + 26;
  const free = { left: from, top, width: endAt(end, top) - wide * 0.55 - from, height: height - 16 - top };
  const sheet = { left: 0, top: 0, width: Math.ceil(Math.min(width, endAt(end, height) + SHADE)), height };
  const gap = left + HIM.left * scale - endAt(end, Math.min(height, box.top + 560 * scale));
  return { gap, stage: { width, height, phone: false, side: true, end, ...lapelOf(end, height, u, peak, wide), yarn: 2.6 * clamp(u, 1, 1.2), u, photo: { left, top: box.top, scale }, sheet, logo, rows, free } };
}

export function stageOf(m: Measured): Stage {
  const { width, height, phone, box, logo, rows } = m;
  const scale = box.width / 1280;
  if (!phone && width >= 1000)
    for (const slant of SLANTS) {
      const s = sideways(m, slant, clamp(height / 540, 0.62, 1.35));
      if (s.gap > 5) return s.stage;
    }
  const slope = phone ? -0.035 : -0.03;
  const end = [logo.top - (phone ? 17 : 34) - slope * width * 0.5, slope, 0] as const;
  const top = Math.max(0, Math.floor(Math.min(end[0], endAt(end, width)) - SHADE));
  // He is as large as his head and shoulders need over the end of the cloth.
  const room = endAt(end, width * 0.72) - (phone ? 6 : 70);
  const k = Math.max(width / 1280, Math.min(scale * (phone ? 1.25 : 1), room / 330));
  const photo = { left: clamp(width * 0.7 - 940 * k, width - 1280 * k, 0), top: Math.min(0, (phone ? 6 : 70) - HIM.hair * k + 8), scale: k };
  const free = { left: 16, top: endAt(end, 0) + 8, width: width - 32, height: Math.max(24, logo.top - endAt(end, 0)) };
  return { width, height, phone, side: false, end, lapel: [], gorge: null, yarn: phone ? 2.1 : 2.6, u: phone ? 0.66 : 0.85, photo, sheet: { left: 0, top, width, height: height - top }, logo, rows, free };
}

/** The still's own box moved to where we want it: css `transform` with its corner as origin. */
export function moveOf(s: Stage, box: Rect): string {
  const k = s.photo.scale / (box.width / 1280);
  if (Math.abs(k - 1) < 0.004 && Math.abs(s.photo.left - box.left) < 1 && Math.abs(s.photo.top - box.top) < 1) return "";
  return `translate(${(s.photo.left - box.left).toFixed(2)}px, ${(s.photo.top - box.top).toFixed(2)}px) scale(${k.toFixed(5)})`;
}
