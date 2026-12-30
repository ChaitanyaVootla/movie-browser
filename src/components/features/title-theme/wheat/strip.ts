/**
 * The field past the picture's edge is made of the picture's own wheat: tall patches of it, moved
 * sideways (the depth stays, so every ear keeps its size and blur) and joined along ragged, strand-like
 * edges. Below the picture's foot (phones) its nearest rows go on, larger. Pure: the plan only.
 */
import { between, type Rng } from "../kit";
import { ridge, SIZE } from "./outline";

export interface Patch {
  /** Target box and the source's top-left (picture px); `zoom` = target px per source px. */
  x: number;
  y: number;
  w: number;
  h: number;
  sx: number;
  sy: number;
  zoom: number;
}

/** The part of the photograph left of the man that is field and nothing else. */
const FROM = [4, 772] as const;
const WIDE = 236;
const STEP = 128;

export function patches(x0: number, yBot: number, drop: number, rng: Rng): Patch[] {
  const out: Patch[] = [];
  const used: number[] = [];
  const pick = () => {
    let best: number = FROM[0];
    let room = -1;
    for (let k = 0; k < 7; k++) {
      const at = between(rng, FROM[0], FROM[1] - WIDE);
      const gap = Math.min(...used.slice(-4).map((u) => Math.abs(u - at)), 9999);
      if (gap > room) [best, room] = [at, gap];
    }
    used.push(best);
    return best;
  };
  for (let x = -WIDE + 62; x > x0 - WIDE; x -= STEP) {
    const sx = pick();
    const mid = x + WIDE / 2;
    const lower = ridge(mid, drop) - ridge(sx + WIDE / 2);
    const y = 440 + lower;
    out.push({ x, y, w: WIDE, h: SIZE.height - 440, sx, sy: 440, zoom: 1 });
  }
  if (yBot > SIZE.height + 4) {
    for (let y = SIZE.height - 70; y < yBot; y += 120) {
      const zoom = 1.25 + (y - SIZE.height) / 420;
      for (let x = -40 - between(rng, 0, 90); x < SIZE.width; x += 190 * zoom) {
        out.push({ x, y, w: 270 * zoom, h: 170 * zoom, sx: between(rng, 10, SIZE.width - 300), sy: between(rng, 535, 545), zoom });
      }
    }
  }
  return out;
}
