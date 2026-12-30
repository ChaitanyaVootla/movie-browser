/** The photograph on its way up: where it hangs, how small, how bent, at every depth. Pure. */
import type { Rect } from "../kit";
import type { Room } from "./layout";
import { smooth } from "./play";

export interface WindowNow {
  x: number;
  y: number;
  scale: number;
  roll: number;
  /** Tipped towards us (perspective), bulged like old glass, and how soft its edge is (shares of half its height). */
  tipX: number;
  tipY: number;
  bulge: number;
  soft: number;
}

/** How small it gets: its width at the bottom, px. */
const SMALL = { desktop: 132, phone: 66 };
/** Where he looks up to: shares of the hero (phones: of the picture). */
const HIGH = { desktop: { x: 0.66, y: 0.21 }, phone: { x: 0.62, y: 0.27 } };

/** The one who falls: he leaves the picture small-bodied and near, and sinks away from it, turning slowly. */
export function manAt(depth: number, time: number, hero: Room) {
  const k = smooth(0.3, 1, depth);
  const [x, y] = hero.phone ? [0.3, 0.3] : hero.aside ? [0.6, 0.56] : [0.825, 0.66];
  const size = hero.phone ? 0.12 : 0.185;
  return {
    x: hero.width * (x - (hero.phone ? 0 : 0.13) * (1 - k) + 0.012 * Math.sin(time * 0.4)),
    y: hero.height * (y - 0.42 * (1 - k) + 0.014 * Math.sin(time * 0.53)),
    half: hero.height * size * (1.55 - 0.55 * k),
    shown: smooth(0.42, 0.8, depth),
    lean: [0.62 - 0.3 * k + 0.1 * Math.sin(time * 0.37), -0.35 + 0.16 * Math.sin(time * 0.29), 0.5 + 0.12 * Math.sin(time * 0.33) - 0.5 * (1 - k)] as const,
  };
}

/** Where the picture hangs. */
export function windowAt(depth: number, time: number, knock: number, picture: Rect, hero: Room): WindowNow {
  const least = (hero.phone ? SMALL.phone : SMALL.desktop) / picture.width;
  // The first bit is a chair giving way: the picture slides up; then it leaves, faster and faster and slower again far away.
  const give = Math.sin(Math.min(1, depth / 0.14) * Math.PI * 0.5);
  const go = smooth(0.0, 1.0, depth) * 0.75 + depth * depth * 0.25;
  const scale = Math.exp(Math.log(least) * go) * (1 - 0.018 * give * (1 - go));
  const near = (scale - least) / (1 - least);
  const high = hero.phone ? HIGH.phone : HIGH.desktop;
  const end = { x: hero.width * high.x, y: hero.phone ? picture.top + picture.height * high.y : hero.height * high.y };
  const middle = { x: picture.left + picture.width / 2, y: picture.top + picture.height / 2 };
  const lift = -hero.height * 0.055 * give * near * (hero.phone ? 0.5 : 1);
  const s = smooth(0.1, 0.8, depth);
  return {
    x: end.x + (middle.x - end.x) * near + s * 9 * Math.sin(time * 0.5) + knock * 1.6,
    y: end.y + (middle.y - end.y) * near + lift + s * 6 * Math.sin(time * 0.37 + 1) + knock * 1.1,
    scale,
    roll: s * (0.05 * Math.sin(time * 0.31) - 0.045),
    tipX: s * 0.05 * Math.sin(time * 0.43 + 2),
    tipY: -0.13 * s,
    bulge: 0.12 * smooth(0.02, 0.4, depth),
    soft: 0.0015 + 0.34 * smooth(0, 0.3, depth),
  };
}
