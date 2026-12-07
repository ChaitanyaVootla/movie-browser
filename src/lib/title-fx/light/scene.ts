/**
 * Where things are on a title hero, in canvas pixels, so every light can keep
 * its source over the photo and away from the title block.
 *
 * Desktop (>= 768 css px wide): the backdrop is height-fitted and anchored
 * right, its left edge faded; the logo and text sit on the left ~0-45%.
 * Mobile: the backdrop is a full-width 16:9 band on top; text sits below it.
 */

import type { Rgb3 } from "./util";

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface LightColors {
  accent: Rgb3;
  secondary: Rgb3;
  base: Rgb3;
}

/** The brightest region of the backdrop, mapped to canvas px. */
export interface Hotspot {
  x: number;
  y: number;
  /** 0..1 luminance of the spot (blurred). */
  lum: number;
  /** -1 (cool) .. 1 (warm). */
  warmth: number;
}

export interface Scene {
  /** Canvas size in canvas px. */
  w: number;
  h: number;
  /** Canvas px per css px. */
  px: number;
  mobile: boolean;
  /** Where the photo is clearly visible (not under the title block). */
  art: Rect;
  colors: LightColors;
  hot: Hotspot | null;
  /** An authored colour for the light (LayerSettings.color), or null for its own colours. */
  tint: Rgb3 | null;
}

export function buildArt(w: number, h: number, mobile: boolean): Rect {
  if (mobile) return { x: 0, y: 0, w, h: Math.min(h, (w * 9) / 16) };
  const imgW = (h * 16) / 9;
  const x0 = Math.max(0, w - imgW);
  const x = Math.max(x0 + imgW * 0.18, w * 0.42);
  return { x, y: 0, w: w - x, h };
}

/** A luminance grid of the backdrop (see hotspot.ts). */
export interface LumaGrid {
  gw: number;
  gh: number;
  aspect: number;
  luma: Float32Array;
  warm: Float32Array;
}

/** Find the brightest usable spot of the backdrop as it sits in this hero. */
export function pickHotspot(grid: LumaGrid, w: number, h: number, mobile: boolean): Hotspot | null {
  let dispW: number;
  let dispH: number;
  let ox: number;
  let oy: number;
  let maxY: number;
  let minX: number;
  if (mobile) {
    const boxW = w;
    const boxH = (w * 9) / 16;
    const sc = Math.max(boxW / grid.aspect, boxH);
    dispW = grid.aspect * sc;
    dispH = sc;
    ox = (boxW - dispW) * 0.5;
    oy = (boxH - dispH) * 0.2;
    maxY = boxH * 0.8;
    minX = w * 0.08;
  } else {
    dispH = h;
    dispW = h * grid.aspect;
    ox = w - dispW;
    oy = 0;
    maxY = h * 0.78;
    minX = Math.max(w * 0.5, ox + dispW * 0.25);
  }
  let best = -1;
  let bi = -1;
  for (let j = 0; j < grid.gh; j++) {
    for (let i = 0; i < grid.gw; i++) {
      const x = ox + ((i + 0.5) / grid.gw) * dispW;
      const y = oy + ((j + 0.5) / grid.gh) * dispH;
      if (x < minX || x > w * 0.97 || y > maxY || y < 0) continue;
      const v = grid.luma[j * grid.gw + i];
      if (v > best) {
        best = v;
        bi = j * grid.gw + i;
      }
    }
  }
  if (bi < 0 || best < 0.5) return null;
  const i = bi % grid.gw;
  const j = Math.floor(bi / grid.gw);
  return {
    x: ox + ((i + 0.5) / grid.gw) * dispW,
    y: oy + ((j + 0.5) / grid.gh) * dispH,
    lum: best,
    warmth: grid.warm[bi],
  };
}
