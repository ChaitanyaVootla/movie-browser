/** The film's title is one long line. As sand it is built up in two: blocks on top of each other, as wide as each other. */
import { clamp, type Rect } from "../kit";
import type { SurfaceScene } from "../kit/surface";

/** Parts of the logo picture, in shares of its box: the word up to its hyphen, and the rest without the small mark at its end. */
const PARTS = [{ x: 0, y: 0.05, w: 0.5504, h: 0.86 }, { x: 0.5506, y: 0, w: 0.437, h: 0.98 }] as const;

export interface TitleLine { to: Rect; from: Rect }
export interface Title { box: Rect; lines: readonly [TitleLine, TitleLine]; middle: number }

export function titleOf(s: Pick<SurfaceScene, "ink" | "phone" | "width" | "people">): Title {
  const { ink } = s;
  const foot = ink.top + ink.height;
  const left = s.phone ? 16 : ink.left;
  const man = Math.min(s.width, ...s.people.filter((p) => p.y > foot - 230 && p.y < foot + 20).map((p) => p.x));
  const wide = s.phone ? s.width * 0.66 : clamp(Math.min(ink.width * 1.06, man - left - 34), 260, 640);
  const gap = wide * 0.016;
  const tall = PARTS.map((p) => (wide * p.h * ink.height) / (p.w * ink.width));
  const top = foot - tall[0] - tall[1] - gap;
  const line = (i: 0 | 1, y: number): TitleLine => ({
    to: { left, top: y, width: wide, height: tall[i] },
    from: { left: ink.left + PARTS[i].x * ink.width, top: ink.top + PARTS[i].y * ink.height, width: PARTS[i].w * ink.width, height: PARTS[i].h * ink.height },
  });
  return { box: { left, top, width: wide, height: foot - top }, lines: [line(0, top), line(1, top + tall[0] + gap)], middle: top + tall[0] + gap / 2 };
}

/** Css px to the outline of the title as it stands there; `flat` measures the logo picture. */
export function toTitle(t: Title, flat: (x: number, y: number) => number, x: number, y: number): number {
  const { to, from } = t.lines[y < t.middle ? 0 : 1];
  const k = from.width / to.width;
  const [cx, cy] = [clamp(x, to.left, to.left + to.width), clamp(y, to.top, to.top + to.height)];
  return flat(from.left + (cx - to.left) * k, from.top + (cy - to.top) * k) / k + Math.hypot(x - cx, y - cy);
}

export const TITLE_GLSL = `
/** Css px to the outline of the title in its two lines. */
float titleAt(vec2 p){
  bool up=p.y<uMiddle; vec4 to=up?uTo0:uTo1,from=up?uFrom0:uFrom1; float k=from.z/to.z;
  vec2 c=clamp(p,to.xy,to.xy+to.zw);
  return inkAt(from.xy+(c-to.xy)*k)/k+length(p-c);
}`;
export const TITLE_UNIFORMS = { uTo0: "vec4", uTo1: "vec4", uFrom0: "vec4", uFrom1: "vec4", uMiddle: "float", uTitle: "vec4" } as const;
const flat = (r: Rect) => [r.left, r.top, r.width, r.height];
export const titleValues = (t: Title) => ({ uTo0: flat(t.lines[0].to), uTo1: flat(t.lines[1].to), uFrom0: flat(t.lines[0].from), uFrom1: flat(t.lines[1].from), uMiddle: t.middle, uTitle: flat(t.box) });
