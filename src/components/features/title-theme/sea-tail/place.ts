/** Sea tail: where the water begins, where she may come up and how high there. Pure. */
import { clamp, type Rect } from "../kit/geometry";
import type { SurfaceScene } from "../kit/surface/measure";
import type { Move } from "../nailed-door/aside";
import { TALL } from "./pose";

export const PICTURE = "tlkN3WHdvnVl11IkU5k59X38iYb";
/** Where sea and sky meet, share of the still's height. */
const HORIZON = 0.612;
/** The fire of his left pistol begins here, share of the still's width. */
const MUZZLE = 0.185;

/** Jack: both pistols, arms, hat, coat; shares of the still. */
export const PEOPLE: readonly (readonly [number, number])[] = [
  [0.18, 0.33], [0.2, 0.318], [0.27, 0.32], [0.29, 0.318], [0.33, 0.325], [0.4, 0.322], [0.462, 0.326], [0.468, 0.26], [0.478, 0.2], [0.51, 0.176], [0.537, 0.2],
  [0.546, 0.26], [0.556, 0.326], [0.62, 0.332], [0.69, 0.34], [0.718, 0.312], [0.75, 0.312], [0.81, 0.318], [0.845, 0.325], [0.845, 0.342], [0.76, 0.345], [0.727, 0.372],
  [0.73, 0.43], [0.69, 0.446], [0.62, 0.42], [0.566, 0.408], [0.57, 0.52], [0.582, 0.61], [0.6, 0.67], [0.595, 0.76], [0.435, 0.76], [0.432, 0.7], [0.448, 0.6],
  [0.458, 0.5], [0.453, 0.42], [0.4, 0.425], [0.328, 0.44], [0.324, 0.38], [0.285, 0.372], [0.27, 0.345], [0.18, 0.345],
];

export interface SeaScene extends SurfaceScene {
  /** Where the sky ends, css px. */
  horizon: number;
  /** Where she stands at rest: a point on the water, and her size there (1 = the drawn size). */
  home: { x: number; y: number };
  size: number;
  /** From here to there the layer gives way to the page's own picture. */
  end: readonly [from: number, to: number];
  /** From here down our water lies before the still. */
  shore: readonly [from: number, to: number];
}

export function placeSea(s: SurfaceScene): SeaScene {
  const { still, ink, width, height } = s;
  const horizon = still.top + HORIZON * still.height;
  const muzzle = still.left + MUZZLE * still.width;
  const shore = [still.top + 0.69 * still.height, still.top + 0.8 * still.height] as const;
  if (s.phone) {
    const size = (still.height * 0.8) / TALL;
    return { ...s, horizon, home: { x: width * 0.122, y: still.top + 0.86 * still.height }, size, end: [width * 0.02, width * 0.16], shore };
  }
  const beside = ink.top < horizon && ink.left + ink.width < muzzle;
  const y = beside ? Math.min(horizon + 0.17 * height, height - 96) : Math.min(horizon + 0.14 * height, ink.top - 24);
  const size = clamp((y - (beside ? 0.075 : 0.05) * height) / TALL, 0.4, 1.5);
  const gap = muzzle - (ink.left + ink.width);
  const x = beside ? ink.left + ink.width + clamp(gap * 0.49, 70 * size, 250 * size) : clamp(muzzle - 130 * size, 110 * size, width * 0.4);
  return { ...s, horizon, home: { x, y }, size, end: [still.left + 0.02 * still.width, still.left + 0.2 * still.width], shore };
}

/** How big something on the water is there, 1 at her own place. */
export const nearness = (s: SeaScene, y: number) => clamp(Math.sqrt(Math.max(1, y - s.horizon) / (s.home.y - s.horizon)), 0.3, 1.3);

/** The page's still goes to the right, so that the tail has room between the title and his pistol. */
export function jackBeside(hero: { width: number; height: number }, still: Rect, titleRight: number): Move {
  if (still.width > hero.width) {
    // A tall tablet: he stands at the right edge, smaller, she rises left of him.
    const scale = 0.78;
    return { left: hero.width - 0.68 * still.width * scale, top: still.top, scale };
  }
  const room = titleRight + 262 * (still.height / 540) - (still.left + MUZZLE * still.width);
  // On a narrow window his right arm may leave the picture, never his face.
  const last = 0.64 + 0.21 * clamp((hero.width - 1024) / 376, 0, 1);
  return { left: still.left + clamp(room, 0, (1 - last) * still.width), top: still.top, scale: 1 };
}

export interface Air {
  toPeople(x: number, y: number): number;
  toLetters(x: number, y: number): number;
}

/** How far she can come up at (x, y) without touching him or the title: 0 not at all .. 1 all of her. */
export function headroom(s: SeaScene, air: Air, x: number, y: number): number {
  const k = s.size * nearness(s, y);
  const { ink } = s;
  const free = (px: number, py: number) => {
    const inTitle = px > ink.left - 8 && px < ink.left + ink.width + 8 && py > ink.top - 8 && py < ink.top + ink.height + 8;
    return !inTitle && air.toPeople(px, py) > 10 && !s.texts.some((t) => px > t.left - 14 && px < t.left + t.width + 14 && py > t.top - 10 && py < t.top + t.height + 10);
  };
  for (let up = 0; up < 1; up += 0.05) {
    const top = up * TALL * k;
    // The fluke is wide, what follows it is not.
    const half = (up < 0.12 ? 40 : 100) * k;
    if (![-half, 0, half].every((d) => free(x + d, y - top)) || !free(x - 40 * k, y - top + 60 * k * Math.min(1, up * 3)) || !free(x + 40 * k, y - top + 60 * k * Math.min(1, up * 3))) return Math.max(0, up - 0.1);
  }
  return 1;
}

/** The place nearest to (x, y) where at least a third of her fits, and how much of her. */
export function berth(s: SeaScene, air: Air, x: number, y: number): { x: number; y: number; up: number } {
  const at = { x: clamp(x, 40, s.width - 40), y: clamp(y, s.horizon + 0.3 * (s.home.y - s.horizon), s.home.y + 0.35 * (s.height - s.home.y)) };
  for (let d = 0; d < s.width; d += 24)
    for (const px of d ? [at.x - d, at.x + d] : [at.x]) {
      if (px < 30 || px > s.width - 30) continue;
      const up = headroom(s, air, px, at.y);
      if (up >= 0.34) return { x: px, y: at.y, up };
    }
  return { ...s.home, up: 1 };
}
