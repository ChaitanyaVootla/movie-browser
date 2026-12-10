/**
 * Where the amber lies: just right of the logo at its mid-height on desktop,
 * and in the picture's bottom-left above the logo on a phone. Positions are CSS
 * px in the layer's space.
 */

import { measureBackdrop, measureLogo, NAVBAR_PX, PHONE_WIDTH } from "../kit/hero-dom";
import { clamp, type Rect } from "../kit/geometry";
import type { AmberParams } from "./params";

/** The stone's height in stone widths. */
export const STONE_ASPECT = 0.8;

export interface AmberScene {
  width: number;
  height: number;
  phone: boolean;
  /** Stone width in px. */
  W: number;
  /** The stone's centre. */
  x: number;
  y: number;
  /** The light's reach in px (the radius it shows of the stone). */
  R: number;
  /** A click or tap inside this lights it fully. */
  hit: Rect;
}

/** Pure: the stone for a hero of this size, its logo and its picture box. */
export function amberScene(width: number, height: number, phone: boolean, params: AmberParams, logo: Rect | null, picture: Rect | null): AmberScene {
  let W: number;
  let x: number;
  let y: number;
  if (phone) {
    const picTop = picture && picture.height > 60 ? picture.top : 0;
    const picH = picture && picture.height > 60 ? picture.height : width * 0.5625;
    const floor = Math.min(picTop + picH, logo ? logo.top : Infinity) - 8;
    W = Math.round(clamp(picH * 0.4, 64, 92) * params.size);
    x = 14 + W / 2;
    y = Math.max(picTop + W * STONE_ASPECT * 0.5 + 8, floor - W * STONE_ASPECT * 0.5);
  } else {
    W = Math.round(clamp(height * 0.27, 104, 156) * params.size);
    const logoRight = logo ? logo.left + logo.width : width * 0.38;
    x = Math.min(logoRight + W * 0.5 + Math.max(26, W * 0.26), width * 0.56);
    const mid = logo ? logo.top + logo.height * 0.5 : height * 0.5;
    y = clamp(mid, NAVBAR_PX + 30 + W * STONE_ASPECT * 0.5, height - W * STONE_ASPECT * 0.5 - 40);
  }
  const hw = W * 0.62;
  const hh = W * STONE_ASPECT * 0.66;
  return { width, height, phone, W, x, y, R: W * params.reach, hit: { left: x - hw, top: y - hh, width: hw * 2, height: hh * 2 } };
}

/** Measures the hero. Reads layout: call on resize and while content streams in, never per frame. */
export function measureAmberScene(layer: HTMLElement, section: HTMLElement, params: AmberParams): AmberScene {
  const origin = layer.getBoundingClientRect();
  const width = Math.max(1, origin.width);
  const height = Math.max(1, origin.height);
  const logo = measureLogo(section, origin);
  const backdrop = measureBackdrop(section, origin);
  return amberScene(width, height, window.innerWidth < PHONE_WIDTH, params, logo, backdrop?.rect ?? null);
}
