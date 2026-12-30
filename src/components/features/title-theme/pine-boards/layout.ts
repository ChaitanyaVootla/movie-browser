/** Where the planks jut into the picture (pure). They come from outside at the left; the title is burnt into the front one. */
import { clamp, type Rect } from "../kit/geometry";
import type { SurfaceScene } from "../kit/surface";

export interface PlankPlace {
  /** The front face of the front plank; its left end lies outside the hero. */
  left: number;
  top: number;
  right: number;
  bottom: number;
  /** The title as we burn it in: the page's own box, or smaller where a fighter would stand in it. */
  title: Rect;
  /** 1 = the size on a laptop. */
  size: number;
  /** One plank's thickness as we see it from above right, and the way to the next one behind it. */
  thick: { x: number; y: number };
  step: { x: number; y: number };
}

/** How high a plank's upper side shows, best first. */
const HIGH = [17, 14, 11, 8, 6.5];
const DEEP = 6;

/** `lip`: bare wood right of the title, at full size. */
function placeAs(s: SurfaceScene, share: number, high: number, lip = 30): PlankPlace {
  const width = s.ink.width * share;
  const height = s.ink.height * share;
  const low = s.ink.top + s.ink.height;
  const title = { left: s.phone ? s.ink.left + (s.ink.width - width) / 2 : s.ink.left, top: low - height, width, height };
  const size = clamp(width / 500, 0.5, 1.15);
  const under = Math.min(s.height, ...s.texts.filter((t) => t.top > s.ink.top + s.ink.height * 0.7).map((t) => t.top));
  const step = { x: 7 * size, y: -high * size };
  return {
    left: -60, title, size, step, thick: { x: step.x * 0.78, y: step.y * 0.78 },
    top: title.top - Math.max(16, 34 * size),
    bottom: Math.min(low + 30 * size, Math.max(low + 7, under - 11)),
    // On a wide screen they reach out of the page's dark into the light.
    right: Math.min(s.width - DEEP * step.x - 6, Math.max(title.left + width + lip * size, s.phone ? 0 : s.still.left + 70)),
  };
}

/** True where no part of a fighter is in front of the whole stack. */
export function clearOf(p: PlankPlace, people: SurfaceScene["people"]): boolean {
  const [right, top] = [p.right + DEEP * p.step.x + 8, p.top + DEEP * p.step.y - 6];
  return !people.some((a, i) => {
    const b = people[(i + 1) % people.length];
    return [0, 0.25, 0.5, 0.75].some((k) => {
      const [x, y] = [a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k];
      return x < right && y > top && y < p.bottom + 6;
    });
  });
}

export function placeFor(s: SurfaceScene): PlankPlace {
  for (let share = 1; share > 0.55; share -= 0.04)
    for (const high of HIGH) {
      const p = placeAs(s, share, high, share > 0.7 ? 30 : 15);
      if (p.top + DEEP * p.step.y > (s.phone ? 0 : 66) && clearOf(p, s.people)) return p;
    }
  return placeAs(s, s.phone ? 1 : 0.56, HIGH[HIGH.length - 1], 15);
}
