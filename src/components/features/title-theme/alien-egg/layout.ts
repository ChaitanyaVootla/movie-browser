/**
 * Where the egg stands, in layer space: beside the logo on desktop (its base a
 * little under the logo's foot), at the foot of the picture above the logo on
 * a phone.
 */

import { PHONE_WIDTH, heroLogoElement, relRect } from "../kit/hero-dom";
import { logoInkBox } from "../kit/logo-pixels";
import { clamp, type Rect } from "../kit/geometry";
import type { AlienEggParams } from "./params";

export interface EggScene {
  width: number;
  height: number;
  phone: boolean;
  /** The egg's height, px. */
  H: number;
  /** The middle of its base. */
  x: number;
  y: number;
}

/** Pure: the egg's height for a hero of this size. */
export function eggHeight(height: number, phone: boolean, size: number): number {
  return Math.round((phone ? clamp(height * 0.2, 78, 96) : clamp(height * 0.31, 120, 176)) * size);
}

/** Pure: the scene, given the hero's size and where the logo is. */
export function eggScene(width: number, height: number, phone: boolean, params: AlienEggParams, logo: Rect | null): EggScene {
  const H = eggHeight(height, phone, params.size);
  if (phone) {
    const x = clamp(width * params.phoneX, H * 0.5, width - H * 0.5);
    // Its base in the seam between the picture and the logo.
    const y = logo ? logo.top - 4 : height * 0.5;
    return { width, height, phone, H, x, y: Math.max(H * 1.05, y) };
  }
  const autoX = logo ? Math.max(logo.left + logo.width + H * 0.62, width * 0.43) : width * 0.5;
  const x = clamp(params.x > 0 ? params.x * width : autoX, H * 0.6, width - H * 0.6);
  const autoY = logo ? logo.top + logo.height + H * 0.3 : height * 0.66;
  const y = clamp(params.y > 0 ? params.y * height : autoY, H * 1.1, height - 14);
  return { width, height, phone, H, x, y };
}

/** Pure: how far the lips want to open (0..1) for a pointer `d` px from the egg's middle. */
export function openFor(d: number, H: number): number {
  const near = H * 1.0;
  const far = H * 2.7;
  const t = clamp((far - d) / (far - near), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Pure: one step of the lips toward `target`: slow to part, slower to close, never a snap. */
export function stepOpen(open: number, target: number, dt: number): number {
  const d = target - open;
  const rate = d > 0 ? clamp(d * 1.5, 0.05, 0.42) : clamp(d * 1.1, -0.3, -0.04);
  const next = open + rate * dt;
  return d > 0 ? Math.min(target, next) : Math.max(target, next);
}

/** Measures the hero. Reads layout: call on resize and while content streams in, never per frame. */
export function measureEggScene(layer: HTMLElement, section: HTMLElement, params: AlienEggParams): EggScene {
  const origin = layer.getBoundingClientRect();
  const phone = window.innerWidth < PHONE_WIDTH;
  const el = heroLogoElement(section);
  const r = el?.getBoundingClientRect();
  const box = r && r.width > 8 && r.height > 8 ? relRect(r, origin) : null;
  const ink = box && el instanceof HTMLImageElement && el.naturalWidth > 0 ? logoInkBox(el, box) : box;
  return eggScene(Math.max(1, origin.width), Math.max(1, origin.height), phone, params, ink);
}
