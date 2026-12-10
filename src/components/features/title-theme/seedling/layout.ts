/**
 * Where the boot stands, in layer space: on the logo's letter tops (from the
 * logo's real pixels when they can be read, else a fixed drop under the top
 * of its box), and how much room the seedling has above it.
 */

import { NAVBAR_PX, PHONE_WIDTH, heroLogoElement, relRect } from "../kit/hero-dom";
import { logoInkBox } from "../kit/logo-pixels";
import type { Rect } from "../kit/geometry";
import { BOOT_ASPECT, SOIL } from "./paint";
import type { SeedlingParams } from "./params";

export interface SeedlingScene {
  width: number;
  height: number;
  phone: boolean;
  /** Boot height, px, and its top-left. */
  H: number;
  bootLeft: number;
  bootTop: number;
  /** The seedling's foot (in the soil). */
  footX: number;
  footY: number;
  /** One stem unit, px, and the longest the stem may grow (stem units). */
  U: number;
  maxLength: number;
}

/** Pure: the boot's height for a hero of this size. */
export function bootHeight(height: number, phone: boolean, size: number): number {
  return Math.round((phone ? Math.min(60, Math.max(48, height * 0.125)) : Math.min(92, Math.max(64, height * 0.155))) * size);
}

/**
 * Pure: the y the sole rests on, from the letter tops under it (per column of
 * `ink`'s width; Infinity = no letter): a level
 * near the top of what is under it (a speck above the letters does not count). Null without tops.
 */
export function groundFromTops(tops: Float32Array | null, ink: Rect, x0: number, x1: number): number | null {
  if (!tops || tops.length < 4) return null;
  const scale = ink.width / tops.length;
  const a = Math.max(0, Math.floor((x0 - ink.left) / scale));
  const b = Math.min(tops.length - 1, Math.ceil((x1 - ink.left) / scale));
  const ys: number[] = [];
  for (let i = a; i <= b; i++) if (Number.isFinite(tops[i])) ys.push(tops[i]);
  if (ys.length < 3) return null;
  ys.sort((p, q) => p - q);
  // The level of the tallest letter parts under the sole (an L is mostly its low foot: the boot bridges to its stem).
  return ink.top + ys[Math.floor(ys.length * 0.12)] * scale;
}

/** Pure: the scene, given where the letters are and the ground under the boot. */
export function seedlingScene(width: number, height: number, phone: boolean, params: SeedlingParams, ink: Rect | null, ground: number | null): SeedlingScene {
  const H = bootHeight(height, phone, params.size);
  const W = H * BOOT_ASPECT;
  const box = ink ?? { left: width * 0.05, top: height * 0.5, width: width * 0.3, height: height * 0.15 };
  const cx = Math.min(width - W / 2 - 4, Math.max(W / 2 + 4, box.left + box.width * (phone ? params.phoneX : params.x)));
  const gy = ground ?? box.top + box.height * params.drop;
  const bootLeft = cx - W / 2;
  const bootTop = gy - H + 1;
  const footX = bootLeft + SOIL.x * H;
  const footY = bootTop + SOIL.y * H;
  const U = H * 0.62;
  const ceiling = phone ? 10 : NAVBAR_PX + 8;
  // Room for the stem and the tip leaf above it.
  const maxLength = Math.min(1.6, Math.max(0.7, (footY - ceiling - U * 0.5) / U));
  return { width, height, phone, H, bootLeft, bootTop, footX, footY, U, maxLength };
}

export interface LogoMeasure {
  ink: Rect | null;
  img: HTMLImageElement | null;
  width: number;
  height: number;
  phone: boolean;
}

/** Measures the hero's logo. Reads layout: call on resize and while content streams in, never per frame. */
export function measureSeedlingLogo(layer: HTMLElement, section: HTMLElement): LogoMeasure {
  const origin = layer.getBoundingClientRect();
  const el = heroLogoElement(section);
  const r = el?.getBoundingClientRect();
  const box = r && r.width > 8 && r.height > 8 ? relRect(r, origin) : null;
  const img = el instanceof HTMLImageElement && el.naturalWidth > 0 ? el : null;
  return {
    ink: box ? (img ? logoInkBox(img, box) : box) : null,
    img,
    width: Math.max(1, origin.width),
    height: Math.max(1, origin.height),
    phone: window.innerWidth < PHONE_WIDTH,
  };
}
