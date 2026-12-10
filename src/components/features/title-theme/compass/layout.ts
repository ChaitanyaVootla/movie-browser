/**
 * Where the compass lies: in the seam just right of the logo on desktop (at
 * about 0.43 w, 0.32 h, never under the navbar, never on the logo), and at the
 * right end of the title block on a phone. Also where the thing it wants is
 * (the Black Pearl in the still). Positions are CSS px in the layer's space.
 */

import { compassBounds, compassGeometry, type CompassGeometry } from "./geometry";
import type { CompassParams } from "./params";
import { backdropPoint, measureBackdrop, measureLogo, NAVBAR_PX as NAVBAR, PHONE_WIDTH } from "../kit/hero-dom";
import type { Rect } from "../kit/geometry";

export { PHONE_WIDTH, type Rect };
/** Re-exported from the kit (the layout tests pin it here). */
export { imagePoint } from "../kit/geometry";

export interface CompassScene {
  width: number;
  height: number;
  phone: boolean;
  geometry: CompassGeometry;
  /** Footprint centre of the box (the anchor every layer hangs from). */
  x: number;
  y: number;
  /** The box's hit area for a click or tap (layer space). */
  hit: Rect;
  /** The point in the picture it likes to find (the ship), or null. */
  want: { x: number; y: number } | null;
}

/** Pure: the compass for a hero of this size, its logo, its picture box and the wanted point. */
export function compassScene(
  width: number,
  height: number,
  phone: boolean,
  params: CompassParams,
  logo: Rect | null,
  picture: Rect | null,
  want: { x: number; y: number } | null
): CompassScene {
  let W: number;
  let x: number;
  let y: number;
  if (phone) {
    const picH = picture && picture.height > 60 ? picture.height : width * 0.5625;
    W = Math.round(Math.min(72, Math.max(50, picH * 0.22)) * params.size);
    const g = compassGeometry(W);
    const b = compassBounds(g);
    x = width - 14 - b.right;
    const below = logo ? logo.top + logo.height + 8 : picH + 20;
    y = below - b.top;
    return finish(width, height, phone, g, x, y, want);
  }
  W = Math.round(Math.min(128, Math.max(70, height * 0.17)) * params.size);
  const g = compassGeometry(W);
  const b = compassBounds(g);
  x = width * 0.43;
  if (logo) x = Math.max(x, logo.left + logo.width + 18 - b.left + W * 0.12);
  x = Math.min(x, width * 0.5);
  y = Math.max(height * 0.32, NAVBAR + 26 - b.top);
  return finish(width, height, phone, g, x, y, want);
}

function finish(
  width: number,
  height: number,
  phone: boolean,
  geometry: CompassGeometry,
  x: number,
  y: number,
  want: { x: number; y: number } | null
): CompassScene {
  const b = compassBounds(geometry, 0);
  const pad = geometry.W * 0.12;
  return {
    width,
    height,
    phone,
    geometry,
    x,
    y,
    hit: { left: x + b.left - pad, top: y + b.top - pad - geometry.W * 0.35, width: b.right - b.left + pad * 2, height: b.bottom - b.top + pad * 2 + geometry.W * 0.35 },
    want,
  };
}

/** Measures the hero. Reads layout: call on resize and while content streams in, never per frame. */
export function measureCompassScene(layer: HTMLElement, section: HTMLElement, params: CompassParams): CompassScene {
  const origin = layer.getBoundingClientRect();
  const width = Math.max(1, origin.width);
  const height = Math.max(1, origin.height);
  const phone = window.innerWidth < PHONE_WIDTH;
  const logo = measureLogo(section, origin);
  const backdrop = measureBackdrop(section, origin);
  const p = backdrop ? backdropPoint(backdrop, params.wantX, params.wantY) : null;
  return compassScene(width, height, phone, params, logo, backdrop?.rect ?? null, p ? { x: p.x, y: p.y } : null);
}
