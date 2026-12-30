/** Where everything is: pure numbers from the measured hero. Layer px, y down (`V3`s are in the world: y up). */
import { clamp, ledgeLevel, unionRect, type LogoLedge, type Rect } from "../kit";
import { HALF, TOP } from "./case-shape";
import { CASE_YAW } from "./case-pose";
import { letterGround, type Ground } from "./ground";
import { letterBox } from "./loot";
import { headed, type V3 } from "./vec";
import { CASE_TILT, onLayer } from "./view";

/** How the page fades the photograph: width of the fade on its left, height of the one at its foot, and how far above the picture's foot that ends (px). */
export interface Veil {
  left: number;
  bottom: number;
  lift: number;
}
/** The title as the Niffler sees it. */
export interface TitleScene {
  ground: Ground;
  /** His size up there, px per unit. */
  size: number;
  /** The letter he wants, and whether it can be taken (its pixels are known). */
  letter: Rect;
  steal: boolean;
  /** The end of FIND THEM he jumps to first; the top of the S, where he can reach the C; from where to where he runs along FANTASTIC. */
  step: number;
  stand: number;
  run: readonly [number, number];
}
export interface HeroScene {
  width: number;
  height: number;
  phone: boolean;
  ink: Rect | null;
  /** The whole photograph on the layer (parts of it may be off screen), and where the hero shows it. */
  picture: Rect | null;
  shown: Rect;
  veil: Veil;
  lens: V3;
  /** Middle of the case's floor, world, and px per unit of the case. */
  foot: V3;
  unit: number;
  /** The case's outline on the layer when it stands still. */
  body: Rect;
  /** The words under the title: nothing stays in front of them. */
  words: Rect[];
  /** All of them but the title, in one box. */
  column: Rect | null;
  title: TitleScene | null;
  /** Free road in front of the case, where he comes down first; null = there is none. */
  road: V3 | null;
}

/** The case's outline on the layer for a foot and a size. */
export function caseOutline(foot: V3, unit: number, lens: V3): Rect {
  let [l, t, r, b] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const x of [-HALF.x, HALF.x])
    for (const y of [0, TOP])
      for (const z of [-HALF.z, HALF.z]) {
        const w = headed(CASE_YAW, [x * unit, y * unit, z * unit]);
        const p = onLayer([foot[0] + w[0], foot[1] + w[1], foot[2] + w[2]], foot, CASE_TILT, lens);
        [l, t, r, b] = [Math.min(l, p.x), Math.min(t, p.y), Math.max(r, p.x), Math.max(b, p.y)];
      }
  return { left: l, top: t, width: r - l, height: b - t };
}

/** Places on this one logo, in shares of its ink. */
function titleOf({ ink, tops }: LogoLedge, unit: number, takes: boolean): TitleScene | null {
  if (!ink || !tops) return null;
  const at = (share: number) => ink.left + share * ink.width;
  const size = Math.min(unit * 0.056, ink.width / 350);
  // Another logo than the one this was measured on: he still climbs it, but takes nothing.
  const known = takes && ledgeLevel(tops, ink, at(0.84), at(0.9)) !== null;
  return { ground: letterGround(ink, tops, size), size, letter: letterBox(ink), steal: known, step: at(0.975), stand: at(0.868), run: [at(0.2), at(0.66)] };
}

/** The middle of the free road left of Newt, and where his coat begins (shares of the picture). */
const ROAD_U = 0.272;
const COAT_U = 0.46;
const COAT_END = 0.8;

export function layOut(l: LogoLedge, picture: Rect | null, shown: Rect, words: Rect[], veil: Veil, size: number, takes: boolean): HeroScene | null {
  const { width, height, phone } = l;
  if (!picture || width < 300) return null;
  // The hero of a phone is a picture with the words under it; elsewhere the picture is as tall as the hero.
  const tall = phone ? shown.top + shown.height : height;
  const lens: V3 = [width * 0.5, -tall * 0.4, Math.max(1050, width * 0.85)];
  const floor = phone ? Math.min(tall - 26, ...words.map((r) => r.top - 7)) : tall - clamp(tall * 0.075, 30, 48);
  const road = picture.left + picture.width * ROAD_U;
  const coat = picture.left + picture.width * COAT_U;
  const gap = 18;
  let best: { foot: V3; unit: number; body: Rect } | null = null;
  let worth = -Infinity;
  const most = (phone ? 104 : clamp(tall * 0.31, 110, 190)) * size;
  for (let h = most; h >= (phone ? 60 : 84); h -= 4) {
    let foot: V3 = [road, -floor, 0];
    const probe = caseOutline(foot, 1, lens);
    const unit = h / probe.height;
    let body = caseOutline(foot, unit, lens);
    // Up so that its lowest corner stands on the floor line, then clear of the words, the edges and most of the coat.
    foot = [foot[0], foot[1] + (body.top + body.height - floor), 0];
    body = caseOutline(foot, unit, lens);
    const beside = words.filter((r) => r.top < body.top + body.height && r.top + r.height > body.top - 6);
    const from = Math.max(phone ? 6 : 14, ...beside.map((r) => r.left + r.width + gap));
    const to = Math.min(width - 12, Math.max(coat + body.width * 0.12, from + body.width)) - body.width;
    if (from > width - 12 - body.width) continue;
    const dx = clamp(body.left, from, Math.max(from, to)) - body.left;
    foot = [foot[0] + dx, foot[1], 0];
    body = caseOutline(foot, unit, lens);
    // Better a little smaller on the free road than large in front of Newt (right of him there is road again).
    const over = Math.max(0, Math.min(body.left + body.width, picture.left + picture.width * COAT_END) - Math.max(body.left, coat)) / body.width;
    const value = h / most - Math.max(0, over - 0.12) * 1.3;
    if (value <= worth) continue;
    worth = value;
    best = { foot, unit, body };
  }
  if (!best) return null;
  const { body, foot, unit } = best;
  const column = unionRect(words.filter((r) => !l.ink || r.top > l.ink.top + l.ink.height * 0.8));
  const landing: V3 | null = body.left > unit * 8.5 ? [body.left - unit * 1.7, foot[1], unit * 2.4] : null;
  return { width, height, phone, ink: l.ink, picture, shown, veil, lens, words, column, ...best, title: titleOf(l, unit, takes), road: landing };
}
