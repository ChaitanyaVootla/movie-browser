/** The six letters of the title in the dark: where each one floats to, and how it gets there and back. Pure; `fall-stage.ts` draws them. */
import type { Rect } from "../kit";
import type { Room } from "./layout";
import { LANDINGS, smooth } from "./play";

/** Each letter's box on the pinned logo (1600 x 610): left, top, right, bottom. G E T / O U T. */
export const LOGO = "dJ3LNGrU9Mav7xkpcQb8N53ggWY";
const SHEET = { w: 1600, h: 610 };
export const BOXES: readonly (readonly [number, number, number, number])[] = [
  [0, 0, 385, 311],
  [396, 10, 704, 301],
  [715, 10, 1040, 301],
  [565, 314, 940, 609],
  [951, 324, 1278, 609],
  [1291, 324, 1599, 599],
];
export const COUNT = BOXES.length;

interface Goal {
  /** Where it hangs at the bottom: shares of the hero, and px towards us (minus = away). */
  x: number;
  y: number;
  z: number;
  turn: readonly [number, number, number];
  /** Later letters let go later (share of the way down). */
  late: number;
}
/** Spread over the dark, clear of the far window and of the cup. */
const WIDE: readonly Goal[] = [
  { x: 0.105, y: 0.44, z: 60, turn: [0.4, 0.62, -0.5], late: 0.1 },
  { x: 0.29, y: 0.28, z: -300, turn: [-0.45, 0.72, 0.42], late: 0 },
  { x: 0.43, y: 0.12, z: -600, turn: [0.5, 0.5, -0.7], late: 0.16 },
  { x: 0.372, y: 0.5, z: -200, turn: [-0.5, 0.6, 0.3], late: 0.06 },
  { x: 0.76, y: 0.84, z: -330, turn: [0.4, -0.55, 0.5], late: 0.12 },
  { x: 1.05, y: 0.3, z: -520, turn: [-0.45, -0.7, -0.85], late: 0.2 },
];
/** Where the cup stands at the right edge, the U hangs over it. */
const U_ASIDE: Goal = { ...WIDE[4], x: 0.99, y: 0.47 };
/** On a phone the words stand close under the title: the letters stay above them. */
const TALL: readonly Goal[] = [
  { x: 0.11, y: 0.49, z: 0, turn: [0.4, 0.5, -0.45], late: 0.1 },
  { x: 0.36, y: 0.54, z: -260, turn: [-0.45, 0.62, 0.35], late: 0 },
  { x: 0.9, y: 0.11, z: -420, turn: [0.5, -0.5, -0.6], late: 0.16 },
  { x: 0.55, y: 0.41, z: -160, turn: [-0.5, 0.5, 0.3], late: 0.06 },
  { x: 0.72, y: 0.53, z: -300, turn: [0.4, -0.6, 0.5], late: 0.12 },
  { x: 0.95, y: 0.38, z: -240, turn: [-0.45, -0.5, -0.7], late: 0.2 },
];

export interface Letter {
  /** Middle (layer px), depth, and turn about x, y, z. */
  at: [number, number, number, number, number, number];
  speed: [number, number, number, number, number, number];
  /** Half size (px). */
  half: [number, number];
  home: [number, number];
  /** 0 = in the title, 1 = lost in the dark. */
  away: number;
  /** After the flash it is not there until its word comes down. */
  shown: number;
}

export function lettersOf(logo: Rect): Letter[] {
  return BOXES.map(([x0, y0, x1, y1]) => {
    const [kx, ky] = [logo.width / SHEET.w, logo.height / SHEET.h];
    const home: [number, number] = [logo.left + ((x0 + x1) / 2) * kx, logo.top + ((y0 + y1) / 2) * ky];
    return { at: [home[0], home[1], 0, 0, 0, 0], speed: [0, 0, 0, 0, 0, 0], half: [((x1 - x0) / 2) * kx, ((y1 - y0) / 2) * ky], home, away: 0, shown: 1 };
  });
}

/** Where letter `i` wants to be at this depth. */
export function goalOf(l: Letter, i: number, depth: number, time: number, hero: Room): Letter["at"] {
  const g = !hero.phone && hero.aside && i === 4 ? U_ASIDE : (hero.phone ? TALL : WIDE)[i];
  const k = Math.min(1, Math.max(0, (depth - g.late * 0.5) / (1 - g.late * 0.5)));
  // First it only gives and sags, then it goes: slow at both ends.
  const go = k * k * (1.9 - 0.9 * k);
  const sag = Math.sin(Math.min(1, depth / 0.12) * Math.PI * 0.5) * (4 + 2.2 * ((i * 7) % 5)) * (hero.phone ? 0.5 : 1);
  const s = Math.sin(time * (0.34 + 0.05 * i) + i * 1.7);
  const c = Math.cos(time * (0.27 + 0.04 * i) + i * 2.3);
  return [
    l.home[0] + (g.x * hero.width - l.home[0]) * go + s * 10 * k,
    l.home[1] + (g.y * hero.height - l.home[1]) * go + sag * (1 - go) + c * 12 * k,
    g.z * go * (hero.phone ? 0.6 : 1),
    g.turn[0] * go + 0.16 * s * k,
    g.turn[1] * go + 0.2 * c * k,
    g.turn[2] * go + (i % 2 ? 0.02 : -0.024) * Math.min(1, depth / 0.1),
  ];
}

/** All letters one step on. `flash` = seconds since the flash (-1 = none). Returns true while one of them is not at home. */
export function stepLetters(list: readonly Letter[], dt: number, depth: number, flash: number, time: number, hero: Room): boolean {
  let moving = false;
  const slammed = flash >= 0 && flash < 1.6;
  list.forEach((l, i) => {
    if (slammed) {
      // They come from in front of the page and hit it, one word after the other.
      const land = LANDINGS[i < 3 ? 0 : 1];
      const t = Math.min(1, Math.max(0, (flash - land + 0.2) / 0.2));
      const ease = t * t * t;
      l.at = [l.home[0], l.home[1], 640 * (1 - ease), 0, 0, 0];
      l.speed = [0, 0, 0, 0, 0, 0];
      l.shown = smooth(0, 0.45, t);
      l.away = 0;
      moving = true;
      return;
    }
    l.shown = 1;
    const goal = goalOf(l, i, depth, time, hero);
    const w = 7.5 - i * 0.35;
    const n = Math.max(1, Math.ceil(dt / 0.016));
    for (let s = 0; s < n; s++)
      for (let k = 0; k < 6; k++) {
        l.speed[k] += ((goal[k] - l.at[k]) * w * w - 1.5 * w * l.speed[k]) * (dt / n);
        l.at[k] += l.speed[k] * (dt / n);
      }
    l.away = smooth(0.04, 0.8, depth - (hero.phone ? TALL : WIDE)[i].late * 0.3);
    const off = Math.hypot(l.at[0] - l.home[0], l.at[1] - l.home[1], l.at[2]) + 60 * Math.hypot(l.at[3], l.at[4], l.at[5]);
    if (depth > 0 || off > 0.12 || Math.hypot(...l.speed) > 1.5) moving = true;
    else {
      l.at = [l.home[0], l.home[1], 0, 0, 0, 0];
      l.speed = [0, 0, 0, 0, 0, 0];
    }
  });
  return moving;
}
