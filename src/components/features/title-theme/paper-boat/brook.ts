/**
 * Where the rain water lies in the hero, seen by one camera. World: X in px along the stream (screen px where the
 * title stands), h up from the water, d towards the viewer; d = 0 is the line the letters stand on. Pure.
 */
import { clamp, lerp, smoothstep, type LogoLedge, type PictureView, type Rect } from "../kit";
import { BOY_LEFT, BOY_RIGHT, PICTURE_WIDTH } from "./figures";

export interface Brook {
  width: number;
  height: number;
  phone: boolean;
  ink: Rect;
  /** Centre column, horizon line, height over the water, distance to the title. */
  cam: { x: number; y: number; rise: number; reach: number };
  /** The water's line at the letters, screen y. */
  foot: number;
  /** px per half page width where the title stands (the boat is 1.76 of them long). */
  unit: number;
  /** The far end of the water that catches light, d. */
  far: number;
  /** The near bank: just over the text, then (between `from` and `to`, screen x) down to the hero's end. */
  bank: { text: number; from: number; to: number; end: number };
  /** The middle of the current: d before and after the bend. */
  lane: { a: number; b: number; from: number; to: number };
  /** px per second in the middle of the current. */
  speed: number;
  /** The street lamp, screen px, and how wide its light is. */
  lamp: { x: number; y: number; r: number };
  /** Where a new page may come down, screen x. */
  drop: { from: number; to: number };
  picture: PictureView | null;
}

export interface Spot {
  x: number;
  y: number;
  /** Size there; 1 where the title stands. */
  s: number;
}

export function project(b: Brook, X: number, h: number, d: number): Spot {
  const s = b.cam.reach / Math.max(20, b.cam.reach - d);
  return { x: b.cam.x + (X - b.cam.x) * s, y: b.cam.y + (b.cam.rise - h) * s, s };
}

/** The water (or a plane `h` over it) under a point of the screen. Points over the horizon land far away. */
export function ground(b: Brook, x: number, y: number, h = 0): { x: number; d: number } {
  const s = Math.max(0.12, (y - b.cam.y) / Math.max(1, b.cam.rise - h));
  return { x: b.cam.x + (x - b.cam.x) / s, d: b.cam.reach * (1 - 1 / s) };
}

/** The screen y where the water ends for a column of the screen: a slow curve, so that no shore is seen. */
export const bankY = (b: Brook, x: number): number => lerp(b.bank.text, b.bank.end, smoothstep(b.bank.from, b.bank.to, x));

export const laneAt = (b: Brook, X: number): number => lerp(b.lane.a, b.lane.b, smoothstep(b.lane.from, b.lane.to, X));
/** Half the current's width, px: it widens where the bank opens. */
export const laneHalf = (b: Brook, X: number): number => b.unit * lerp(0.75, 1.5, smoothstep(b.lane.from, b.lane.to, X));

/** `text` = the boxes under the title that must stay dry. */
export function placeBrook(l: LogoLedge, text: readonly Rect[], picture: PictureView | null, params: { size: number; current: number }): Brook {
  const ink = l.ink ?? { left: l.width * 0.034, top: l.height * 0.27, width: l.width * 0.14, height: l.height * 0.33 };
  const { width, height, phone } = l;
  const foot = ink.top + ink.height * 0.955;
  const cam = phone ? { x: width / 2, y: foot - 58, rise: 58, reach: 330 } : { x: width / 2, y: foot - 150, rise: 150, reach: 700 };
  const base = { width, height, cam };
  const below = text.filter((r) => r.top > ink.top + ink.height * 0.8 && r.width > 1);
  const textTop = Math.min(foot + (phone ? 40 : 90), ...below.map((r) => r.top)) - (phone ? 3 : 7);
  const textRight = Math.max(ink.left + ink.width, ...below.map((r) => r.left + r.width));
  const wide = !phone && width - textRight > 220;
  const bank = wide ? { text: textTop, from: textRight - 30, to: textRight + 300, end: height + 30 } : { text: textTop, from: width * 4, to: width * 5, end: textTop };
  const unit = (phone ? 57 : 112 * clamp(width / 1440, 1, 1.2)) * params.size;
  const depth = (y: number) => cam.reach * (1 - cam.rise / Math.max(1, y - cam.y));
  const a = phone ? 2 : -4;
  const b = wide ? clamp(depth(foot + (height - foot) * 0.36), 60, 250) : a;
  const under = (x: number, d: number) => cam.x + ((x - cam.x) * (cam.reach - d)) / cam.reach;
  const lane = wide ? { a, b, from: under(textRight - 40, a), to: under(textRight + 330, b) } : { a, b, from: width, to: width * 2 };
  const boy = picture && { left: picture.x + BOY_LEFT * PICTURE_WIDTH * picture.scale, right: picture.x + BOY_RIGHT * PICTURE_WIDTH * picture.scale };
  const titleRight = ink.left + ink.width;
  const gap = boy ? boy.left - titleRight : width * 0.4;
  const lamp = phone
    ? { x: width * 0.16, y: Math.max(40, cam.y - 80), r: 0.6 }
    : gap > 170
      ? { x: titleRight + gap * 0.62, y: Math.max(92, cam.y - 62), r: 1 }
      : { x: Math.min(width * 0.38, (boy?.right ?? titleRight) + 14), y: Math.max(100, cam.y - 240), r: 0.9 };
  const drop = phone ? { from: ink.left * 0.5, to: ink.left * 0.5 } : gap > 420 ? { from: titleRight + unit * 1.25, to: (boy?.left ?? width) - unit * 1.35 } : { from: Math.max(titleRight, boy?.right ?? 0) + unit * 0.7, to: Math.max(titleRight, boy?.right ?? 0) + unit * 0.7 };
  return { ...base, phone, ink, foot, unit, far: phone ? -430 : -330, bank, lane, speed: (phone ? 34 : 80) * params.current, lamp, drop, picture };
}
